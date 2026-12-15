import type { Project } from "./files.mts";
import type { Route, Output } from "./schema.mts";
type Param = { type: string; optional?: boolean };
import { readdir } from "node:fs/promises";

import { identifier, slug } from "./schema.mts";
import { read, safePath } from "./files.mts";

export function routePath(value: string, manual = false) {
  if (!value.startsWith("/") || value.includes("//") || (value.length > 1 && value.endsWith("/"))) {
    throw new Error("Informe um caminho físico absoluto do App Router.");
  }
  const parts = value.slice(1).split("/").filter(Boolean);
  const params: Record<string, Param> = {};
  const url = [];
  let catchAll = false;
  for (const part of parts) {
    if (manual && /^\([^.][^()]*\)$/.test(part)) continue;
    if (/^\([a-z][a-z0-9-]*\)$/.test(part)) continue;
    if (catchAll) throw new Error("Catch-all deve ser o último segmento público.");
    const dynamic = /^\[(\.\.\.)?([A-Za-z_][A-Za-z0-9_]*)\]$/.exec(part);
    const optional = /^\[\[\.\.\.([A-Za-z_][A-Za-z0-9_]*)\]\]$/.exec(part);
    if (dynamic || optional) {
      const key = identifier.parse(optional?.[1] ?? dynamic?.[2]);
      if (Object.hasOwn(params, key)) throw new Error("Parâmetro duplicado: " + key);
      catchAll = Boolean(optional || dynamic?.[1]);
      params[key] = {
        type: catchAll ? "string[]" : "string",
        optional: Boolean(optional),
      };
      url.push(optional ? "[[...]]" : catchAll ? "[...]" : "[]");
    } else {
      if (!manual) slug.parse(part);
      else if (part.startsWith("@") || /[()[\]]/.test(part)) throw new Error("Segmento especial");
      url.push(part);
    }
  }
  return {
    directory: ["src/app", ...parts].join("/"),
    params,
    url: "/" + url.join("/"),
  };
}

export async function routeInventory(root: string, includeSpecial = false) {
  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(await safePath(root, dir), {
      withFileTypes: true,
    });
    const nested = await Promise.all(
      entries.flatMap((item) =>
        item.isDirectory() && !item.name.startsWith("_") ? [walk(dir + "/" + item.name)] : [],
      ),
    );
    const pattern = includeSpecial
      ? /^(page|route|layout|template|loading|error|not-found)\.(tsx?|jsx?)$/
      : /^(page|route)\.(tsx?|jsx?)$/;
    return [
      ...entries
        .filter((item) => item.isFile() && pattern.test(item.name))
        .map((item) => dir + "/" + item.name),
      ...nested.flat(),
    ];
  }
  return (await walk("src/app")).sort();
}
export function moduleName(path: string, kind?: string) {
  const pattern =
    kind === "screen" || kind === "handler"
      ? /^src\/features\/[a-z][a-z0-9-]*\/(?:screens|server)\/[a-z][a-z0-9.-]*\.tsx?$/
      : /^src\/features\/[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*\/[a-z][a-z0-9.-]*\.tsx?$/;
  if (
    !(
      pattern.test(path) ||
      (!kind &&
        path.startsWith("src/shared/components/RouteFallbacks/") &&
        /^[a-z-]+[.]tsx$/.test(path.split("/").at(-1) ?? ""))
    ) ||
    path.includes("..")
  )
    throw new Error("Módulo inválido: " + path);
  if (kind === "screen" && !path.includes("/screens/")) throw new Error("Screen deve estar em screens/.");
  if (kind === "handler" && !path.includes("/server/")) throw new Error("Handler deve estar em server/.");
  return "@/" + path.slice(4).replace(/\.tsx?$/, "");
}
// Compare public segments, including dynamic names shared by different leaves.
function conflict(a: ReturnType<typeof routePath>, b: ReturnType<typeof routePath>) {
  const left = a.url.split("/").filter(Boolean);
  const right = b.url.split("/").filter(Boolean);
  const namesA = Object.keys(a.params),
    namesB = Object.keys(b.params);
  let param = 0;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const x = left[i],
      y = right[i];
    if (!x || !y) return (x ?? y) === "[[...]]";
    if (x !== y) return ["[...]", "[[...]]"].includes(x) && ["[...]", "[[...]]"].includes(y);
    if (x.startsWith("[") && namesA[param] !== namesB[param]) return true;
    if (x.startsWith("[")) param++;
  }
  return true;
}

