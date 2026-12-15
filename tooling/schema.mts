import { z } from "zod";

export const slug = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
export const identifier = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/)
  .refine((value) => !["__proto__", "prototype", "constructor"].includes(value));
export const accessSchema = z.union([
  z.enum(["public", "authenticated", "guest"]),
  z.strictObject({
    roles: z.array(z.string().regex(/^[a-zA-Z][\w:-]*$/)).min(1),
  }),
]);
export const environmentSchema = z.enum(["all", "development", "production"]);
const route = z
  .strictObject({
    path: z.string(),
    name: identifier.optional(),
    access: accessSchema.optional(),
    environment: environmentSchema.optional(),
    screen: z.string().optional(),
    handler: z.string().optional(),
    params: z.record(identifier, identifier).default({}),
    searchParams: identifier.optional(),
    files: z
      .partialRecord(z.enum(["layout", "template", "loading", "error", "not-found", "metadata"]), z.string())
      .default({}),
  })
  .refine((value) => Boolean(value.screen) !== Boolean(value.handler))
  .refine(
    (value) =>
      !value.handler ||
      !(value.searchParams || Object.keys(value.params).length || Object.keys(value.files).length),
    "Handler não aceita opções de interface.",
  );
const env = z.strictObject({
  name: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
  type: z.enum(["string", "url", "number", "boolean", "enum"]),
  description: z
    .string()
    .regex(/^[^\r\n]*$/)
    .default(""),
  required: z.boolean().default(false),
  default: z.union([z.string(), z.number(), z.boolean()]).optional(),
  values: z.array(z.string()).optional(),
});
export const sessionSettings = z
  .strictObject({
    adapter: z.enum(["custom", "http"]).default("custom"),
    endpoint: z
      .string()
      .regex(/^\/(?!\/)[a-zA-Z0-9_/-]+$/)
      .default("/auth/me"),
    cookie: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/)
      .default("session"),
    client: z.boolean().default(false),
    roles: z.boolean().default(true),
    staleTime: z.number().int().min(0).max(2147483647).default(60000),
    refetchOnWindowFocus: z.boolean().default(true),
  })
  .refine(
    (s) => s.adapter !== "http" || s.endpoint.replace(/\/+$/, "") !== "/api/session",
    "O endpoint não pode apontar para a própria API de sessão.",
  );
export type SessionSettings = z.infer<typeof sessionSettings>;
export const tokenValue = z
  .string()
  .regex(
    /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|oklch\((?:0(?:\.\d+)?|1) (?:0(?:\.\d+)?|1) \d+(?:\.\d+)?(?: \/ \d+%)?\)|(?:0|\d+(?:\.\d+)?(?:rem|px|em|%))|transparent)$/,
  );
const palette = z.strictObject({
  label: z.string().trim().min(1),
  light: z.record(slug, tokenValue),
  dark: z.record(slug, tokenValue),
});
export const appearance = z
  .strictObject({ defaultTheme: slug, palettes: z.record(slug, palette) })
  .refine(
    (v) => Object.hasOwn(v.palettes, "default") && Object.hasOwn(v.palettes, v.defaultTheme),
    "Paleta padrão ausente",
  );
export const localeCode = z
  .string()
  .regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/)
  .refine((code) => {
    try {
      return Intl.getCanonicalLocales(code)[0] === code;
    } catch {
      return false;
    }
  }, "Use uma localidade válida, como pt-BR");
export const languageSettings = z
  .strictObject({
    defaultLanguage: localeCode,
    detect: z.boolean(),
    persist: z.boolean(),
    languages: z
      .array(
        z.strictObject({
          code: localeCode,
          label: z.string().trim().min(1),
          direction: z.enum(["ltr", "rtl"]),
        }),
      )
      .min(1),
  })
  .refine(
    (s) =>
      s.languages.some((l) => l.code === s.defaultLanguage) &&
      new Set(s.languages.map((l) => l.code)).size === s.languages.length,
    "Idioma padrão ausente ou duplicado",
  );
export type LanguageSettings = z.infer<typeof languageSettings>;
export const configSchema = z.strictObject({
  version: z.literal(1),
  appearance: appearance.optional(),
  project: z.strictObject({ name: slug }),
  modules: z
    .strictObject({ i18n: languageSettings.optional(), session: sessionSettings.optional() })
    .optional(),
  generators: z.strictObject({ clientScreens: z.boolean() }),
  routes: z.array(route),
  providers: z
    .array(
      z.strictObject({
        id: slug,
        source: z
          .string()
          .regex(new RegExp("^src/(?:features|shared)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+[.]tsx?$")),
        boundary: z.enum(["server", "client"]),
        enabled: z.boolean().default(true),
        props: z.record(identifier, z.json()).default({}),
        dependsOn: z.array(slug).default([]),
      }),
    )
    .default([]),
  styles: z
    .array(
      z.string().regex(new RegExp("^src/(?:features|shared)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+[.]css$")),
    )
    .default([]),
  query: z.strictObject({
    staleTime: z.number().int().nonnegative(),
    gcTime: z.number().int().nonnegative(),
    retry: z.number().int().nonnegative(),
    refetchOnWindowFocus: z.boolean(),
  }),
  env: z.array(env),
});
export const manifestSchema = z.strictObject({
  version: z.literal(1),
  files: z.record(
    z.string(),
    z.strictObject({
      ownership: z.enum(["managed", "scaffolded", "manual"]),
      generator: z.string(),
      templateVersion: z.literal(1),
      hash: z.string().regex(/^[a-f0-9]{64}$/),
      resources: z.array(z.string()),
    }),
  ),
});

export type Config = z.infer<typeof configSchema>;
export type Route = Config["routes"][number];
export type Provider = Config["providers"][number];
export type Env = Config["env"][number];
export type Output = {
  path: string;
  content: string;
  ownership: "managed" | "scaffolded";
  generator: string;
  resources?: string[];
};
