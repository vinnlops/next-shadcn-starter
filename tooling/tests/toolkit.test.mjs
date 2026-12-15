import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkSync } from "../sync.mts";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apply, configPath, integrity, json, manifestPath, openProject, plan, safePath } from "../files.mts";
import { generate } from "../generators.mts";
import { routeOutputs, routePath } from "../routes.mts";
import { envSchema } from "../core.mts";
import { compositionOutputs } from "../composition.mts";
import { architecture } from "../architecture.mts";

let root;
async function fixture(path, content) {
  const parts = path.split("/");
  await mkdir(join(root, ...parts.slice(0, -1)), { recursive: true });
  await writeFile(join(root, path), content);
}
const asset = (ownership = "managed") => ({
  path: "src/features/demo/screens/demo.screen.tsx",
  content: "export default function Demo() { return <h1>Demo</h1> }",
  ownership,
  generator: "test",
});
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "starter-toolkit-"));
  await fixture(
    configPath,
    json({
      version: 1,
      project: { name: "fixture" },
      generators: { clientScreens: false },
      routes: [],
      env: [],
      query: { staleTime: 10, gcTime: 100, retry: 1, refetchOnWindowFocus: false },
    }),
  );
  await fixture(manifestPath, json({ version: 1, files: {} }));
  await fixture("src/app/layout.tsx", "export default function Layout() {}");
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe("arquivos", () => {
  it("planeja sem escrever e aplica de modo idempotente", async () => {
    const project = await openProject(root);
    const changes = await plan(project, [asset()]);
    await expect(readFile(join(root, asset().path))).rejects.toMatchObject({ code: "ENOENT" });
    await apply(project, changes);
    expect(await plan(await openProject(root), [asset()])).toEqual([]);
  });
  it("protege arquivos manuais e mantém alterações scaffolded", async () => {
    await fixture(asset().path, "manual");
    await expect(plan(await openProject(root), [asset()])).rejects.toThrow("reservado");
    const file = { ...asset("scaffolded"), path: "src/features/demo/screens/free.screen.tsx" };
    const project = await openProject(root);
    await apply(project, await plan(project, [file]));
    await fixture(file.path, "editado");
    expect(await plan(await openProject(root), [file])).toEqual([]);
    expect(await readFile(join(root, file.path), "utf8")).toBe("editado");
  });
  it("detecta divergência e alterações entre planejamento e execução", async () => {
    const project = await openProject(root);
    const file = asset();
    const changes = await plan(project, [file]);
    await fixture(file.path, "manual");
    await expect(apply(project, changes)).rejects.toThrow("durante");
    await expect(readFile(join(root, manifestPath), "utf8")).resolves.toContain('"files": {}');
    await rm(join(root, file.path));
    await apply(project, await plan(project, [file]));
    await fixture(file.path, "editado");
    expect(await integrity(await openProject(root))).toEqual([file.path]);
  });
  it("rejeita travessia de diretório e junctions", async () => {
    await expect(safePath(root, "../outside")).rejects.toThrow();
    await expect(safePath(root, "src\\outside")).rejects.toThrow();
    await expect(safePath(root, "src/con.txt")).rejects.toThrow();
    await symlink(tmpdir(), join(root, "link"), "junction");
    await expect(safePath(root, "link/outside")).rejects.toThrow("junction");
  });
});

describe("roteamento", () => {
  it("compõe grupos e parâmetros nativos", () => {
    expect(routePath("/(dashboard)/[organization]/docs/[[...slug]]")).toMatchObject({
      url: "/[]/docs/[[...]]",
      params: { organization: { type: "string" }, slug: { type: "string[]", optional: true } },
    });
    expect(() => routePath("/docs/[...slug]/edit")).toThrow();
    expect(() => routePath("/[id]/[id]")).toThrow();
  });
  it("gera uma Screen editável e um adaptador com params assíncronos", async () => {
    const project = await openProject(root);
    const route = {
      path: "/products/[id]",
      screen: "src/features/products/screens/details.screen.tsx",
      params: { id: "productId" },
      files: {},
    };
    project.config.routes.push(route);
    const screen = await generate("screen", { feature: "products", name: "details", route });
    const outputs = await routeOutputs(project, [screen]);
    expect(outputs[0].content).toContain('productId={values["id"]}');
    expect(outputs[0].content).toContain("Suspense");
    await apply(project, await plan(project, [screen, ...outputs]));
    expect(await integrity(await openProject(root))).toEqual([]);
    await fixture("src/app/(legacy)/products/[name]/page.tsx", "manual");
    await expect(routeOutputs(await openProject(root))).rejects.toThrow("Colisão");
  });
  it("protege definições sensíveis", () => {
    expect(() => envSchema({ name: "API_TOKEN", type: "string", default: "secret" })).toThrow("sensível");
    expect(envSchema({ name: "ENABLED", type: "boolean", default: false }).parse(undefined)).toBe(false);
  });
});

