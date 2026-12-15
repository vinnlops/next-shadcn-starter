import type { Project, Settings } from "./files.mts";
import type { Output } from "./schema.mts";
import { Command } from "commander";
import { resolve } from "node:path";
import { apply, openProject, patches, plan } from "./files.mts";
import { ask } from "./generators.mts";
const program = new Command().name("starter").description("Automação do Next.js Starter");
program
  .option("--dry-run", "planejar sem escrever")
  .option("--diff", "mostrar o patch dos arquivos")
  .option("--confirm-remove", "autorizar a remoção de adaptadores obsoletos")
  .option("--yes", "dispensar prompts de confirmação quando seguro")
  .option("--verbose", "mostrar detalhes dos erros")
  .option("--json", "responder em JSON")
  .option("--non-interactive", "desabilitar prompts");
type Flags = Partial<
  Record<
    | "feature"
    | "name"
    | "screen"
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
    const flags = current.optsWithGlobals<Flags>();
    const project = await openProject(resolve("."));
    const result = await run(project, flags);
    if (result !== undefined) console.log(JSON.stringify(result, null, flags.json ? 0 : 2));
  });
}
const feature = ["--feature <name>", "feature em src/features"];
const name = ["--name <name>", "nome em kebab-case"];
const safePrompt = (flags: Flags) =>
  process.stdin.isTTY && process.stdout.isTTY && !flags.nonInteractive && !flags.yes && !flags.json;
async function input(
  flags: Flags,
  field: "feature" | "name" | "screen" | "route" | "source" | "to",
): Promise<string> {
  const value = flags[field] ?? (safePrompt(flags) ? await ask("input", field, field) : undefined);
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
    if (removed.length && !flags.confirmRemove)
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
export { program, register, input, parseJson, execute, feature, name, type Flags };
