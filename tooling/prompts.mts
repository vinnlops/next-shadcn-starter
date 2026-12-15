import { checkbox, input, search, select, confirm } from "@inquirer/prompts";
import chalk from "chalk";
import { readdir } from "node:fs/promises";
import type { Command } from "commander";
import type { Flags } from "./command.mts";
import { safePath, patches, type Project, type Change } from "./files.mts";
import { accessSchema, identifier, slug } from "./schema.mts";
import { routeName, routePath } from "./routes.mts";
import { entries } from "./generators.mts";
import { showPlan } from "./output.mts";

function choose(message: string, choices: string[]) {
  if (!choices.length) throw new Error("Nenhuma opção disponível para " + message);
  if (choices.length < 10) return select({ message, choices });
  return search({
    message: message + " (digite para filtrar)",
    source: (term) => choices.filter((c) => c.toLowerCase().includes((term ?? "").toLowerCase())),
  });
}

export async function menu(commands: readonly Command[]) {
  const groups: Record<string, string[]> = {
    "Gerar recursos": ["gen"],
    "Features e Screens": ["feature", "screen", "resource"],
    Rotas: ["route"],
    "Temas e tokens": ["theme", "token"],
    Traduções: ["language", "translation"],
    Módulos: ["module"],
    Infraestrutura: ["core", "style", "query"],
    Arquitetura: ["arch"],
    Projeto: ["project"],
  };
  console.log(chalk.bold.cyan("Starter Toolkit"));
  while (true) {
    const group = await choose("O que deseja fazer?", [...Object.keys(groups), "Sair"]);
    if (group === "Sair") return;
    const options = commands.filter((c) => groups[group].includes(c.name().split(":")[0]));
    const labels = options.map((c) => c.name() + " — " + c.description());
    const answer = await choose(group, ["Voltar", ...labels]);
    if (answer !== "Voltar") return options[labels.indexOf(answer)].name();
  }
}

export function required(cmd: string): Array<keyof Flags> {
  if (cmd.startsWith("module:") && cmd !== "module:list") return ["name"];
  if (cmd === "project:reset") return ["mode"];
  if (cmd === "resource:remove") return ["source"];
  if (cmd === "feature:remove" || cmd === "gen:feature" || cmd === "feature:info" || cmd === "screen:list")
    return ["feature"];
  if (["gen:page", "gen:api", "gen:route"].includes(cmd)) return ["feature", "screen", "route"];
  if (cmd.startsWith("gen:") || cmd === "screen:info") return ["feature", "name"];
  if (cmd === "route:bind") return ["route", "source"];
  if (["route:rename", "route:move"].includes(cmd)) return ["route", "to"];
  if (["route:info", "route:remove", "route:eject", "route:configure"].includes(cmd)) return ["route"];
  if (cmd.endsWith(":reorder") || cmd === "query:configure") return ["value"];
  if (cmd.startsWith("style:") && cmd !== "style:list") return ["source"];
  if (/^core:(env|provider):(add|edit|configure)$/.test(cmd)) return ["name", "value"];
  if (/^core:(env|provider):(remove|enable|disable)$/.test(cmd)) return ["name"];
  return [];
}

async function screens(root: string, feature: string) {
  slug.parse(feature);
  const path = await safePath(root, "src/features/" + feature + "/screens");
  const files = await readdir(path).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return files.filter((file) => file.endsWith(".screen.tsx")).map((file) => file.slice(0, -11));
}
const newSlug = (message: string) =>
  input({
    message,
    validate: (value) => slug.safeParse(value).success || "Use letras minúsculas, números e hífens.",
  });

