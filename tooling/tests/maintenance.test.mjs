import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openProject, hash, plan, apply, read } from "../files.mts";
import { generate } from "../generators.mts";
import { routeOutputs } from "../routes.mts";
import { clean, remove } from "../maintenance.mts";
import { authorize } from "../../src/core/auth/policy";
import { configSchema } from "../schema.mts";

import demo from "../demo.json";
vi.mock("../demo.json", () => ({ default: {} }));
let root;
const load = () => openProject(root);
const yes = { confirmRemove: true };
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "starter-removal-"));
  const fixture = async (path, content) => {
    const target = join(root, path);
    await mkdir(join(target, ".."), { recursive: true });
    await writeFile(target, content);
  };
  const screen = "src/features/home/screens/home.screen.tsx";
  const example = "src/features/examples/screens/examples.screen.tsx";
  const handler = "src/features/health/server/health.handler.ts";
  for (const path of [screen, example, "src/features/examples/components/Counter.tsx"]) {
    const source = "export default function Screen(){return null;}";
    demo[path] = hash(source);
    await fixture(path, source);
  }
  await fixture(handler, "export function GET(){}");
  await fixture(
    "tsconfig.json",
    JSON.stringify({ compilerOptions: { moduleResolution: "bundler", paths: { "@/*": ["./src/*"] } } }),
  );
  await fixture(
    "starter.config.json",
    JSON.stringify({
      version: 1,
      project: { name: "test" },
      generators: { clientScreens: false },
      routes: [
        { path: "/", screen },
        { path: "/exemplos", screen: example },
        { path: "/api/health", handler },
      ],
      env: [],
      query: { staleTime: 1, gcTime: 1, retry: 1, refetchOnWindowFocus: false },
    }),
  );
  await fixture(".starter/manifest.json", '{"version":1,"files":{}}');
  await mkdir(join(root, "src/app"));
  const project = await load();
  await apply(project, await plan(project, await routeOutputs(project)));
});
afterEach(async () => rm(root, { recursive: true, force: true }));
it("não consulta sessão em rotas públicas e bloqueia falhas", async () => {
  const broken = vi.fn(async () => {
    throw Error("offline");
  });
  expect(await authorize("public", broken)).toBe(200);
  expect(broken).not.toHaveBeenCalled();
  await expect(authorize("guest", broken)).rejects.toThrow("offline");
  await expect(authorize("authenticated", async () => ({}))).rejects.toThrow();
});
it("distingue visitantes, usuários e cargos", async () => {
  const guest = async () => null,
    user = async () => ({ id: "1", roles: ["editor"] });
  expect(await authorize("guest", guest)).toBe(200);
  expect(await authorize("guest", user)).toBe(403);
  expect(await authorize("authenticated", guest)).toBe(401);
  expect(await authorize("authenticated", user)).toBe(200);
  expect(await authorize({ roles: ["admin"] }, user)).toBe(403);
  expect(await authorize({ roles: ["admin", "editor"] }, user)).toBe(200);
});
it("gera verificações no servidor e rejeita regras inválidas", async () => {
  const p = await load();
  for (const r of p.config.routes) {
    r.access = { roles: ["admin"] };
    r.environment = "production";
  }
  const outputs = await routeOutputs(p);
  expect(outputs.find((o) => o.path === "src/app/page.tsx").content).toMatch(/Suspense.*requirePage/s);
  expect(outputs.find((o) => o.path.endsWith("route.ts")).content).toMatch(/protectedGet.*NODE_ENV.*404/s);
  p.config.routes[0].access = { roles: [] };
  expect(configSchema.safeParse(p.config).success).toBe(false);
});
it("reseta apenas os exemplos distribuídos e preserva a configuração local", async () => {
  const path = "src/features/home/screens/home.screen.tsx";
  await writeFile(join(root, ".env.local"), "KEEP=1");
  await expect(remove(await load(), {}, "reset")).rejects.toThrow("confirm-remove");
  await remove(await load(), { ...yes, mode: "minimal" }, "reset");
  expect(await read(root, path)).not.toContain("/exemplos");
  expect(await read(root, "src/app/exemplos/page.tsx")).toBeNull();
  await remove(await load(), { ...yes, mode: "minimal" }, "reset");
  expect(await read(root, path)).toContain("Início");
  expect(await read(root, ".env.local")).toBe("KEEP=1");
  expect((await load()).config.routes.map((r) => r.path)).toEqual(["/", "/api/health"]);
  expect((await remove(await load(), { mode: "minimal", dryRun: true }, "reset")).files).toEqual([]);
});
it("protege exemplos personalizados", async () => {
  await writeFile(join(root, "src/features/examples/components/Counter.tsx"), "custom");
  await expect(remove(await load(), yes, "reset")).rejects.toThrow("personalizado");
  expect(await read(root, "src/app/exemplos/page.tsx")).toBeTruthy();
});
it("remove recursos e features com segurança", async () => {
  const p = await load(),
    data = { feature: "shop", name: "cart" };
  const screen = await generate("screen", data),
    util = await generate("util", data);
  p.config.routes.push({ path: "/shop", screen: screen.path, files: {}, params: {} });
  await apply(p, await plan(p, [screen, util, ...(await routeOutputs(p, [screen]))]));
  await expect(remove(await load(), { ...yes, source: screen.path }, "resource")).rejects.toThrow("usado");
  await remove(await load(), { ...yes, source: util.path }, "resource");
  expect(await read(root, util.path)).toBeNull();
  const ref = join(root, "src/app/test.ts");
  await writeFile(ref, 'import Screen from "@/features/shop/screens/cart.screen";');
  await expect(remove(await load(), { ...yes, feature: "shop" }, "feature")).rejects.toThrow("externa");
  await rm(ref);
  await remove(await load(), { ...yes, feature: "shop" }, "feature");
  expect(await read(root, screen.path)).toBeNull();
  expect(await read(root, "src/app/shop/page.tsx")).toBeNull();
});
it("limpa apenas caches por padrão e exige autorização adicional para dependências", async () => {
  for (const path of [".next", "node_modules"]) await mkdir(join(root, path));
  await writeFile(join(root, "tsconfig.tsbuildinfo"), "cache");
  await writeFile(join(root, "package-lock.json"), "lock");
  await expect(clean(await load(), { ...yes, dependencies: true })).rejects.toThrow("confirm-dependencies");
  expect((await clean(await load(), { dryRun: true })).files).toHaveLength(2);
  await clean(await load(), yes);
  expect(await read(root, "tsconfig.tsbuildinfo")).toBeNull();
  expect(await read(root, "package-lock.json")).toBe("lock");
  await writeFile(join(root, "node_modules/test"), "ok");
});
