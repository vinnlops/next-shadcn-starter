import { spawnSync } from "node:child_process";
import { lstat, readdir, rm, rmdir } from "node:fs/promises";
import { dirname } from "node:path";
import { format } from "prettier";
import { register, execute, feature, type Flags } from "./command.mts";
import { read, hash, safePath, type Change, type Project } from "./files.mts";
import { routeOutputs } from "./routes.mts";
import { slug } from "./schema.mts";
import { review } from "./prompts.mts";
import demo from "./demo.json" with { type: "json" };

function gitWarning(project: Project) {
  const status = spawnSync("git", ["status", "--porcelain"], {
    cwd: project.root,
    encoding: "utf8",
  });
  if (status.status !== 0) project.warnings.push("Não foi possível verificar o Git.");
  else if (status.stdout.trim()) project.warnings.push("Há alterações pendentes no Git. Revise o plano.");
}

async function collect(root: string, folder: string): Promise<string[]> {
  const paths: string[] = [];
  for (const entry of await readdir(await safePath(root, folder), {
    withFileTypes: true,
  })) {
    const path = folder + "/" + entry.name;
    if (entry.isDirectory()) paths.push(...(await collect(root, path)));
    else if (entry.isFile()) paths.push(path);
    else throw Error("Entrada não suportada: " + path);
  }
  return paths;
}

const demoWithoutLink = "cb099eba68898fa598a8a0ba04d743b86cb34184c132655a2a01740f2d7651e9";
const home = "src/features/home/screens/home.screen.tsx";
const minimal =
  'import { PageLayout } from "@/shared/components/PageLayout";\nimport { PageHeader } from "@/shared/components/PageHeader";\nexport default function HomeScreen(){return <PageLayout><PageHeader title="Início"/></PageLayout>;}';

export async function remove(project: Project, flags: Flags, kind: "feature" | "resource" | "reset") {
  const { root, config, manifest } = project;
  gitWarning(project);
  const edits: Change[] = [];
  const reset = kind === "reset";
  if (reset && !["examples", "minimal"].includes(flags.mode ?? "examples"))
    throw Error("Use --mode examples ou minimal.");
  const prefix =
    kind === "feature" ? "src/features/" + slug.parse(flags.feature) + "/" : "src/features/examples/";
  const paths = reset
    ? Object.keys(demo).filter((p) => p.startsWith(prefix) || (flags.mode === "minimal" && p !== home))
    : kind === "feature"
      ? await collect(root, prefix.slice(0, -1))
      : [flags.source ?? ""];
  if (!paths.length) throw Error("Nenhum recurso encontrado.");
  for (const path of paths) {
    const entry = manifest.files[path];
    if (!path.startsWith("src/features/") || (!reset && entry?.ownership !== "scaffolded"))
      throw Error("Arquivo manual ou desconhecido: " + path);
    const previous = await read(root, path);
    if (previous === null && reset && !entry) continue;
    const expected = reset ? demo[path as keyof typeof demo] : entry.hash;
    if (previous === null || hash(previous) !== expected)
      throw Error("Recurso ausente ou personalizado: " + path);
    edits.push({ path, previous, content: null });
  }
  if (reset) {
    const previous = await read(root, home);
    if (previous !== null) {
      const original = hash(previous) === demo[home];
      const clean = await format(minimal, { filepath: home });
      const withoutLink = previous
        .replace(/^import .*core\/routes.*$/m, "")
        .replace(/^import Link .*$/m, "")
        .replace("ArrowRight, Terminal", "Terminal")
        .replace("Center, Row", "Row")
        .replace(/^import .*buttonVariants.*$/m, "")
        .replace(/\{process\.env\.NODE_ENV === "development" && \([\s\S]*?<\/Center>\s*\)\}/, "");
      if (original || (flags.mode === "minimal" && hash(previous) === demoWithoutLink)) {
        const content = flags.mode === "minimal" ? clean : await format(withoutLink, { filepath: home });
        edits.push({ path: home, previous, content });
      } else if (hash(previous) !== hash(clean) && hash(previous) !== demoWithoutLink)
        project.warnings.push("Home personalizada preservada. Confira links para /exemplos.");
    }
  }
  const deleted = new Set(edits.filter((e) => e.content === null).map((e) => e.path));
  config.routes = config.routes.filter((route) => {
    const source = route.screen ?? route.handler!;
    if (!deleted.has(source)) return true;
    if (kind === "resource")
      throw Error("Recurso usado por " + route.path + ". Remova ou reconfigure a rota primeiro.");
    if (
      reset &&
      (route.path !== "/exemplos" || source !== "src/features/examples/screens/examples.screen.tsx")
    )
      throw Error("Rota personalizada: " + route.path);
    return false;
  });
  for (const source of [
    ...config.routes.flatMap((r) => Object.values(r.files)),
    ...config.styles,
    ...config.providers.map((p) => p.source),
  ])
    if (deleted.has(source)) throw Error("Referência na configuração: " + source);
  const outputs = await routeOutputs(project);
  const remaining = new Set(outputs.map((o) => o.path));
  const { architecture } = await import("./architecture.mts");
  const graph = architecture(root).graph;
  for (const [file, imports] of Object.entries(graph)) {
    if (
      edits.some((e) => e.path === file) ||
      (manifest.files[file]?.generator === "routes" &&
        manifest.files[file]?.ownership === "managed" &&
        !remaining.has(file))
    )
      continue;
    for (const target of imports)
      if (deleted.has(target)) throw Error("Referência externa: " + file + " → " + target);
  }
  const result = await execute(project, flags, outputs, {
    edits,
    reconcile: new Set(["routes"]),
  });
  if (!result.dryRun)
    for (const file of deleted) {
      for (let dir = dirname(file); dir.startsWith("src/features/"); dir = dirname(dir)) {
        try {
          await rmdir(await safePath(root, dir));
        } catch {
          break;
        }
      }
    }
  return result;
}
register("feature:remove", "Remover feature gerada e rotas associadas", [feature], (p, f) =>
  remove(p, f, "feature"),
);
register(
  "resource:remove",
  "Remover recurso gerado sem referências",
  [["--source <path>", "arquivo em src/features"]],
  (p, f) => remove(p, f, "resource"),
);
register(
  "project:reset",
  "Remover exemplos ou simplificar a home",
  [["--mode <mode>", "examples | minimal"]],
  (p, f) => remove(p, f, "reset"),
);

