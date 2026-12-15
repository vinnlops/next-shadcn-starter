import { it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openProject, read } from "../files.mts";
import { changeModule } from "../modules.mts";
import { authorize } from "../../src/core/auth/policy";

let root;
const command = async (op, flags = {}) => changeModule(await openProject(root), flags, op);
const hook = "src/core/session/use-session.ts";
const adapter = "src/core/session/adapter.ts";
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "starter-session-test-"));
  await mkdir(join(root, ".starter"));
  await mkdir(join(root, "src/app"), { recursive: true });
  const { config } = await openProject(process.cwd());
  delete config.modules;
  config.routes = [];
  await writeFile(join(root, "starter.config.json"), JSON.stringify(config));
  await writeFile(join(root, ".starter/manifest.json"), JSON.stringify({ version: 1, files: {} }));
  await writeFile(
    join(root, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { moduleResolution: "bundler", paths: { "@/*": ["./src/*"] } } }),
  );
});
afterEach(async () => rm(root, { recursive: true, force: true }));
it("instala sob demanda, alterna cliente e remove com confirmação", async () => {
  await command("add", { dryRun: true });
  expect(await read(root, adapter)).toBeNull();
  await command("add");
  expect(await read(root, hook)).toBeNull();
  await expect(command("add")).rejects.toThrow("já instalado");
  await command("configure", {
    adapter: "http",
    endpoint: "/me",
    browser: "true",
    staleTime: "0",
    focus: "false",
  });
  expect(await read(root, hook)).toContain("useSession");
  expect(await read(root, "src/app/api/session/route.ts")).toContain("no-store");
  expect((await openProject(root)).config.modules.session).toMatchObject({
    endpoint: "/me",
    client: true,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  await expect(command("configure", { browser: "false" })).rejects.toThrow("confirm-remove");
  await command("configure", { browser: "false", confirmRemove: true });
  expect(await read(root, hook)).toBeNull();
  await expect(command("remove")).rejects.toThrow("confirm-remove");
  await command("remove", { confirmRemove: true });
  expect(await read(root, adapter)).toBeNull();
  expect((await openProject(root)).config.modules).toBeUndefined();
});
it("preserva personalizações e bloqueia a remoção de arquivos modificados", async () => {
  await command("add");
  await writeFile(join(root, adapter), "// custom");
  await command("configure", { cookie: "account" });
  expect(await read(root, adapter)).toBe("// custom");
  await expect(command("remove", { confirmRemove: true })).rejects.toThrow("personalizado");
  expect(await read(root, adapter)).toBe("// custom");
});
it("bloqueia consumidores externos e rotas protegidas", async () => {
  await command("add", { browser: "true" });
  await writeFile(join(root, "src/app/test.ts"), 'import {useSession} from "@/core/session/use-session";');
  await expect(command("configure", { browser: "false", confirmRemove: true })).rejects.toThrow("externa");
  const p = await openProject(root);
  p.config.routes.push({ path: "/admin", access: { roles: ["admin"] } });
  await expect(changeModule(p, { confirmRemove: true }, "remove")).rejects.toThrow("/admin");
  await expect(changeModule(p, { roles: "false" }, "configure")).rejects.toThrow("/admin");
});
it("rejeita opções inválidas e colisões de rotas", async () => {
  for (const flags of [
    { browser: "yes" },
    { adapter: "http", endpoint: "//example.com" },
    { adapter: "http", endpoint: "/api/session" },
    { staleTime: "-1" },
    { cookie: "bad name" },
  ])
    await expect(command("add", flags)).rejects.toThrow();
  await mkdir(join(root, "src/app/(account)/api/session"), { recursive: true });
  await writeFile(join(root, "src/app/(account)/api/session/route.ts"), "// manual");
  await expect(command("add", { browser: "true" })).rejects.toThrow("ocupada");
});
it("aceita tipagem livre e interpretação própria de cargos", async () => {
  const session = async () => ({ codigo: 123, perfil: "editor" });
  expect(await authorize({ roles: ["editor"] }, session, (s) => [s.perfil])).toBe(200);
});
