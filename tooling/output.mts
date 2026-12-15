import chalk from "chalk";
import { inspect } from "node:util";
import type { Project, Change } from "./files.mts";

export function showPlan(changes: Change[]) {
  console.log(chalk.bold("\nPlano de alterações"));
  for (const file of changes) {
    const label =
      file.content === null
        ? chalk.red("− Remover")
        : file.previous === null
          ? chalk.green("+ Criar  ")
          : chalk.yellow("~ Alterar");
    console.log("  " + label + "  " + file.path);
  }
}

function table(rows: string[][]) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => row[i].length)));
  for (const [index, row] of rows.entries()) {
    const line = row
      .map((cell, i) => cell.padEnd(widths[i]))
      .join("  ")
      .trimEnd();
    console.log(index === 0 ? chalk.bold.cyan(line) : line);
  }
}

export function report(name: string, project: Project, result: unknown) {
  console.log(chalk.bold.cyan("\nStarter") + "  " + chalk.dim(name) + "\n");
  if (name === "module:list") {
    table([
      ["Módulo", "Estado", "Origem", "Cliente"],
      [
        "i18n",
        project.config.modules?.i18n ? "Instalado" : "Não instalado",
        project.config.modules?.i18n?.defaultLanguage ?? "—",
        project.config.modules?.i18n ? "Sim" : "Não",
      ],
      [
        "session",
        project.config.modules?.session ? "Instalado" : "Não instalado",
        project.config.modules?.session?.adapter ?? "—",
        project.config.modules?.session?.client ? "Sim" : "Não",
      ],
    ]);
    return;
  }
  if (Array.isArray(result)) {
    if (!result.length) console.log(chalk.dim("Nenhum registro."));
    for (const item of result)
      console.log(
        "  • " + (typeof item === "string" ? item : inspect(item, { colors: !!chalk.level, depth: null })),
      );
    return;
  }
  const data = result as Record<string, unknown>;
  if (name === "route:list") {
    const rows = [["Rota física", "Nome", "Tipo", "Feature", "Gestão", "Acesso", "Ambiente"]];
    for (const route of project.config.routes)
      rows.push([
        route.path,
        route.name ?? "—",
        route.handler ? "GET" : "Page",
        (route.screen ?? route.handler ?? "").split("/")[2],
        "Gerenciada",
        typeof route.access === "object" ? route.access.roles.join(", ") : (route.access ?? "public"),
        route.environment ?? "all",
      ]);
    if (project.config.modules?.session?.client)
      rows.push(["/api/session", "—", "GET", "—", "Session", "Público", "all"]);
    for (const file of data.files as string[]) {
      if (project.manifest.files[file]?.ownership === "managed") continue;
      rows.push([
        file.slice(7, file.lastIndexOf("/")) || "/",
        "—",
        file.includes("/route.") ? "Handler" : "Page",
        "—",
        "Manual",
        "—",
        "—",
      ]);
    }
    table(rows);
  } else if (typeof data.dryRun === "boolean") {
    const files = data.files as { path: string; operation: string }[];
    for (const file of files) {
      const label =
        file.operation === "create"
          ? chalk.green("+ Criar")
          : file.operation === "remove"
            ? chalk.red("− Remover")
            : chalk.yellow("~ Alterar");
      console.log(label + "  " + file.path);
    }
    for (const patch of (data.patches as string[]) ?? []) console.log(patch);
    console.log(
      files.length
        ? (data.dryRun ? chalk.yellow("Simulação") : chalk.green("✓ Concluído")) +
            " · arquivos: " +
            files.length
        : chalk.green("✓ Nenhuma mudança necessária."),
    );
  } else if (name === "project:doctor") {
    console.log("Node " + data.node + " · configuração v" + data.configVersion);
    for (const [key, label] of [
      ["missing", "Dependências"],
      ["divergent", "Arquivos gerenciados"],
    ]) {
      const issues = data[key] as string[];
      console.log(
        issues.length ? chalk.red("× " + label + " — " + issues.join(", ")) : chalk.green("✓ " + label),
      );
    }
  } else if (data.valid === true) console.log(chalk.green("✓ Validação concluída."));
  else
    console.log(
      inspect(result, {
        colors: !!chalk.level,
        depth: null,
        maxArrayLength: null,
      }),
    );
  for (const warning of (data.warnings as string[]) ?? []) console.log(chalk.yellow("! " + warning));
}
