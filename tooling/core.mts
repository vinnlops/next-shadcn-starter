import type { Config, Env, Output } from "./schema.mts";
import { z } from "zod";
import { json } from "./files.mts";

const baseline: Record<string, [string, string]> = {
  NEXT_PUBLIC_APP_NAME: ["appName", "string"],
  NEXT_PUBLIC_DEFAULT_LANGUAGE: ["defaultLanguage", "string"],
  NEXT_PUBLIC_DEFAULT_TIMEZONE: ["defaultTimezone", "string"],
  NEXT_PUBLIC_AUTO_DETECT_LOCALE: ["autoDetectLocale", "boolean"],
  API_URL: ["apiUrl", "url"],
  API_TIMEOUT_MS: ["apiTimeoutMs", "number"],
};
const schemas = {
  string: () => z.string().trim().min(1),
  url: () => z.url({ protocol: /^https?$/ }),
  number: () => z.coerce.number().int().positive(),
  boolean: () => z.stringbool(),
  enum: (values?: string[]) => z.enum(values ?? []),
};
const code: Partial<Record<Env["type"], string>> = {
  string: "z.string().trim().min(1)",
  url: "z.url({ protocol: /^https?$/ })",
  number: "z.coerce.number().int().positive()",
  boolean: "z.stringbool()",
};

export function envSchema(entry: Env) {
  if (
    entry.type === "enum" &&
    (!entry.values?.length || new Set(entry.values).size !== entry.values.length)
  ) {
    throw new Error("Enumeração vazia ou duplicada: " + entry.name);
  }
  const schema: z.ZodType<string | number | boolean> = schemas[entry.type](entry.values);
  if (entry.default !== undefined) {
    if (
      /SECRET|TOKEN|PASSWORD|CREDENTIAL|(?:^|_)KEY(?:_|$)/i.test(entry.name) ||
      (!entry.name.startsWith("NEXT_PUBLIC_") && typeof entry.default === "string")
    ) {
      throw new Error("Variável potencialmente sensível não aceita valor padrão: " + entry.name);
    }
    const valid =
      entry.type === "boolean"
        ? typeof entry.default === "boolean"
        : entry.type === "number"
          ? typeof entry.default === "number" && schema.safeParse(entry.default).success
          : typeof entry.default === "string" && schema.safeParse(entry.default).success;
    if (
      !valid ||
      (entry.type === "url" &&
        (new URL(String(entry.default)).username || new URL(String(entry.default)).password))
    )
      throw new Error("Valor padrão inválido: " + entry.name);
    return schema.default(entry.default);
  }
  return entry.required ? schema : schema.optional();
}

export function coreOutputs(config: Config) {
  const output = (path: string, content: string): Output => ({
    path,
    content,
    ownership: "managed",
    generator: "core",
  });
  const names = new Set();
  for (const entry of config.env) {
    if (names.has(entry.name)) throw new Error("Variável duplicada: " + entry.name);
    names.add(entry.name);
    envSchema(entry);
  }
  for (const [name, [, type]] of Object.entries(baseline)) {
    const entry = config.env.find((item) => item.name === name);
    if (!entry || entry.type !== type || (name !== "API_URL" && entry.default === undefined))
      throw new Error("Variável estrutural obrigatória: " + name);
  }
  const outputs = [
    output(
      "src/core/format/locale.generated.ts",
      config.modules?.i18n
        ? '"use client";export {useLocale,LocaleSync} from "../i18n";'
        : '"use client";import {publicEnv} from "@/core/config/public-env";export function useLocale(){return publicEnv.defaultLanguage} export function LocaleSync(){return null;}',
    ),
    output(
      "src/core/auth/source.generated.ts",
      config.modules?.session
        ? 'import "server-only"; export {resolveSession,getRoles} from "../session/adapter";'
        : 'import "server-only";import type {SessionUser} from "./policy";export {defaultRoles as getRoles} from "./policy";export async function resolveSession():Promise<SessionUser|null>{throw Error("Configure getSession em src/core/auth/session.ts ou instale o módulo session.");}',
    ),
    output(
      "src/core/query/query-settings.generated.ts",
      "export const querySettings = " + json(config.query),
    ),
  ];
  for (const scope of ["public", "server"]) {
    const isPublic = scope === "public";
    const entries = config.env.filter(({ name }) => name.startsWith("NEXT_PUBLIC_") === isPublic);
    const property = ({ name }: Env) => baseline[name]?.[0] ?? name;
    const shape = entries.map((entry) => {
      const expression = code[entry.type] ?? "z.enum(" + JSON.stringify(entry.values) + ")";
      return (
        property(entry) +
        ": " +
        expression +
        (entry.default !== undefined
          ? ".default(" + JSON.stringify(entry.default) + ")"
          : entry.required
            ? ""
            : ".optional()")
      );
    });
    const values = entries.map((entry) => property(entry) + ": process.env." + entry.name);
    const parse = "schema.parse({" + values.join(",") + "})";
    outputs.push(
      output(
        "src/core/config/" + scope + "-env.generated.ts",
        (isPublic ? "" : 'import "server-only";\n') +
          'import { z } from "zod";\n' +
          "const schema = z.object({" +
          shape.join(",") +
          "});\n" +
          (isPublic
            ? "export const publicEnv = " + parse + ";"
            : "export function getServerEnv() { return " + parse + "; }"),
      ),
    );
  }
  return [...outputs, output(".env.example", exampleEnv(config))];
}
export function exampleEnv(config: Config) {
  return (
    config.env
      .map(({ name, description, default: value }) => {
        const text =
          value === undefined
            ? "# " + name + "="
            : name + "=" + JSON.stringify(String(value)).replaceAll("$", "\\$");
        return (description ? "# " + description + "\n" : "") + text;
      })
      .join("\n\n") + "\n"
  );
}
