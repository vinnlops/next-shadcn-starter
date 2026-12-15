import { input, select, confirm } from "@inquirer/prompts";
import { execute, register, type Flags } from "./command.mts";
import type { Project } from "./files.mts";
import { slug, tokenValue } from "./schema.mts";
import { baseTokens, palettes, themeOutputs } from "./themes.mts";
const commands = {
  theme: ["list", "add", "configure", "duplicate", "remove"],
  token: ["list", "add", "configure", "remove"],
};
async function pick(message: string, choices: string[]) {
  if (!choices.length) throw Error("Nenhuma opção para " + message);
  return select({ message, choices });
}
export async function themePrompt(cmd: string, p: Project, f: Flags) {
  const type = cmd.startsWith("theme") ? "theme" : "token";
  const { palettes: items } = palettes(p);
  const ids = Object.keys(items);
  const op = (f.action = cmd.endsWith(":manage")
    ? await pick("Operação", commands[type])
    : cmd.split(":")[1]);
  if (type === "token") f.theme = await pick("Tema", ids);
  if (op === "list") return;
  if (op === "duplicate") f.source = await pick("Duplicar", ids);
  if (["add", "duplicate"].includes(op))
    f.name = await input({
      message: "Identificador",
      validate: (v) => slug.safeParse(v).success || "Use kebab-case",
    });
  else if (type === "theme") f.name = await pick("Tema", ids);
  else {
    const base = await baseTokens(p);
    const item = items[f.theme!];
    const keys = Object.keys({ ...base.light, ...item.light, ...item.dark });
    f.name = await pick("Token", keys);
  }
  if (op === "remove") return;
  if (type === "theme") {
    f.label = await input({ message: "Nome de exibição", default: items[f.name]?.label ?? f.name });
    f.default = await confirm({ message: "Definir como padrão?", default: false });
  } else {
    f.mode = await pick("Modo", ["both", "light", "dark"]);
    const mode = f.mode === "dark" ? "dark" : "light";
    f.value = await input({
      message: "Valor (hex, oklch ou medida)",
      default: items[f.theme!][mode][f.name] ?? (await baseTokens(p))[mode][f.name],
      validate: (v) => tokenValue.safeParse(v).success || "Valor inválido",
    });
  }
}
function contrast(a: string, b: string) {
  const luminance = (color: string) =>
    [1, 3, 5].reduce((sum, i, j) => {
      const v = parseInt(color.slice(i, i + 2), 16) / 255;
      return sum + [0.2126, 0.7152, 0.0722][j] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export async function changeTheme(type: "theme" | "token", operation: string, p: Project, f: Flags) {
  const op = operation === "manage" ? f.action : operation;
  if (!op || !commands[type].includes(op)) throw Error("Escolha uma operação.");
  const state = palettes(p),
    items = state.palettes;
  const base = await baseTokens(p);
  const id = type === "theme" ? f.name : (f.theme ?? state.defaultTheme);
  const item = id && Object.hasOwn(items, id) ? items[id] : undefined;
  if (type === "theme" && op === "list")
    return Object.entries(items).map(([id, v]) => ({
      id,
      label: v.label,
      default: id === state.defaultTheme,
    }));
  if (type === "token" && op === "list" && item)
    return { light: { ...base.light, ...item.light }, dark: { ...base.light, ...base.dark, ...item.dark } };
  const key = slug.parse(f.name);
  if (type === "theme") {
    if (op === "add" || op === "duplicate") {
      if (item) throw Error("Tema já existente.");
      const source = op === "duplicate" ? slug.parse(f.source) : undefined;
      if (source && !Object.hasOwn(items, source)) throw Error("Origem ausente.");
      items[key] = {
        ...(source ? structuredClone(items[source]) : { light: {}, dark: {} }),
        label: f.label ?? key,
      };
    } else {
      if (!item) throw Error("Tema ausente.");
      if (op === "remove") {
        if (key === "default" || key === state.defaultTheme) throw Error("Tema base ou padrão protegido.");
        delete items[key];
      } else if (f.label) item.label = f.label;
    }
    if (f.default && op !== "remove") state.defaultTheme = key;
  } else {
    if (!item) throw Error("Tema ausente.");
    const structural = Object.hasOwn(base.light, key) || Object.hasOwn(base.dark, key);
    const exists = structural || Object.hasOwn(item.light, key) || Object.hasOwn(item.dark, key);
    if (op === "add" ? exists : !exists) throw Error("Token ausente ou já existente.");
    if (op === "remove" && structural) throw Error("Token estrutural protegido.");
    const mode = f.mode ?? "both";
    if (!["light", "dark", "both"].includes(mode)) throw Error("Modo inválido.");
    for (const m of ["light", "dark"] as const) {
      if (mode !== "both" && m !== mode) continue;
      if (op === "remove") delete item[m][key];
      else {
        const value = tokenValue.parse(f.value);
        const length = /^(?:0|[0-9.]+(?:px|rem|em|%))$/.test(value);
        if (structural && length !== (key === "radius")) throw Error("Tipo de token incompatível.");
        item[m][key] = value;
      }
      for (const token of ["primary", "secondary", "accent", "muted", "background", "card"]) {
        const a = item[m][token],
          b = item[m][token === "background" ? "foreground" : token + "-foreground"];
        if ([a, b].every((v) => /^#[a-fA-F0-9]{6}$/.test(v)) && contrast(a, b) < 4.5)
          p.warnings.push("Contraste baixo: " + token + " (" + m + ")");
      }
    }
  }
  p.config.appearance = state;
  return execute(p, f, await themeOutputs(p), op === "remove" ? { edits: [] } : undefined);
}
for (const type of ["theme", "token"] as const)
  for (const op of ["manage", ...commands[type]])
    register(
      type + ":" + op,
      "Gerenciar " + type,
      [
        ["--name <id>", "identificador"],
        ["--label <text>", "nome de exibição"],
        ["--source <id>", "tema de origem"],
        ["--default", "usar como padrão"],
        ["--theme <id>", "paleta"],
        ["--mode <mode>", "both, light, dark"],
        ["--value <value>", "valor CSS"],
      ],
      (p, f) => changeTheme(type, op, p, f),
    );