export async function routeOutputs(project: Project, staged: Output[] = []) {
  const sources = new Set(staged.map(({ path }) => path));
  const managed: ReturnType<typeof routePath>[] = [];
  const outputs: Output[] = [];
  const existing = await routeInventory(project.root, true);
  const add = (path: string, content: string, resource: string) =>
    outputs.push({
      path,
      content,
      ownership: "managed",
      generator: "routes",
      resources: [resource],
    });

  for (const route of project.config.routes) {
    const parsed = routePath(route.path);
    if (project.config.modules?.session?.client && parsed.url === "/api/session")
      throw Error("Rota reservada ao módulo session.");
    if (project.config.modules?.session?.roles === false && typeof route.access === "object")
      throw Error("Habilite cargos no módulo session para " + route.path);
    const { directory, params } = parsed;
    const collision = managed.find((other) => conflict(other, parsed));
    if (collision) throw new Error("Colisão entre rotas: " + collision.directory + " e " + route.path);
    managed.push(parsed);
    const target = directory + (route.handler ? "/route.ts" : "/page.tsx");
    const source = route.handler ?? route.screen;
    if (!source) throw new Error("Rota sem implementação.");
    const imported = JSON.stringify(moduleName(source, route.handler ? "handler" : "screen"));
    if (!sources.has(source) && (await read(project.root, source)) === null)
      throw new Error("Implementação ausente: " + source);

    const restricted = route.access && route.access !== "public";
    const access = JSON.stringify(route.access);
    const disabled =
      route.environment && route.environment !== "all"
        ? "process.env.NODE_ENV !== " + JSON.stringify(route.environment)
        : "";
    if (route.handler) {
      const handler = restricted
        ? 'import {protectedGet} from "@/core/auth/access"; import {GET as handle} from ' +
          imported +
          "; const allowed=protectedGet(" +
          access +
          ",handle);"
        : "import {GET as allowed} from " + imported + ";";
      const code = disabled
        ? handler +
          "export async function GET(...args:Parameters<typeof allowed>){if(" +
          disabled +
          ")return new Response(null,{status:404});return allowed(...args);}"
        : restricted
          ? handler + "export {allowed as GET};"
          : "export { GET } from " + imported + ";\n";
      add(target, code, route.path);
    } else {
      const props = screenProps(route);
      const attributes = props
        .map(({ prop, key }) => prop + "={" + (key ? "values[" + JSON.stringify(key) + "]" : "search") + "}")
        .join(" ");
      const args = Object.keys(params).length || route.searchParams;
      const guard = disabled ? "if(" + disabled + ")notFound();" : "";
      const imports =
        (disabled ? 'import {notFound} from "next/navigation";' : "") +
        (restricted ? 'import {requirePage} from "@/core/auth/access";' : "");
      const fields = Object.entries(params)
        .map(([key, prop]) => key + (prop.optional ? "?" : "") + ": " + prop.type)
        .join("; ");
      const type =
        "{ " +
        (fields ? "params: Promise<{" + fields + "}>;" : "") +
        (route.searchParams ? "searchParams: Promise<Record<string, string | string[] | undefined>>;" : "") +
        " }";
      const metadata = route.files.metadata
        ? disabled
          ? "import {metadata as info} from " +
            JSON.stringify(moduleName(route.files.metadata)) +
            "; export const metadata=" +
            disabled +
            "?{}:info;"
          : "export { metadata } from " + JSON.stringify(moduleName(route.files.metadata)) + ";\n"
        : "";
      const body =
        (restricted ? "await requirePage(" + access + "," + JSON.stringify(parsed.url) + ");" : "") +
        (fields ? "const values = await props.params;\n" : "") +
        (route.searchParams ? "const search = await props.searchParams;\n" : "") +
        "return <Screen " +
        attributes +
        " />;";
      const component = args
        ? 'import { Suspense } from "react";\nasync function RouteContent(props: ' +
          type +
          ") {" +
          body +
          "}\n" +
          "export default function Page(props: " +
          type +
          ") { " +
          guard +
          " return <Suspense fallback={null}><RouteContent {...props} /></Suspense>; }\n"
        : restricted
          ? 'import {Suspense} from "react"; async function RouteContent(){' +
            body +
            "}export default function Page(){" +
            guard +
            "return <Suspense fallback={null}><RouteContent/></Suspense>;}"
          : "export default function Page() {" + guard + body + "}\n";
      add(target, imports + "import Screen from " + imported + ";\n" + metadata + component, route.path);
    }
    for (const [kind, path] of Object.entries(route.files)) {
      if (!sources.has(path) && (await read(project.root, path)) === null)
        throw new Error("Implementação ausente: " + path);
      if (kind === "metadata") continue;
      add(
        directory + "/" + kind + ".tsx",
        (kind === "error" ? '"use client";\n' : "") +
          "export { default } from " +
          JSON.stringify(moduleName(path)) +
          ";\n",
        route.path,
      );
    }
  }
  const destinations = new Set(outputs.map((item) => item.path.replace(/\.[^.]+$/, "").toLowerCase()));
  for (const path of existing) {
    const record = project.manifest.files[path];
    if (record?.ownership === "managed" && record.generator === "routes") continue;
    if (destinations.has(path.replace(/\.[^.]+$/, "").toLowerCase()))
      throw new Error("Colisão com arquivo manual: " + path);
    if (!/\/(page|route)\./.test(path)) continue;
    const physical = path.slice("src/app".length, path.lastIndexOf("/")) || "/";
    let manual;
    try {
      manual = routePath(physical, true);
    } catch {
      project.warnings.push("Rota manual preservada. Confira no build: " + path);
      continue;
    }
    if (managed.some((other) => conflict(other, manual))) throw new Error("Colisão com rota manual: " + path);
  }
  return [...outputs, routeCatalog(project)];
}

