import { isDeepStrictEqual } from "node:util";
import { basename } from "node:path";
import { z } from "zod";
import type { Project } from "./files.mts";
import { checkSync } from "./sync.mts";
import { accessSchema, environmentSchema, slug, identifier, type Output, type Route } from "./schema.mts";
import { entries, generate, type Resource } from "./generators.mts";
import { routeCatalog, routeOutputs, routeInventory, routePath } from "./routes.mts";
import { register, feature, name, input, parseJson, execute, type Flags } from "./command.mts";
const physical = ["--route <path>", "caminho físico do App Router"];
const hasScreen = ["--screen <name>", "nome da Screen"];
const boundaries = ["loading", "error", "not-found"] as const;
const screenOptions = [
  ["--client", "gerar Client Screen"],
  ["--server", "gerar Server Screen"],
];
const policies = [
  ["--route-name <id>", "identificador estável para URLs"],
  ["--access <mode>", "public | guest | authenticated"],
  ["--roles <list>", "cargos aceitos, separados por vírgulas"],
  ["--environment <mode>", "all | development | production"],
];
function policy(route: Route, flags: Flags) {
  if (flags.routeName !== undefined) route.name = identifier.parse(flags.routeName);
  if (flags.roles !== undefined && flags.access !== undefined) throw Error("Escolha --roles ou --access.");
  if (flags.roles !== undefined)
    route.access = accessSchema.parse({
      roles: flags.roles.split(",").map((v) => v.trim()),
    });
  if (flags.access !== undefined) route.access = accessSchema.parse(flags.access);
  if (flags.environment !== undefined) route.environment = environmentSchema.parse(flags.environment);
}
const routeOptions = [
  ...policies,
  physical,
  ["--params <json>", "mapa parâmetro → prop"],
  ["--search-params <prop>", "prop dos parâmetros da query"],
  ...boundaries.map((kind) => ["--" + kind + " <mode>", "inherit | custom | default | none"]),
  ["--layout <source>", "associar layout existente"],
  ["--template <source>", "associar template existente"],
  ["--metadata", "gerar configuração de metadata"],
];
async function syncRoutes(project: Project, flags: Flags, staged: Output[] = []) {
  return execute(project, flags, [...staged, ...(await routeOutputs(project, staged))], {
    reconcile: new Set(["routes"]),
  });
}
function getRoute(project: Project, path: string) {
  const route = project.config.routes.find((item) => item.path === path);
  if (!route) throw new Error("Rota gerenciada não encontrada: " + path);
  return route;
}
async function configureRoute(route: Route, flags: Flags, data: Resource, staged: Output[]) {
  if (flags.params !== undefined)
    route.params = z.record(identifier, identifier).parse(parseJson(flags, "params"));
  if (flags.searchParams !== undefined) route.searchParams = identifier.parse(flags.searchParams);
  for (const kind of boundaries) {
    if (flags[kind === "not-found" ? "notFound" : kind] === undefined) continue;
    const mode = z
      .enum(["inherit", "custom", "default", "none"])
      .parse(flags[kind === "not-found" ? "notFound" : kind]);
    if (mode === "custom" || mode === "default") {
      const file = await generate(kind, data);
      if (mode === "default") {
        file.path = "src/shared/components/RouteFallbacks/" + kind + ".tsx";
        file.resources = [kind];
      }
      route.files[kind] = file.path;
      staged.push(file);
    } else delete route.files[kind];
  }
  for (const kind of ["layout", "template"] as const)
    if (flags[kind] !== undefined) route.files[kind] = flags[kind];
  if (flags.metadata) {
    const file = await generate("metadata", data);
    route.files.metadata = file.path;
    staged.push(file);
  }
}

