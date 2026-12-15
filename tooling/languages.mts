import { readFile, readdir } from "node:fs/promises";
import { z } from "zod";
import { identifier, type LanguageSettings, type Output } from "./schema.mts";
import { safePath, read, json, type Project, type Change } from "./files.mts";
export const root = "src/core/i18n/";
export type Messages = Record<string, Record<string, string>>;
export const keySchema = z
  .string()
  .refine(
    (k) => k.split(".").length >= 2 && k.split(".").every((s) => identifier.safeParse(s).success),
    "Use namespace.chave",
  );
export const variables = (value: string) =>
  [...new Set(Array.from(value.matchAll(/\{(\w+)\}/g), (m) => m[1]))].sort();
export async function dictionaries(p: Project, s: LanguageSettings) {
  const data: Messages = {};
  const originals: Record<string, string> = {};
  for (const { code } of s.languages) {
    const dir = root + "messages/" + code;
    const names = await readdir(await safePath(p.root, dir)).catch((e) => {
      if (e.code !== "ENOENT") throw e;
      return [] as string[];
    });
    const group: Record<string, string> = {};
    for (const file of names.sort()) {
      if (!file.endsWith(".json")) continue;
      const namespace = identifier.parse(file.slice(0, -5));
      const path = dir + "/" + file;
      const raw = await read(p.root, path);
      if (raw === null) throw Error("Tradução ausente: " + path);
      originals[path] = raw;
      const entries = z.record(z.string(), z.string()).parse(JSON.parse(raw));
      for (const [k, v] of Object.entries(entries)) group[keySchema.parse(namespace + "." + k)] = v;
    }
    data[code] = group;
  }
  return { data, originals };
}
export function diagnostics(s: LanguageSettings, data: Messages) {
  const main = data[s.defaultLanguage],
    warnings: string[] = [];
  for (const [code, map] of Object.entries(data)) {
    for (const [key, text] of Object.entries(main)) {
      if (!Object.hasOwn(map, key)) warnings.push(code + " · ausente: " + key);
      else if (variables(text).join() !== variables(map[key]).join())
        warnings.push(code + " · parâmetros divergentes: " + key);
    }
    for (const key of Object.keys(map))
      if (!Object.hasOwn(main, key)) warnings.push(code + " · sem chave no idioma padrão: " + key);
  }
  return warnings;
}
export function messageChanges(data: Messages, originals: Record<string, string>) {
  const edits: Change[] = [];
  const groups: Messages = {};
  for (const [code, entries] of Object.entries(data)) {
    for (const [key, text] of Object.entries(entries)) {
      const [namespace, ...rest] = keySchema.parse(key).split(".");
      const path = root + "messages/" + code + "/" + namespace + ".json";
      (groups[path] ??= {})[rest.join(".")] = text;
    }
  }
  for (const path of new Set([...Object.keys(groups), ...Object.keys(originals)])) {
    const previous = originals[path] ?? null,
      content = groups[path] ? json(groups[path]) : null;
    if (previous && content && json(JSON.parse(previous)) === content) continue;
    if (previous !== content) edits.push({ path, previous, content });
  }
  return edits;
}
export async function languageOutputs(p: Project, messages?: Messages): Promise<Output[]> {
  const settings = p.config.modules?.i18n;
  if (!settings) return [];
  const data = messages ?? (await dictionaries(p, settings)).data;
  const keys = Object.entries(data[settings.defaultLanguage]);
  const vars = keys
    .map(
      ([k, v]) =>
        JSON.stringify(k) +
        ":" +
        (variables(v)
          .map((n) => JSON.stringify(n))
          .join("|") || "never"),
    )
    .join(";");
  const files: Output[] = [
    {
      path: root + "catalog.generated.ts",
      generator: "i18n",
      ownership: "managed",
      content:
        "export const settings=" +
        JSON.stringify(settings) +
        " as const; export const messages=" +
        JSON.stringify(data) +
        "; export type Variables={" +
        vars +
        "};",
    },
  ];
  for (const file of ["index", "language", "server"]) {
    const content = await readFile(new URL("./templates/" + file + ".ts.txt", import.meta.url), "utf8");
    files.push({ path: root + file + ".ts", content, ownership: "scaffolded", generator: "i18n" });
  }
  return files;
}