export async function complete(cmd: string, project: Project, f: Flags) {
  const { config, root } = project;
  if (/^(theme|token):/.test(cmd)) {
    const { themePrompt } = await import("./theme-commands.mts");
    return themePrompt(cmd, project, f);
  }
  if (cmd.startsWith("module:")) {
    f.name ??= await choose("Módulo", ["session", "i18n"]);
    if (f.name === "i18n") return;
    if (!f.edit && (cmd === "module:add" || cmd === "module:configure")) {
      const { configurePrompt } = await import("./module-prompts.mts");
      await configurePrompt(config.modules?.session, f, cmd === "module:add");
    }
    return;
  }
  if (cmd === "project:reset") {
    f.mode ??= await choose("Redefinir", ["examples", "minimal"]);
    return;
  }
  if (cmd === "project:clean") {
    f.mode ??= await choose("Limpar cache", ["all", "next", "typescript"]);
    f.dependencies ??= await confirm({
      message: "Também excluir node_modules? Será necessário npm ci.",
      default: false,
    });
    return;
  }
  if (cmd === "resource:remove") {
    const paths = Object.keys(project.manifest.files).filter(
      (p) => p.startsWith("src/features/") && project.manifest.files[p].ownership === "scaffolded",
    );
    if (!f.source) {
      const id = await choose("Feature", [...new Set(paths.map((p) => p.split("/")[2]))]);
      f.source = await choose(
        "Recurso",
        paths.filter((p) => p.split("/")[2] === id),
      );
    }
    return;
  }
  const fields = required(cmd);
  const features = async () =>
    (
      await readdir(await safePath(root, "src/features"), {
        withFileTypes: true,
      })
    )
      .filter((item) => item.isDirectory() && slug.safeParse(item.name).success)
      .map((item) => item.name);
  for (const key of fields) {
    if (f[key] !== undefined) continue;
    if (key === "feature") {
      const options = await features();
      if (cmd.startsWith("gen:") && cmd !== "gen:route") options.unshift("+ Criar feature");
      const feature = await choose("Feature", options);
      f.feature = feature.startsWith("+") ? await newSlug("Nome da feature") : feature;
    } else if (key === "screen" || key === "name") {
      if (cmd === "gen:route" || cmd === "screen:info")
        f[key] = await choose("Screen", await screens(root, f.feature!));
      else if (cmd.startsWith("core:") && !cmd.endsWith(":add"))
        f.name = await choose(
          "Registro",
          cmd.startsWith("core:env") ? config.env.map((e) => e.name) : config.providers.map((p) => p.id),
        );
      else if (cmd === "core:env:add")
        f.name = await input({
          message: "Nome da variável",
          validate: (v) => /^[A-Z][A-Z0-9_]*$/.test(v) || "Use MAIÚSCULAS e _.",
        });
      else f[key] = await newSlug(key === "screen" ? "Nome da Screen ou handler" : "Nome");
    } else if (key === "route" || key === "to") {
      if (key === "route" && cmd.startsWith("route:"))
        f.route = await choose(
          "Rota",
          config.routes.map((r) => r.path),
        );
      else
        f[key] = await input({
          message: "Caminho da rota",
          default: f.feature ? "/" + f.feature : undefined,
          validate: (v) => {
            try {
              routePath(v);
              return !config.routes.some((r) => r.path === v) || "Rota já registrada.";
            } catch {
              return "Caminho inválido. Exemplo: /products/[id]";
            }
          },
        });
    } else if (key === "source") {
      if (cmd === "route:bind") {
        const feature = await choose("Feature", await features());
        const screen = await choose("Screen", await screens(root, feature));
        f.source = "src/features/" + feature + "/screens/" + screen + ".screen.tsx";
      } else
        f.source =
          cmd === "style:unregister"
            ? await choose("Estilo", config.styles)
            : await input({ message: "Caminho do CSS" });
    } else if (key === "value")
      f.value = await input({
        message: cmd.endsWith(":reorder") ? "Ordem em JSON (lista)" : "Configuração JSON sem segredos",
        validate: (v) => {
          try {
            JSON.parse(v);
            return true;
          } catch {
            return "JSON inválido";
          }
        },
      });
  }
  if (cmd === "gen:feature" && !f.resources)
    f.resources = (
      await checkbox({
        message: "Recursos",
        required: true,
        choices: Object.keys(entries).map((value) => ({
          value,
          checked: value === "screen",
        })),
      })
    ).join(",");
  if (["gen:screen", "gen:page"].includes(cmd) && !f.client && !f.server) {
    f.client = await select({
      message: "Renderização",
      choices: [
        { name: "Servidor", value: false },
        { name: "Cliente", value: true },
      ],
      default: config.generators.clientScreens,
    });
    f.server = !f.client;
  }
  if (["gen:page", "gen:route", "gen:api", "route:configure"].includes(cmd)) {
    const current = config.routes.find((r) => r.path === f.route);
    if (!f.routeName && f.route)
      f.routeName = await input({
        message: "Identificador da rota",
        default: current?.name ?? routeName(f.route),
        validate: (v) =>
          (identifier.safeParse(v).success && !config.routes.some((r) => r !== current && r.name === v)) ||
          "Identificador inválido ou em uso.",
      });
    const keep = current ? ["Manter atual"] : [];
    if (f.access === undefined && f.roles === undefined) {
      const mode = await choose("Acesso", [...keep, "public", "guest", "authenticated", "roles"]);
      if (mode === "roles")
        f.roles = await input({
          message: "Cargos separados por vírgulas",
          validate: (v) =>
            accessSchema.safeParse({ roles: v.split(",").map((x) => x.trim()) }).success ||
            "Informe cargos válidos.",
        });
      else if (mode !== "Manter atual" && (current || mode !== "public")) f.access = mode;
    }
    if (f.environment === undefined) {
      const mode = await choose("Ambiente", [...keep, "all", "development", "production"]);
      if (mode !== "Manter atual" && (current || mode !== "all")) f.environment = mode;
    }
    if (current?.handler) return;
  }
  if (["gen:page", "gen:route", "route:configure"].includes(cmd)) {
    const options = ["loading", "error", "notFound", "metadata"] as const;
    const choices = options.filter((key) => f[key] === undefined).map((value) => ({ value, name: value }));
    if (choices.length)
      for (const key of await checkbox({
        message: "Recursos opcionais (espaço para marcar)",
        choices,
      })) {
        if (key === "metadata") f.metadata = true;
        else f[key] = await choose(key, ["custom", "default", "inherit", "none"]);
      }
  }
}

export async function review(changes: Change[], destructive = false) {
  showPlan(changes);
  while (true) {
    const action = await choose("Continuar?", ["Aplicar", "Ver diferenças", "Voltar", "Cancelar"]);
    if (action === "Ver diferenças") {
      console.log(patches(changes).join("\n"));
      continue;
    }
    if (action === "Voltar") throw new Back();
    if (action === "Cancelar") throw new Cancelled();
    if (
      (destructive || changes.some((c) => c.content === null)) &&
      !(await confirm({
        message: "Confirmar operação destrutiva?",
        default: false,
      }))
    )
      throw new Cancelled();
    return;
  }
}
export class Back extends Error {}
export class Cancelled extends Error {}