it("ordena providers e rejeita ciclos", async () => {
  const project = await openProject(root);
  const file = "src/features/demo/providers/wrapper.tsx";
  await fixture(file, '"use client"; export default function Wrapper() { return null; }');
  const outer = {
    id: "outer",
    source: file,
    boundary: "client",
    enabled: true,
    dependsOn: [],
    props: { id: "outer" },
  };
  const inner = { ...outer, id: "inner", dependsOn: ["outer"], props: { id: "inner" } };
  project.config.providers = [inner, outer];
  const output = (await compositionOutputs(project)).find(({ path }) => path.includes("client-providers"));
  expect(output.content.indexOf('"id":"outer"')).toBeLessThan(output.content.indexOf('"id":"inner"'));
  outer.dependsOn = ["inner"];
  await expect(compositionOutputs(project)).rejects.toThrow("Ciclo");
});

it("detecta aliases, imports relativos e ciclos", async () => {
  await fixture("tsconfig.json", json({ compilerOptions: { paths: { "@/*": ["./src/*"] } } }));
  await fixture("src/core/a.ts", 'export { item } from "@/shared/b";');
  await fixture("src/shared/b.ts", 'import "../core/a"; export const item = 1;');
  const result = architecture(root);
  expect(result.imports).toEqual(["src/shared/b.ts → src/core/a.ts"]);
  expect(result.cycles).toHaveLength(1);
});

