import ts from "typescript";
import { relative } from "node:path";

const allowed: Record<string, string[]> = {
  app: ["app", "core", "features", "shared"],
  core: ["core", "shared"],
  features: ["core", "features", "shared"],
  shared: ["shared"],
};
export function architecture(root: string) {
  const config = ts.readConfigFile(root + "/tsconfig.json", ts.sys.readFile);
  if (config.error) throw new Error("Não foi possível ler tsconfig.json");
  const { options } = ts.parseJsonConfigFileContent(
    { ...config.config, include: ["src/**/*"] },
    ts.sys,
    root,
  );
  const sources = ts.sys.readDirectory(root + "/src", [
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".mts",
    ".cjs",
    ".cts",
  ]);
  if (!sources.length) throw new Error("Nenhum módulo em src/.");
  const layer = (path: string) => (path.startsWith("src/") ? path.split("/")[1] : path.split("/")[0]);

  const cache = ts.createModuleResolutionCache(
    root,
    (file) => (ts.sys.useCaseSensitiveFileNames ? file : file.toLowerCase()),
    options,
  );
  const graph = new Map<string, string[]>();
  const imports = [];
  for (const file of sources) {
    const origin = relative(root, file).replaceAll("\\", "/");
    const source = ts.sys.readFile(file);
    if (source === undefined) throw new Error("Arquivo inacessível: " + origin);
    const sourceLayer = layer(origin);
    const targets = [];
    for (const reference of ts.preProcessFile(source, true, true).importedFiles) {
      const resolved = ts.resolveModuleName(reference.fileName, file, options, ts.sys, cache).resolvedModule;
      if (!resolved || resolved.isExternalLibraryImport) continue;
      const target = relative(root, resolved.resolvedFileName).replaceAll("\\", "/");
      if (target.startsWith("node_modules/")) continue;
      const targetLayer = layer(target);
      if (!allowed[sourceLayer]?.includes(targetLayer)) imports.push(origin + " → " + target);
      if (
        sourceLayer === "features" &&
        targetLayer === "features" &&
        origin.split("/")[2] !== target.split("/")[2] &&
        !/^src\/features\/[^/]+\/index\.[jt]sx?$/.test(target)
      )
        imports.push(origin + " → " + target + " (use a interface pública)");
      targets.push(target);
    }
    graph.set(origin, [...new Set(targets)].sort());
  }
  const cycles: string[] = [];
  const done = new Set();
  const active = new Set();
  function visit(node: string, path: string[]) {
    if (active.has(node)) {
      cycles.push([...path.slice(path.indexOf(node)), node].join(" → "));
      return;
    }
    if (done.has(node)) return;
    active.add(node);
    for (const next of graph.get(node) ?? []) visit(next, [...path, node]);
    active.delete(node);
    done.add(node);
  }
  for (const node of graph.keys()) visit(node, []);
  return { imports, cycles, graph: Object.fromEntries(graph) };
}
