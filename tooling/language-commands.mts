import { confirm, input, select } from "@inquirer/prompts";
import { z } from "zod";
import { register, execute, type Flags } from "./command.mts";
import { languageSettings, localeCode, type LanguageSettings } from "./schema.mts";
import {
  root,
  dictionaries,
  diagnostics,
  keySchema,
  languageOutputs,
  messageChanges,
  variables,
  type Messages,
} from "./languages.mts";
import { coreOutputs } from "./core.mts";
import type { Project } from "./files.mts";
import { openEditor } from "./editor.mts";
const operations = {
  language: ["list", "add", "configure", "remove"],
  translation: ["list", "add", "configure", "rename", "remove", "check", "edit"],
};
const bool = (value: string) => z.enum(["true", "false"]).parse(value) === "true";
const label = (code: string) => new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;
function definition(code: string) {
  return {
    code,
    label: label(code),
    direction: /^(ar|fa|he|ur)\b/.test(code) ? ("rtl" as const) : ("ltr" as const),
  };
}
async function pick(message: string, choices: string[]) {
  if (!choices.length) throw Error("Nenhuma opção para " + message);
  return select({ message, choices });
}
export function languageInfo(p: Project) {
  const config = p.config.modules?.i18n;
  return {
    name: "i18n",
    installed: !!config,
    config,
    files: Object.keys(p.manifest.files).filter((k) => k.startsWith(root)),
  };
}
async function update(
  p: Project,
  s: LanguageSettings | undefined,
  f: Flags,
  data: Messages,
  originals: Record<string, string>,
  destructive = false,
) {
  const bridge = "src/core/format/locale.generated.ts";
  let retireLanguage: Set<string> | undefined;
  if (!s) {
    const { architecture } = await import("./architecture.mts");
    const graph = architecture(p.root).graph;
    for (const [path, deps] of Object.entries(graph))
      if (!path.startsWith(root) && path !== bridge && deps.some((d) => d.startsWith(root)))
        throw Error("Referência externa: " + path);
    retireLanguage = new Set(
      Object.entries(p.manifest.files)
        .filter(([path, v]) => path.startsWith(root) && v.generator === "i18n")
        .map(([path]) => path),
    );
    if (p.config.modules) {
      delete p.config.modules.i18n;
      if (!p.config.modules.session) delete p.config.modules;
    }
  } else {
    p.config.modules = { ...p.config.modules, i18n: languageSettings.parse(s) };
    p.warnings.push(...diagnostics(s, data));
  }
  const outputs = await languageOutputs(p, data);
  const source = coreOutputs(p.config).find((o) => o.path === bridge)!;
  return execute(p, f, [source, ...outputs], {
    retireLanguage,
    translations: s ? messageChanges(data, originals) : [],
    edits: destructive ? [] : undefined,
  });
}
export async function languageModule(p: Project, f: Flags, op: string) {
  const old = p.config.modules?.i18n;
  if (op === "add" && old) throw Error("i18n já instalado.");
  if (op !== "add" && !old) throw Error("Instale i18n com module:add.");
  if (op === "remove") return update(p, undefined, f, {}, {}, true);
  const initial = String(
    p.config.env.find((e) => e.name === "NEXT_PUBLIC_DEFAULT_LANGUAGE")?.default ?? "pt-BR",
  );
  if (f.interactive) {
    f.locale ??= await input({
      message: "Idioma padrão",
      default: old?.defaultLanguage ?? initial,
      validate: (v) => localeCode.safeParse(v).success || "Exemplo: pt-BR",
    });
    if (!old)
      f.languages ??= await input({ message: "Idiomas adicionais separados por vírgulas (opcional)" });
    f.detect ??= String(await confirm({ message: "Detectar idioma?", default: old?.detect ?? true }));
    f.persist ??= String(
      await confirm({
        message: "Manter preferência após fechar o navegador?",
        default: old?.persist ?? true,
      }),
    );
  }
  const code = localeCode.parse(f.locale ?? old?.defaultLanguage ?? initial);
  const codes = [
    code,
    ...(f.languages ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => localeCode.parse(x)),
  ];
  const s = languageSettings.parse({
    defaultLanguage: code,
    detect: f.detect === undefined ? (old?.detect ?? true) : bool(f.detect),
    persist: f.persist === undefined ? (old?.persist ?? true) : bool(f.persist),
    languages: old?.languages ?? codes.map(definition),
  });
  const { data, originals } = await dictionaries(p, s);
  if (!old) {
    if (Object.keys(originals).length) throw Error("Diretório de traduções já contém arquivos.");
    data[code]["common.welcome"] = code.startsWith("pt") ? "Olá, {name}!" : "Hello, {name}!";
  }
  return update(p, s, f, data, originals);
}
export async function languageCommand(
  p: Project,
  f: Flags,
  type: "language" | "translation",
  operation: string,
) {
  const s = p.config.modules?.i18n;
  if (!s) throw Error("Instale i18n com npm run module:add -- --name i18n.");
  const op = operation === "manage" && f.interactive ? await pick("Operação", operations[type]) : operation;
  if (op === "manage") throw Error("Use um subcomando ou terminal interativo.");
  const { data, originals } = await dictionaries(p, s);
  const codes = Object.keys(data);
  if (op === "list")
    return type === "language" ? s.languages : f.locale ? (data[localeCode.parse(f.locale)] ?? {}) : data;
  if (op === "check") {
    const warnings = diagnostics(s, data);
    return { valid: !warnings.length, warnings };
  }
  if (op === "edit") {
    const paths = Object.keys(originals);
    const file = f.source ?? (f.interactive ? await pick("Arquivo", paths) : "");
    if (!paths.includes(file)) throw Error("Escolha um --source existente.");
    return openEditor(p, f, file);
  }
  if (type === "language") {
    if (f.interactive)
      f.locale ??=
        op === "add"
          ? await input({
              message: "Código do idioma",
              validate: (v) => localeCode.safeParse(v).success || "Exemplo: en-US",
            })
          : await pick("Idioma", codes);
    const code = localeCode.parse(f.locale);
    let lang = s.languages.find((l) => l.code === code);
    if (op === "add") {
      if (lang) throw Error("Idioma já existe.");
      lang = definition(code);
      s.languages.push(lang);
      data[code] = {};
    }
    if (!lang) throw Error("Idioma ausente.");
    if (op === "remove") {
      if (code === s.defaultLanguage) throw Error("Escolha outro idioma padrão antes de remover.");
      s.languages = s.languages.filter((l) => l.code !== code);
      delete data[code];
    } else {
      if (f.interactive) {
        f.label ??= await input({ message: "Nome", default: lang.label });
        f.direction ??= await select({
          message: "Direção",
          choices: ["ltr", "rtl"],
          default: lang.direction,
        });
        f.default ??= await confirm({ message: "Definir como padrão?", default: false });
      }
      lang.label = f.label ?? lang.label;
      lang.direction = z.enum(["ltr", "rtl"]).parse(f.direction ?? lang.direction);
      if (f.default) s.defaultLanguage = code;
    }
  } else {
    const main = data[s.defaultLanguage];
    const allKeys = [...new Set(Object.values(data).flatMap((x) => Object.keys(x)))];
    if (f.interactive)
      f.key ??=
        op === "add"
          ? await input({
              message: "Chave (contexto.nome)",
              validate: (k) => keySchema.safeParse(k).success || "Use contexto.nome",
            })
          : await pick("Chave", allKeys);
    const key = keySchema.parse(f.key);
    if ((op === "add") === allKeys.includes(key)) throw Error("Chave já cadastrada ou ausente.");
    if (op === "rename") {
      const to = keySchema.parse(
        f.to ?? (f.interactive ? await input({ message: "Nova chave" }) : undefined),
      );
      if (allKeys.includes(to)) throw Error("Chave já cadastrada.");
      for (const map of Object.values(data))
        if (Object.hasOwn(map, key)) {
          map[to] = map[key];
          delete map[key];
        }
    } else if (op === "remove") {
      if (f.locale && (!data[f.locale] || f.locale === s.defaultLanguage))
        throw Error("Para excluir a chave globalmente omita --locale.");
      for (const code of f.locale ? [f.locale] : codes) delete data[code][key];
    } else {
      const selected = f.locale
        ? [f.locale]
        : f.interactive
          ? [s.defaultLanguage, ...codes.filter((c) => c !== s.defaultLanguage)]
          : [s.defaultLanguage];
      for (const code of selected) {
        if (!codes.includes(code)) throw Error("Idioma ausente.");
        const text =
          f.value ??
          (f.interactive
            ? await input({ message: code + " · " + key, default: data[code][key] })
            : undefined);
        if (text === "" && code !== s.defaultLanguage) continue;
        const value = z.string().trim().min(1).parse(text);
        if (
          code !== s.defaultLanguage &&
          (!main[key] || variables(main[key]).join() !== variables(value).join())
        )
          throw Error("Crie a chave padrão e confira os parâmetros.");
        data[code][key] = value;
      }
    }
  }
  return update(p, s, f, data, originals, op === "remove");
}
for (const type of ["language", "translation"] as const)
  for (const op of ["manage", ...operations[type]])
    register(
      type + ":" + op,
      "Gerenciar " + type,
      [
        ["--locale <code>", "idioma"],
        ["--key <key>", "contexto.chave"],
        ["--label <text>", "nome"],
        ["--direction <mode>", "ltr | rtl"],
        ["--default", "definir padrão"],
        ["--value <text>", "texto"],
        ["--to <name>", "nova chave"],
        ["--source <path>", "arquivo JSON"],
      ],
      (p, f) => languageCommand(p, f, type, op),
    );
