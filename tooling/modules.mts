import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { register, execute, safePrompt, type Flags } from "./command.mts";
import { sessionSettings } from "./schema.mts";
import { coreOutputs } from "./core.mts";
import { editableFiles, sessionRoot, sessionOutputs, clientRoute } from "./session.mts";
import { safePath, read, type Project } from "./files.mts";
import { routeInventory } from "./routes.mts";

const moduleName = ["--name <name>", "session"];
const settings = [
  ["--adapter <mode>", "custom | http"],
  ["--endpoint <path>", "caminho no backend API_URL"],
  ["--cookie <name>", "nome do cookie da sessão"],
  ["--browser <bool>", "gerar hook e API (true | false)"],
  ["--roles <bool>", "interpretar cargos (true | false)"],
  ["--stale-time <ms>", "cache em milissegundos"],
  ["--focus <bool>", "atualizar ao focar (true | false)"],
];
function describe(p: Project) {
  const config = p.config.modules?.session;
  return { name: "session", installed: !!config, config, files: sessionOutputs(config).map((o) => o.path) };
}

async function editor(p: Project, f: Flags) {
  if (!f.edit || !Object.hasOwn(editableFiles, f.edit))
    throw Error("Escolha types, adapter, roles, public ou hook.");
  const path = sessionRoot + editableFiles[f.edit as keyof typeof editableFiles];
  if (!describe(p).files.includes(path) || (await read(p.root, path)) === null)
    throw Error("Arquivo não instalado: " + path);
  const file = await safePath(p.root, path);
  if (!safePrompt(f) || f.diff || f.dryRun) return { file };
  const vscode =
    process.platform === "win32"
      ? [
          process.env.LOCALAPPDATA &&
            join(process.env.LOCALAPPDATA, "Programs", "Microsoft VS Code", "Code.exe"),
          process.env.ProgramFiles && join(process.env.ProgramFiles, "Microsoft VS Code", "Code.exe"),
        ].find((v) => v && existsSync(v))
      : undefined;
  for (const command of [process.env.VISUAL, process.env.EDITOR, vscode, "code"]) {
    if (!command) continue;
    const args = existsSync(command)
      ? [command]
      : [...command.matchAll(/"([^"]+)"|'([^']+)'|([^\s]+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    if (!args.length) continue;
    const opened = await new Promise<boolean>((resolve) => {
      const child = spawn(args[0], [...args.slice(1), file], { stdio: "inherit", shell: false });
      child.once("error", () => resolve(false));
      child.once("spawn", () => {
        child.unref();
        resolve(true);
      });
    });
    if (opened) return { file, opened: true };
  }
  return { file, opened: false };
}

export async function changeModule(p: Project, f: Flags, op: "add" | "configure" | "remove") {
  const old = p.config.modules?.session;
  if (op === "add" && old) throw Error("Session já instalado. Use module:configure.");
  if (op !== "add" && !old) throw Error("Session não instalado. Use module:add.");
  if (f.edit) {
    if (
      ["adapter", "endpoint", "cookie", "roles", "browser", "focus", "staleTime"].some(
        (k) => f[k as keyof Flags] !== undefined,
      )
    )
      throw Error("Use --edit separadamente das opções de configuração.");
    return editor(p, f);
  }
  const next = { ...old };
  for (const key of ["adapter", "endpoint", "cookie", "roles", "browser", "focus", "staleTime"] as const) {
    const value = f[key];
    if (value === undefined) continue;
    const field = key === "browser" ? "client" : key === "focus" ? "refetchOnWindowFocus" : key;
    Object.assign(next, {
      [field]: ["roles", "browser", "focus"].includes(key)
        ? z.enum(["true", "false"]).parse(value) === "true"
        : key === "staleTime"
          ? Number(z.string().regex(/^\d+$/).parse(value))
          : value,
    });
  }
  const config = op === "remove" ? undefined : sessionSettings.parse(next);
  const blocked = p.config.routes.filter(
    (r) => r.access && r.access !== "public" && (!config || (!config.roles && typeof r.access === "object")),
  );
  if (blocked.length) throw Error("Rotas dependentes: " + blocked.map((r) => r.path).join(", "));
  const outputs = sessionOutputs(config);
  if (config?.client) {
    if (p.config.routes.some((r) => r.path.replace(/\/\([^)]+\)/g, "") === "/api/session"))
      throw Error("Rota /api/session já registrada.");
    for (const path of await routeInventory(p.root)) {
      if (path === clientRoute && old?.client) continue;
      const physical = path.slice(7, path.lastIndexOf("/")) || "/";
      if (
        physical
          .split("/")
          .filter((part) => part && !/^\(.*\)$/.test(part) && !part.startsWith("@"))
          .join("/") === "api/session"
      )
        throw Error("Rota ocupada: " + path);
    }
  }
  const retireSession = new Set(
    sessionOutputs(old)
      .map((o) => o.path)
      .filter((path) => !outputs.some((o) => o.path === path)),
  );
  const bridge = "src/core/auth/source.generated.ts";
  if (retireSession.size) {
    const { architecture } = await import("./architecture.mts");
    for (const [file, imports] of Object.entries(architecture(p.root).graph)) {
      if (retireSession.has(file) || file === bridge) continue;
      for (const dep of imports)
        if (retireSession.has(dep)) throw Error("Referência externa: " + file + " → " + dep);
    }
  }
  if (config && op === "add")
    p.warnings.push(
      config.adapter === "http"
        ? "Confira API_URL, cookie e o schema antes de consultar a sessão."
        : "Implemente customSession em src/core/session/adapter.ts antes de consultar a sessão.",
    );
  if (config) p.config.modules = { session: config };
  else delete p.config.modules;
  const source = coreOutputs(p.config).find((o) => o.path === bridge)!;
  return execute(p, f, [source, ...outputs], { retireSession });
}

register("module:list", "Listar módulos locais", [], (p) => [describe(p)]);
register("module:info", "Inspecionar módulo", [moduleName], (p, f) => {
  z.literal("session").parse(f.name);
  return describe(p);
});
for (const op of ["add", "configure", "remove"] as const)
  register(
    "module:" + op,
    { add: "Instalar módulo", configure: "Configurar módulo ou editar arquivos", remove: "Remover módulo" }[
      op
    ],
    [
      moduleName,
      ...(op === "remove" ? [] : settings),
      ...(op === "configure" ? [["--edit <file>", "types | adapter | roles | public | hook"]] : []),
    ],
    (p, f) => {
      z.literal("session").parse(f.name);
      return changeModule(p, f, op);
    },
  );