async function stat(root: string, path: string) {
  return lstat(await safePath(root, path)).catch((e) => {
    if (e.code !== "ENOENT") throw e;
    return null;
  });
}
export async function clean(project: Project, flags: Flags) {
  const { root, warnings } = project;
  const mode = flags.mode ?? "all";
  if (!["all", "next", "typescript"].includes(mode)) throw Error("Use --mode all, next ou typescript.");
  const paths = [
    ...(mode === "typescript" ? [] : [".next"]),
    ...(mode === "next" ? [] : ["tsconfig.tsbuildinfo"]),
    ...(flags.dependencies ? ["node_modules"] : []),
  ];
  const changes: Change[] = [];
  gitWarning(project);
  for (const path of paths) {
    const info = await stat(root, path);
    if (!info) continue;
    if (path === "tsconfig.tsbuildinfo" ? !info.isFile() : !info.isDirectory())
      throw Error("Tipo inesperado: " + path);
    changes.push({ path, previous: "", content: null });
  }
  const dryRun = !!(flags.dryRun || flags.diff);
  if (changes.length && !dryRun) {
    if (flags.interactive) {
      for (const warning of warnings) console.log("! " + warning);
      await review(changes, true);
    } else if (!flags.confirmRemove) throw Error("Revise com --dry-run e autorize com --confirm-remove.");
    if (flags.dependencies && !flags.interactive && !flags.confirmDependencies)
      throw Error("Confirme também com --confirm-dependencies.");
    if ((mode !== "typescript" || flags.dependencies) && (await stat(root, ".next/dev/lock")))
      throw Error("Pare o servidor de desenvolvimento antes de limpar.");
    for (const { path } of changes)
      await rm(await safePath(root, path), {
        recursive: path !== "tsconfig.tsbuildinfo",
      });
  }
  return {
    warnings,
    dryRun,
    files: changes.map(({ path }) => ({ path, operation: "remove" })),
  };
}
register(
  "project:clean",
  "Limpar caches locais",
  [
    ["--mode <mode>", "all | next | typescript"],
    ["--dependencies", "incluir node_modules"],
    ["--confirm-dependencies", "confirmar exclusão das dependências"],
  ],
  clean,
);
