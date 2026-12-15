import type { Output, Route } from "./schema.mts";
export type Resource = { feature: string; name: string; client?: boolean; route?: Route };

import { slug } from "./schema.mts";
import { screenProps } from "./routes.mts";

export const entries: Record<string, [string, string]> = {
  screen: ["screens", "screen.tsx"],
  component: ["components", "tsx"],
  hook: ["hooks", "ts"],
  service: ["services", "service.ts"],
  query: ["queries", "queries.ts"],
  mutation: ["mutations", "mutations.ts"],
  store: ["stores", "store.ts"],
  schema: ["schemas", "schema.ts"],
  layout: ["layouts", "layout.tsx"],
  template: ["layouts", "template.tsx"],
  api: ["server", "handler.ts"],
  action: ["server", "action.ts"],
  loading: ["screens", "loading.tsx"],
  error: ["screens", "error.tsx"],
  "not-found": ["screens", "not-found.tsx"],
  metadata: ["metadata", "metadata.ts"],
  form: ["components", "form.tsx"],
  test: ["tests", "test.ts"],
  util: ["utils", "ts"],
  type: ["types", "types.ts"],
};
export const pascal = (name: string) =>
  name
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("");
const camel = (symbol: string) => symbol[0].toLowerCase() + symbol.slice(1);
export function scaffold(kind: string, symbol: string) {
  const fn = camel(symbol);
  const hooks = "use" + symbol;
  const ui = `import { Section } from "@/shared/components/Layout";
    export default function ${symbol}() { return <Section aria-label="${symbol}" />; }`;
  const wrapper =
    'import type { ReactNode } from "react";\nexport default function ' +
    symbol +
    "({ children }: {children: ReactNode}) { return <>{children}</>; }";
  const templates: Record<string, string> = {
    component: ui,
    layout: wrapper,
    template: wrapper,
    loading: `import { Center } from "@/shared/components/Layout";
      import { Typography } from "@/shared/components/ui/Typography";
      import { Spinner } from "@/shared/shadcn/components/ui/spinner";
      export default function Loading() {
        return (
          <Center role="status" className="gap-2 py-12">
            <Spinner aria-hidden="true" />
            <Typography variant="muted">Carregando…</Typography>
          </Center>
        );
      }`,
    error: `"use client";
      import { Stack } from "@/shared/components/Layout";
      import { Alert, AlertTitle } from "@/shared/shadcn/components/ui/alert";
      import { Button } from "@/shared/shadcn/components/ui/button";
      export default function ErrorBoundary({ retry }: { error: unknown; retry: () => void }) {
        return (
          <Stack className="mx-auto max-w-lg items-start p-4">
            <Alert variant="destructive">
              <AlertTitle>Falha ao abrir a página.</AlertTitle>
            </Alert>
            <Button type="button" onClick={() => retry()}>Tentar novamente</Button>
          </Stack>
        );
      }`,
    "not-found": `import { PageHeader } from "@/shared/components/PageHeader";
      import { PageLayout } from "@/shared/components/PageLayout";
      export default function NotFound() {
        return <PageLayout><PageHeader title="Página não encontrada" /></PageLayout>;
      }`,
    metadata:
      'import type { Metadata } from "next";\nexport const metadata: Metadata = { title: ' +
      JSON.stringify(symbol) +
      " };",
    api: 'export function GET() { return Response.json({ status: "ok" }); }',
    action:
      '"use server";\nexport async function ' +
      fn +
      "(input: FormData) { return { fields: [...input.keys()] }; }",
    hook:
      '"use client";\nimport { useState } from "react";\nexport function ' +
      hooks +
      "() { return useState(false); }",
    service:
      "export async function " +
      fn +
      '(url: URL, signal?: AbortSignal) {\nconst response = await fetch(url, { signal });\nif (!response.ok) throw new Error("Falha na requisição");\nreturn response.json() as Promise<unknown>;\n}',
    query:
      'import { queryOptions } from "@tanstack/react-query";\nexport function ' +
      fn +
      "(queryFn: () => Promise<unknown>) { return queryOptions({ queryKey: [" +
      JSON.stringify(fn) +
      "], queryFn }); }",
    mutation:
      '"use client";\nimport { useMutation } from "@tanstack/react-query";\nexport function ' +
      hooks +
      "(mutationFn: (input: string) => Promise<unknown>) { return useMutation({ mutationFn }); }",
    store:
      'import { createStore } from "zustand/vanilla";\nexport function create' +
      symbol +
      "Store(initial = false) { return createStore(() => ({ enabled: initial })); }",
    schema:
      'import { z } from "zod";\nexport const ' +
      fn +
      "Schema = z.object({ name: z.string().trim().min(1) });",
    form:
      'import type { ComponentProps } from "react";\nexport function ' +
      symbol +
      '(props: ComponentProps<"form">) { return <form {...props} />; }',
    test: 'import { describe } from "vitest";\ndescribe.todo(' + JSON.stringify(symbol) + ");",
    util: "export function " + fn + "(value: string) { return value.trim(); }",
    type: "export type " + symbol + " = { id: string };",
  };
  return templates[kind];
}

const plop = async () => {
  const { default: nodePlop } = await import("node-plop");
  const api = await nodePlop();
  api.setHelper("scaffold", scaffold);
  return api;
};
export async function ask(kind: string, field: string, message: string): Promise<string> {
  const api = await plop();
  api.setGenerator("input", {
    description: kind,
    prompts: [{ type: "input", name: field, message }],
    actions: [],
  });
  return (await api.getGenerator("input").runPrompts())[field];
}
export async function generate(kind: string, { feature, name, client, route }: Resource): Promise<Output> {
  slug.parse(feature);
  slug.parse(name);
  const [directory, suffix] = entries[kind];
  const path = ["src/features", feature, directory, name + "." + suffix].join("/");
  const symbol = pascal(name) + (kind === "screen" ? "Screen" : "");
  const api = await plop();
  const properties = kind === "screen" && route ? screenProps(route) : [];
  const fieldTypes = properties
    .map(({ prop, type, optional }) => prop + (optional ? "?" : "") + ": " + type)
    .join("; ");
  const content =
    kind === "screen"
      ? api.renderString(
          `{{{directive}}}import { PageLayout } from "@/shared/components/PageLayout";
          import { PageHeader } from "@/shared/components/PageHeader";
          export default function {{symbol}}({{{signature}}}) {
            {{#if signature}}void props;{{/if}}
            return <PageLayout><PageHeader title="{{name}}" /></PageLayout>;
          }`,
          {
            directive: client ? '"use client";\n' : "",
            symbol,
            signature: fieldTypes ? "props: { " + fieldTypes + " }" : "",
            name,
          },
        )
      : api.renderString("{{{scaffold kind symbol}}}", { kind, symbol });
  return { path, content, ownership: "scaffolded", generator: kind, resources: [feature] };
}
