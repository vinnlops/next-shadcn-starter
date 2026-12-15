import chalk from "chalk";
import { menu, Cancelled } from "./prompts.mts";
import { safePrompt, program } from "./command.mts";
import "./generate-commands.mts";
import "./core-commands.mts";
import "./checks.mts";
import "./maintenance.mts";
import "./modules.mts";
import "./theme-commands.mts";
import { z } from "zod";
import { CommanderError } from "commander";
const json = process.argv.includes("--json");
if (json) program.exitOverride().configureOutput({ writeErr: () => {} });
try {
  const args = process.argv.slice(2);
  if (!args.length && safePrompt({})) {
    const selected = await menu(program.commands);
    if (!selected) process.exit(0);
    args.push(selected);
  }
  await program.parseAsync(args, { from: "user" });
} catch (error) {
  if (error instanceof Cancelled || (error instanceof Error && error.name === "ExitPromptError")) {
    console.log(chalk.yellow("Operação cancelada."));
    process.exit(0);
  }
  const flags = program.opts();
  const message =
    error instanceof z.ZodError
      ? error.issues.map((issue) => issue.path.join(".") + ": " + issue.message).join("\n")
      : error instanceof SyntaxError
        ? "JSON inválido. Confira a configuração e o manifesto."
        : error instanceof Error
          ? error.message
          : String(error);
  if (error instanceof CommanderError && error.exitCode === 0) process.exit(0);
  console.error(
    json
      ? JSON.stringify({ error: message })
      : flags.verbose && error instanceof Error
        ? [message, ...(error.stack?.split("\n").filter((line) => line.startsWith("    at ")) ?? [])].join(
            "\n",
          )
        : chalk.red("× " + message),
  );
  process.exitCode = 1;
}
