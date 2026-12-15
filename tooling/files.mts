import { isDeepStrictEqual } from "node:util";
import type { Output } from "./schema.mts";
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, rename, rmdir, unlink, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { createTwoFilesPatch } from "diff";
import { format } from "prettier";
import { configSchema, manifestSchema } from "./schema.mts";

export const configPath = "starter.config.json";
export const manifestPath = ".starter/manifest.json";
export const header = "/** @generated Managed by Starter Toolkit. Do not edit manually. */\n";
export const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
export const hash = (content: string) =>
  createHash("sha256").update(content.replaceAll("\r\n", "\n")).digest("hex");
const missing = (error: NodeJS.ErrnoException) => error.code === "ENOENT";

export async function safePath(root: string, name: string) {
  const segments = name.split("/");
  if (
    segments.some(
      (part) =>
        !part ||
        part === "." ||
        part === ".." ||
        /[<>:"\\|?*\u0000-\u001f]|[. ]$/.test(part) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part),
    )
  ) {
    throw new Error("Caminho inválido: " + name);
  }
  let path = root;
  for (const segment of segments) {
    path = resolve(path, segment);
    const stat = await lstat(path).catch((error) => {
      if (!missing(error)) throw error;
    });
    if (stat?.isSymbolicLink()) throw new Error("Link simbólico ou junction: " + name);
  }
  return path;
}
export async function read(root: string, name: string) {
  return readFile(await safePath(root, name), "utf8").catch((error) => {
    if (missing(error)) return null;
    throw error;
  });
}
export async function openProject(root: string) {
  const config = await read(root, configPath);
  const manifest = await read(root, manifestPath);
  if (!config || !manifest) throw new Error("Configuração ou manifesto ausente. Execute na raiz do starter.");
  return {
    warnings: [] as string[],
    root,
    config: configSchema.parse(JSON.parse(config)),
    manifest: manifestSchema.parse(JSON.parse(manifest)),
    snapshots: { [configPath]: config, [manifestPath]: manifest },
  };
}

export type Project = Awaited<ReturnType<typeof openProject>>;
export type Change = {
  path: string;
  previous: string | null;
  content: string | null;
};
export type Settings = {
  translations?: Change[];
  retireLanguage?: Set<string>;
  retireSession?: Set<string>;
  edits?: Change[];
  reconcile?: Set<string>;
  repair?: boolean;
  eject?: string;
};

function isAdapter(path: string) {
  return /^src\/app\/(?:[^/]+\/)*(?:route\.ts|(?:page|layout|template|loading|error|not-found)\.tsx)$/.test(
    path,
  );
}
export async function plan(
  project: Project,
  outputs: Output[],
  {
    reconcile,
    repair = false,
    eject,
    edits = [],
    translations = [],
    retireLanguage,
    retireSession,
  }: Settings = {},
) {
  const { root, config, manifest, snapshots } = project;
  const files = { ...manifest.files };
  const changes: Change[] = [];
  const names = new Set<string>();
  for (const change of translations) {
    const { path, previous, content } = change;
    if (
      !/^src\/core\/i18n\/messages\/[A-Za-z0-9-]+\/[A-Za-z0-9_]+\.json$/.test(path) ||
      (files[path] && files[path].generator !== "i18n")
    )
      throw Error("Arquivo inválido: " + path);
    if (previous === null && (await read(root, path)) !== null) throw Error("Arquivo já existe: " + path);
    if (content === null) delete files[path];
    else
      files[path] = {
        hash: hash(content),
        generator: "i18n",
        ownership: "scaffolded",
        resources: ["i18n"],
        templateVersion: 1,
      };
    changes.push(change);
  }
  for (const path of retireLanguage ?? retireSession ?? []) {
    const entry = files[path];
    if (entry?.generator !== (retireLanguage ? "i18n" : "session") || entry.ownership === "manual")
      throw Error("Arquivo sem vínculo com o módulo: " + path);
    const previous = await read(root, path);
    if (previous === null || hash(previous) !== entry.hash)
      throw Error("Arquivo ausente ou personalizado: " + path);
    changes.push({ path, previous, content: null });
    delete files[path];
  }
  for (const change of edits) {
    const { path, content } = change;
    if (
      !/^src\/features\/[a-z][a-z0-9-]*\/.+\.[jt]sx?$/.test(path) ||
      (files[path] && files[path].ownership !== "scaffolded")
    )
      throw Error("Recurso inválido: " + path);
    names.add(path.toLowerCase());
    if (content === null) delete files[path];
    else if (files[path]) files[path] = { ...files[path], hash: hash(content) };
    changes.push(change);
  }
  if (eject !== undefined) {
    const adapters = Object.entries(files).filter(
      ([, entry]) =>
        entry.ownership === "managed" && entry.generator === "routes" && entry.resources.includes(eject),
    );
    if (!adapters.length) throw new Error("Nenhum adaptador gerenciado para " + eject);
    for (const [path, entry] of adapters) {
      const previous = await read(root, path);
      const prefix = previous?.startsWith(header) ? header : header.replace("\n", "\r\n");
      if (
        !previous ||
        !previous.startsWith(prefix) ||
        hash(previous) !== entry.hash ||
        !isAdapter(path) ||
        entry.resources.length !== 1
      )
        throw new Error("Adaptador ausente ou divergente: " + path);
      changes.push({ path, previous, content: previous.slice(prefix.length) });
      delete files[path];
    }
  }
  for (const output of outputs) {
    const { path, ownership, generator, resources = [] } = output;
    if (names.has(path.toLowerCase())) throw new Error("Destino duplicado: " + path);
    names.add(path.toLowerCase());
    const previous = await read(root, path);
    const entry = files[path];
    if (["i18n", "session"].includes(generator) && previous !== null && entry?.generator !== generator)
      throw Error("Arquivo reservado ao desenvolvedor: " + path);
    if (ownership === "scaffolded" && previous !== null && entry?.ownership === "scaffolded") continue;
    if (previous !== null && (!entry || entry.ownership !== ownership || ownership !== "managed")) {
      throw new Error("Arquivo reservado ao desenvolvedor: " + path);
    }
    if (entry && entry.ownership !== ownership) throw new Error("Propriedade incompatível: " + path);
    if (previous !== null && entry.hash !== hash(previous) && !repair)
      throw new Error("Arquivo gerenciado modificado: " + path);
    const content =
      path === ".env.example"
        ? "# @generated Managed by Starter Toolkit\n" + output.content
        : await format((ownership === "managed" ? header : "") + output.content, { filepath: path });
    files[path] = {
      ownership,
      generator,
      templateVersion: 1,
      hash: hash(content),
      resources,
    };
    if (previous === null || hash(previous) !== hash(content)) changes.push({ path, previous, content });
  }
  for (const [path, entry] of Object.entries(files)) {
    if (entry.ownership !== "managed" || !reconcile?.has(entry.generator) || names.has(path.toLowerCase()))
      continue;
    const previous = await read(root, path);
    if (
      entry.generator !== "routes" ||
      !isAdapter(path) ||
      (previous !== null && !previous.replaceAll("\r\n", "\n").startsWith(header))
    )
      throw new Error("Remoção automática não autorizada: " + path);
    if (previous !== null && hash(previous) !== entry.hash)
      throw new Error("Arquivo gerenciado modificado: " + path);
    if (previous !== null) changes.push({ path, previous, content: null });
    delete files[path];
  }
  for (const [path, content] of [
    [configPath, json(configSchema.parse(config))],
    [
      manifestPath,
      json({
        version: 1,
        files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
      }),
    ],
  ] as const) {
    const previous = snapshots[path];
    const original = path === configPath ? configSchema.parse(JSON.parse(previous)) : JSON.parse(previous);
    if (!isDeepStrictEqual(original, JSON.parse(content))) changes.push({ path, previous, content });
  }
  return changes;
}

async function save(path: string, content: string | null) {
  if (content === null) return unlink(path);
  const temp = path + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temp, content, { flag: "wx" });
    await rename(temp, path);
  } finally {
    await unlink(temp).catch((error) => {
      if (!missing(error)) throw error;
    });
  }
}
export async function apply(project: Project, changes: Change[]) {
  if (!changes.length) return;
  const lock = await safePath(project.root, ".starter/lock");
  await writeFile(lock, String(process.pid), { flag: "wx" }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "EEXIST")
      throw new Error("Operação em andamento. Verifique .starter/lock antes de tentar novamente.");
    throw error;
  });
  const completed = [];
  const created: string[] = [];
  try {
    for (const [path, original] of Object.entries(project.snapshots)) {
      if ((await read(project.root, path)) !== original)
        throw new Error("Configuração alterada durante o planejamento.");
    }
    for (const change of changes) {
      if ((await read(project.root, change.path)) !== change.previous)
        throw new Error("Arquivo alterado durante o planejamento: " + change.path);
    }
    for (const change of changes) {
      const path = await safePath(project.root, change.path);
      const parent = relative(project.root, dirname(path)).split(sep).filter(Boolean);
      for (let index = 1; index <= parent.length; index++) {
        const dir = resolve(project.root, ...parent.slice(0, index));
        try {
          await mkdir(dir);
          created.push(dir);
        } catch (error) {
          if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
        }
      }
      if ((await read(project.root, change.path)) !== change.previous)
        throw new Error("Arquivo alterado durante a execução: " + change.path);
      await save(path, change.content);
      completed.push(change);
    }
  } catch (error) {
    const failures = [];
    for (const file of completed.reverse()) {
      try {
        if ((await read(project.root, file.path)) !== file.content)
          throw new Error("Mudança externa durante a recuperação: " + file.path);
        await save(await safePath(project.root, file.path), file.previous);
      } catch (failure) {
        failures.push(failure);
      }
    }
    for (const dir of created.reverse()) await rmdir(dir).catch(() => {});
    if (failures.length)
      throw new AggregateError([error, ...failures], "Falha na operação e na recuperação.");
    throw error;
  } finally {
    await unlink(lock);
  }
}

export function patches(changes: Change[]) {
  return changes.map(({ path, previous, content }) =>
    path === configPath ||
    path === ".env.example" ||
    path.includes("-env.generated.") ||
    path.includes("-providers.generated.")
      ? path + " (conteúdo omitido para proteger configurações)"
      : createTwoFilesPatch(path, path, previous ?? "", content ?? "", undefined, undefined),
  );
}

export async function integrity(project: Project) {
  const failures = [];
  for (const [path, entry] of Object.entries(project.manifest.files)) {
    if (entry.ownership !== "managed") continue;
    const content = await read(project.root, path);
    if (content === null || hash(content) !== entry.hash) failures.push(path);
  }
  return failures;
}
