import { checkSync } from "./sync.mts";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { slug } from "./schema.mts";
import { integrity, safePath } from "./files.mts";
import { register, feature, name, input } from "./command.mts";
register("feature:list", "Listar features existentes", [], async (project) =>
  (await readdir(await safePath(project.root, "src/features"), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort(),
);
register("feature:info", "Exibir inventário de uma feature", [feature], async (project, flags) => {
  const id = slug.parse(await input(flags, "feature"));
  const directory = "src/features/" + id;
  const files = await readdir(await safePath(project.root, directory), {
    recursive: true,
    withFileTypes: true,
  });
  return {
    feature: id,
    resources: files
      .filter((item) => item.isDirectory())
      .map(({ name }) => name)
      .sort(),
    routes: project.config.routes
      .filter(({ screen, handler }) => (screen ?? handler)?.startsWith(directory + "/"))
      .map(({ path }) => path),
  };
});
register("screen:info", "Exibir uma Screen e suas rotas", [feature, name], async (project, flags) => {
  const id = slug.parse(await input(flags, "feature"));
  const screen = slug.parse(await input(flags, "name"));
  const path = "src/features/" + id + "/screens/" + screen + ".screen.tsx";
  const { read } = await import("./files.mts");
  if ((await read(project.root, path)) === null) throw new Error("Screen ausente: " + path);
  return {
    path,
    ownership: project.manifest.files[path]?.ownership ?? "manual",
    routes: project.config.routes.filter((route) => route.screen === path).map(({ path }) => path),
  };
});
register("screen:list", "Listar Screens de uma feature", [feature], async (project, flags) => {
  const id = slug.parse(await input(flags, "feature"));
  return (
    await readdir(await safePath(project.root, "src/features/" + id + "/screens"), {
      withFileTypes: true,
    }).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    })
  )
    .filter((entry) => entry.isFile() && entry.name.endsWith(".screen.tsx"))
    .map(({ name }) => name)
    .sort();
});
for (const command of ["arch:generated", "core:check"]) {
  register(command, "Verificar integridade e sincronização", [], (project) => checkSync(project));
}
for (const mode of ["check", "imports", "cycles", "graph"] as const) {
  register("arch:" + mode, "Validar grafo de dependências", [], async (project) => {
    const { architecture } = await import("./architecture.mts");
    const result = architecture(project.root);
    if (mode === "graph") return result.graph;
    if (mode === "check") await checkSync(project);
    const issues = mode === "check" ? [...result.imports, ...result.cycles] : result[mode];
    if (issues.length) throw new Error(issues.join("\n"));
    return { valid: true, warnings: project.warnings };
  });
}

register("arch:structure", "Conferir as camadas do starter", [], async (project) => {
  const { stat } = await import("node:fs/promises");
  const layers = ["app", "core", "features", "shared"];
  for (const layer of layers) {
    const path = await safePath(project.root, "src/" + layer);
    if (!(await stat(path)).isDirectory()) throw new Error("Camada inválida: " + layer);
  }
  return { valid: true, layers };
});
register("project:doctor", "Diagnosticar a instalação local", [], async (project) => {
  const { read } = await import("./files.mts");
  const pkg = JSON.parse((await read(project.root, "package.json")) ?? "{}");
  const missing = [];
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    const { existsSync } = await import("node:fs");
    if (!existsSync(resolve(project.root, "node_modules", name, "package.json"))) missing.push(name);
  }
  if (project.config.modules?.session) {
    const { sessionOutputs } = await import("./session.mts");
    for (const { path } of sessionOutputs(project.config.modules.session)) {
      if (!project.manifest.files[path] || (await read(project.root, path)) === null) missing.push(path);
    }
  }
  const divergent = await integrity(project);
  if (missing.length || divergent.length) process.exitCode = 1;
  const restricted = project.config.routes.filter((r) => r.access && r.access !== "public");
  if (restricted.length) {
    project.warnings.push(
      "Rotas com sessão: " +
        restricted.map((r) => r.path).join(", ") +
        ". Confira getSession e os destinos em src/core/auth/session.ts. O diagnóstico não consulta o backend.",
    );
    for (const file of ["session", "access", "policy"]) {
      const path = "src/core/auth/" + file + ".ts";
      if ((await read(project.root, path)) === null) {
        missing.push(path);
        process.exitCode = 1;
      }
    }
  }
  return {
    node: process.version,
    configVersion: project.config.version,
    missing,
    divergent,
    warnings: project.warnings,
  };
});