const cli = fileURLToPath(new URL("../cli.mts", import.meta.url));
function run(args, status = 0) {
  const result = spawnSync(process.execPath, [cli, ...args, "--json", "--non-interactive"], {
    cwd: root,
    encoding: "utf8",
    timeout: 30000,
  });
  expect(result.status, result.stderr || String(result.error)).toBe(status);
  return JSON.parse(status ? result.stderr : result.stdout);
}
const screen = "src/features/demo/screens/details.screen.tsx";
const page = "src/app/demo/[id]/page.tsx";
const demo = (path) => ({ path, screen, params: {}, files: {} });
describe("validação de segmentos", () => {
  it.each([
    ["/docs", "/docs/[[...slug]]"],
    ["/docs/[...path]", "/docs/[[...path]]"],
    ["/(a)/products/[id]", "/(b)/products/[slug]/edit"],
    ["/(a)/products", "/(b)/products"],
    ["/", "/[[...slug]]"],
  ])("recusa %s em conflito com %s", async (a, b) => {
    const p = await openProject(root);
    p.config.routes = [demo(a), demo(b)];
    await expect(routeOutputs(p, [{ path: screen }])).rejects.toThrow("Colisão");
  });
  it("mantém as rotas livres e avisa sobre slots", async () => {
    const p = await openProject(root);
    p.config.routes = [demo("/demo/[id]")];
    for (const name of ["my_page", "robots.txt", "@modal", "(.)item"])
      await fixture("src/app/" + name + "/page.tsx", "manual");
    expect((await routeOutputs(p, [{ path: screen }])).filter(o=>o.generator==="routes")).toHaveLength(1);
    expect(p.warnings).toHaveLength(2);
    await fixture("src/app/demo/[id]/route.js", "manual");
    await expect(routeOutputs(p, [{ path: screen }])).rejects.toThrow("Colisão");
  });
  it("identifica ausência de adaptador mesmo sem entrada no manifesto", async () => {
    const p = await openProject(root);
    await fixture(screen, "export default function Screen() {}");
    p.config.routes = [demo("/demo/[id]")];
    await fixture(configPath, json(p.config));
    const updated = await openProject(root);
    expect(await integrity(updated)).toEqual([]);
    await expect(checkSync(updated, true)).rejects.toThrow("Sincronização pendente");
  });
});
it("reverte alterações anteriores e libera o lock após uma falha de escrita", async () => {
  const p = await openProject(root);
  const update = {
    path: "src/app/layout.tsx",
    previous: "export default function Layout() {}",
    content: "atualizado",
  };
  // Duas alterações com a mesma pré-condição forçam falha após a primeira escrita.
  await expect(apply(p, [update, update])).rejects.toThrow("durante a execução");
  expect(await readFile(join(root, update.path), "utf8")).toBe(update.previous);
  await apply(p, [update]);
});
it("detecta configuração de Query desatualizada e mantém valores privados fora do export", async () => {
  const config = JSON.parse(await readFile(new URL("../../starter.config.json", import.meta.url), "utf8"));
  config.routes = [];
  config.providers = [];
  config.styles = [];
  await fixture(configPath, json(config));
  run(["core:sync"]);
  await checkSync(await openProject(root));
  config.query.staleTime++;
  await fixture(configPath, json(config));
  await expect(checkSync(await openProject(root))).rejects.toThrow("query-settings");
  const result = run(
    [
      "core:env:add",
      "--name",
      "DATABASE_URL",
      "--value",
      JSON.stringify({ type: "url", default: "https://private.example" }),
    ],
    1,
  );
  expect(result.error).not.toContain("private.example");
  expect(run(["project:export"]).env.every((entry) => !("default" in entry))).toBe(true);
});
it("executa a CLI, preserva a Screen e transfere todos os adaptadores para edição livre", async () => {
  const args = [
    "gen:page",
    "--feature",
    "demo",
    "--screen",
    "details",
    "--route",
    "/demo/[id]",
    "--params",
    '{"id":"productId"}',
    "--not-found",
    "custom",
  ];
  const simulated = run([...args, "--diff"]);
  expect(simulated.dryRun).toBe(true);
  await expect(readFile(join(root, page))).rejects.toMatchObject({ code: "ENOENT" });
  expect(run(args).files).toEqual(simulated.files);
  const previous = await readFile(join(root, page), "utf8");
  expect(previous).toContain("productId=");
  await fixture(screen, "// código personalizado");
  expect(run(args).files).toEqual([]);
  expect(run(["route:remove", "--route", "/demo/[id]", "--yes"], 1).error).toContain("confirm-remove");
  run(["route:eject", "--route", "/demo/[id]"]);
  const project = await openProject(root);
  expect(project.config.routes).toEqual([]);
  for (const path of [page, "src/app/demo/[id]/not-found.tsx"]) {
    expect(project.manifest.files[path]).toBeUndefined();
    expect(await readFile(join(root, path), "utf8")).not.toContain("@generated");
  }
  await fixture(page, "// manual");
  expect(run(["route:sync"]).files).toEqual([]);
  expect(await readFile(join(root, page), "utf8")).toBe("// manual");
  expect(await readFile(join(root, screen), "utf8")).toBe("// código personalizado");
});

it("usa os componentes compartilhados nas interfaces geradas", async () => {
  const data = { feature: "demo", name: "details" };
  const screen = await generate("screen", data);
  expect(screen.content).toContain("<PageLayout>");
  expect(screen.content).toContain("<PageHeader");
  expect(screen.content).not.toContain("use client");
  const client = await generate("screen", { ...data, client: true });
  expect(client.content.startsWith('"use client"')).toBe(true);
  const loading = await generate("loading", data);
  expect(loading.content).toContain("<Typography");
  expect(loading.content).toContain("<Spinner");
  const error = await generate("error", data);
  expect(error.content).toContain("<Alert ");
  expect(error.content).toContain("<Button ");
  const missing = await generate("not-found", data);
  expect(missing.content).toContain("<PageHeader");
  const component = await generate("component", data);
  expect(component.content).toContain("<Section ");
  await plan(await openProject(root), [client, loading, error, missing, component]);
});
