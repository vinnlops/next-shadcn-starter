import type { Project, Settings } from "./files.mts";
import type { Output } from "./schema.mts";
import { Command } from "commander";
import { resolve } from "node:path";
import { apply, openProject, patches, plan } from "./files.mts";
import { report } from "./output.mts";
import { complete, required, review, Back } from "./prompts.mts";
const program = new Command().name("starter").description("Automação do Next.js Starter");
program
  .option("--dry-run", "planejar sem escrever")
  .option("--diff", "mostrar o patch dos arquivos")
  .option("--confirm-remove", "autorizar a remoção dos arquivos revisados")
  .option("--yes", "dispensar prompts de confirmação quando seguro")
  .option("--verbose", "mostrar detalhes dos erros")
  .option("--json", "responder em JSON")
  .option("--non-interactive", "desabilitar prompts");
type Flags = Partial<
  Record<
    | "adapter"
    | "endpoint"
    | "cookie"
    | "staleTime"
    | "focus"
    | "browser"
    | "edit"
    | "locale"
    | "key"
    | "direction"
    | "languages"
    | "detect"
    | "persist"
    | "theme"
    | "action"
    | "label"
    | "mode"
    | "access"
    | "roles"
    | "environment"
    | "feature"
    | "name"
    | "screen"
    | "routeName"
    | "route"
    | "layout"
    | "template"
    | "source"
    | "to"
    | "params"
    | "value"
    | "searchParams"
    | "resources"
    | "loading"
    | "error"
    | "notFound",
    string
  >
> &
  Partial<
    Record<
      | "confirmDependencies"
      | "dependencies"
      | "default"
      | "interactive"
      | "client"
      | "server"
      | "metadata"
      | "yes"
      | "json"
      | "verbose"
      | "nonInteractive"
      | "diff"
      | "dryRun"
      | "confirmRepair"
      | "confirmRemove",
      boolean
    >
  >;
function register(
  name: string,
  description: string,
  options: string[][],
  run: (project: Project, flags: Flags) => unknown,
) {
  const command = program.command(name).description(description);
  for (const [flag, help] of options) command.option(flag, help);
  command.action(async (_options, current: Command) => {
    const original = current.optsWithGlobals<Flags>();
    const interactive =
      safePrompt(original) &&
      ((/^(theme|token|language|translation):/.test(name) &&
        !name.endsWith(":list") &&
        !name.endsWith(":check") &&
        !Object.keys(current.opts()).length) ||
        required(name).some((field) => original[field] === undefined) ||
        (name === "module:configure" && Object.keys(current.opts()).length === 1) ||
        (name === "route:configure" && Object.keys(current.opts()).length === 1) ||
        (["module:remove", "project:reset", "project:clean", "feature:remove", "resource:remove"].includes(
          name,
        ) &&
          !original.confirmRemove &&
          !original.dryRun &&
          !original.diff) ||
        name === "core:sync" ||
        name === "route:sync");
    while (true) {
      const flags = { ...original, interactive };
      const project = await openProject(resolve("."));
      try {
        if (interactive) await complete(name, project, flags);
        const result = await run(project, flags);
        if (result === undefined) return;
        if (flags.json || name === "project:export" || name === "arch:graph")
          console.log(JSON.stringify(result, null, flags.json ? 0 : 2));
        else report(name, project, result);
        return;
      } catch (error) {
        if (!(error instanceof Back)) throw error;
      }
    }
  });
}
const feature = ["--feature <name>", "feature em src/features"];
const name = ["--name <name>", "nome em kebab-case"];
const safePrompt = (flags: Flags) =>
  !!process.stdin.isTTY &&
  !process.env.CI &&
  process.stdout.isTTY &&
  !flags.nonInteractive &&
  !flags.yes &&
  !flags.json;
async function input(
  flags: Flags,
  field: "feature" | "name" | "screen" | "route" | "source" | "to",
): Promise<string> {
  const value = flags[field];
  if (!value) throw new Error("Argumento obrigatório: --" + field);
  return value;
}
function parseJson(flags: Flags, key: "value" | "params" = "value"): unknown {
  if (flags[key] === undefined) throw new Error("Informe --" + key);
  try {
    return JSON.parse(flags[key]);
  } catch {
    throw new Error("JSON inválido em --" + key);
  }
}
async function execute(project: Project, flags: Flags, outputs: Output[], settings?: Settings) {
  const changes = await plan(project, outputs, settings);
  const removed = changes.filter((change) => change.content === null);
  if (!flags.dryRun && !flags.diff) {
    if (flags.interactive && changes.length) {
      const route = project.config.routes.find((r) => r.path === flags.route);
      if (route)
        console.log(
          "Rota",
          route.path,
          "· acesso",
          typeof route.access === "object" ? route.access.roles.join(", ") : (route.access ?? "public"),
          "· ambiente",
          route.environment ?? "all",
        );
      for (const warning of project.warnings) console.log("! " + warning);
      await review(changes, !!settings?.edits);
    }
    if ((removed.length || (settings?.edits && changes.length)) && !flags.confirmRemove && !flags.interactive)
      throw new Error(
        "Revise com --diff e autorize com --confirm-remove: " +
          removed.map((change) => change.path).join(", "),
      );
    await apply(project, changes);
  }
  return {
    warnings: project.warnings,
    dryRun: Boolean(flags.dryRun || flags.diff),
    files: changes.map(({ path, previous, content }) => ({
      path,
      operation: content === null ? "remove" : previous === null ? "create" : "update",
    })),
    ...(flags.diff ? { patches: patches(changes) } : {}),
  };
}
export { safePrompt, program, register, input, parseJson, execute, feature, name, type Flags };