export function screenProps(route: Route) {
  const { params } = routePath(route.path);
  for (const key of Object.keys(route.params)) {
    if (!Object.hasOwn(params, key)) throw new Error("Parâmetro desconhecido: " + key);
  }
  const properties: (Param & { prop: string; key?: string })[] = Object.entries(params).map(
    ([key, value]) => ({
      key,
      prop: Object.hasOwn(route.params, key) ? route.params[key] : key,
      ...value,
    }),
  );
  if (route.searchParams)
    properties.push({
      prop: route.searchParams,
      type: "Record<string, string | string[] | undefined>",
    });
  if (properties.some(({ prop }) => prop === "key" || prop === "ref"))
    throw new Error("Mapeie key/ref para outra propriedade com --params.");
  if (new Set(properties.map(({ prop }) => prop)).size !== properties.length)
    throw new Error("Props mapeadas em duplicidade.");
  return properties;
}

export function routeName(path: string) {
  const parts = path.replace(/\([^)]+\)/g, "").match(/[a-zA-Z0-9_]+/g) ?? ["home"];
  return identifier.parse(parts.map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p)).join(""));
}
export function routeCatalog(project: Project): Output {
  const names = new Set<string>();
  const list = project.config.routes.map((route) => {
    const name = (route.name ??= routeName(route.path));
    if (names.has(name)) throw Error("Identificador de rota duplicado: " + name + ". Use --route-name.");
    names.add(name);
    const path = route.path.replace(/\/\([^)]+\)/g, "") || "/";
    return {
      name,
      path,
      kind: route.handler ? "api" : "page",
      access: route.access ?? "public",
      environment: route.environment ?? "all",
    };
  });
  const methods = list.map(({ name, path }) => {
    const fields = Object.entries(routePath(path).params);
    const query = fields.some(([k]) => k === "query") ? "$query" : "query";
    const props = fields.map(
      ([key, p]) =>
        key + (p.optional ? "?" : "") + ":" + (p.type === "string" ? "Segment" : "readonly Segment[]"),
    );
    const optional = fields.every(([, p]) => p.optional);
    return (
      name +
      ": (args:{" +
      [...props, query + "?:Query"].join(";") +
      "}" +
      (optional ? "={}" : "") +
      ")=>build(" +
      JSON.stringify(path) +
      ",args,args." +
      query +
      ")"
    );
  });
  return {
    path: "src/core/routes/routes.generated.ts",
    generator: "catalog",
    ownership: "managed",
    content:
      (methods.length
        ? "import {build,type Query" +
          (methods.some((m) => m.includes(":Segment") || m.includes("readonly Segment"))
            ? ",type Segment"
            : "") +
          '} from "./build";'
        : "") +
      "export const routeList=" +
      JSON.stringify(list) +
      " as const; export const routes={" +
      methods.join(",") +
      "};",
  };
}