for (const kind of Object.keys(entries).filter((kind) => kind !== "api")) {
  register(
    "gen:" + kind,
    "Criar " + kind,
    [feature, name, ...(kind === "screen" ? screenOptions : [])],
    async (project, flags) => {
      if (flags.client && flags.server) throw new Error("Escolha --client ou --server.");
      const data = {
        feature: await input(flags, "feature"),
        name: await input(flags, "name"),
        client: !flags.server && (flags.client ?? project.config.generators.clientScreens),
      };
      return execute(project, flags, [await generate(kind, data)]);
    },
  );
}
register(
  "gen:feature",
  "Criar uma feature com os recursos selecionados",
  [feature, ["--resources <list>", "lista de generators, separada por vírgulas"]],
  async (project, flags) => {
    const selected = (flags.resources ?? "screen").split(",").map((item) => item.trim());
    const id = slug.parse(await input(flags, "feature"));
    const outputs = [];
    for (const kind of new Set(selected)) {
      if (!Object.hasOwn(entries, kind)) throw new Error("Recurso desconhecido: " + kind);
      outputs.push(
        await generate(kind, {
          feature: id,
          name: id,
          client: project.config.generators.clientScreens,
        }),
      );
    }
    return execute(project, flags, outputs);
  },
);
for (const kind of ["page", "route", "api"]) {
  register(
    "gen:" + kind,
    "Criar um adaptador nativo do App Router",
    [
      feature,
      hasScreen,
      ...(kind === "api" ? [physical, ...policies] : routeOptions),
      ...(kind === "page" ? screenOptions : []),
    ],
    async (project, flags) => {
      const featureName = slug.parse(await input(flags, "feature"));
      const screenName = slug.parse(await input(flags, "screen"));
      if (flags.client && flags.server) throw new Error("Escolha --client ou --server.");
      const path = await input(flags, "route");
      routePath(path);
      const existing = project.config.routes.find((route) => route.path === path);
      const data = {
        feature: featureName,
        name: screenName,
        client: !flags.server && (flags.client ?? project.config.generators.clientScreens),
      };
      const route: Route = { path, params: {}, files: {} };
      if (existing?.name) route.name = existing.name;
      policy(route, flags);
      const outputs: Output[] = [];
      if (kind === "api") {
        const handler = await generate("api", data);
        route.handler = handler.path;
        outputs.push(handler);
      } else {
        route.screen = "src/features/" + featureName + "/screens/" + screenName + ".screen.tsx";
        await configureRoute(route, flags, data, outputs);
        if (kind === "page") outputs.unshift(await generate("screen", { ...data, route }));
      }
      if (existing && !isDeepStrictEqual(existing, route))
        throw new Error("Use route:configure ou route:bind para alterar a rota.");
      if (!existing) project.config.routes.push(route);
      return syncRoutes(project, flags, outputs);
    },
  );
}

register("route:list", "Listar rotas gerenciadas e manuais", [], async (project) => ({
  managed: project.config.routes,
  files: await routeInventory(project.root),
}));
register("route:info", "Mostrar a configuração da rota", [physical], async (project, flags) =>
  getRoute(project, await input(flags, "route")),
);
register("route:tree", "Listar arquivos do App Router por caminho físico", [], async (project) =>
  (await routeInventory(project.root)).sort(),
);
register(
  "route:bind",
  "Associar outra Screen",
  [physical, ["--source <file>", "caminho da Screen existente"]],
  async (project, flags) => {
    const route = getRoute(project, await input(flags, "route"));
    if (route.handler) throw new Error("A rota selecionada é um Route Handler.");
    route.screen = await input(flags, "source");
    return syncRoutes(project, flags);
  },
);
register(
  "route:configure",
  "Configurar parâmetros, metadata e componentes de segmento",
  routeOptions,
  async (project, flags) => {
    const route = getRoute(project, await input(flags, "route"));
    policy(route, flags);
    if (!route.screen) {
      if (
        [
          flags.params,
          flags.searchParams,
          flags.layout,
          flags.template,
          flags.loading,
          flags.error,
          flags.notFound,
          flags.metadata,
        ].some((value) => value !== undefined)
      )
        throw Error("API não aceita opções de interface.");
      return syncRoutes(project, flags);
    }
    const staged: Output[] = [];
    await configureRoute(
      route,
      flags,
      {
        feature: route.screen.split("/")[2],
        name: basename(route.screen, ".screen.tsx"),
      },
      staged,
    );
    return syncRoutes(project, flags, staged);
  },
);
for (const operation of ["move", "rename", "remove"]) {
  register(
    "route:" + operation,
    "Alterar somente os adaptadores da rota",
    [physical, ["--to <path>", "novo caminho físico"]],
    async (project, flags) => {
      const route = getRoute(project, await input(flags, "route"));
      if (operation === "remove")
        project.config.routes = project.config.routes.filter((item) => item !== route);
      else route.path = await input(flags, "to");
      return syncRoutes(project, flags);
    },
  );
}
register("route:check", "Validar rotas e sincronização", [], (project) => checkSync(project, true));
register("route:eject", "Transferir adaptadores para edição manual", [physical], async (project, flags) => {
  const route = getRoute(project, await input(flags, "route"));
  project.config.routes = project.config.routes.filter((item) => item !== route);
  return execute(project, flags, [routeCatalog(project)], { eject: route.path });
});
register("route:sync", "Regenerar adaptadores", [], (project, flags) => syncRoutes(project, flags));
