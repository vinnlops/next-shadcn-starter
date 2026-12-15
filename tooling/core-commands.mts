import nextEnv from "@next/env";
import { z } from "zod";
import { configSchema, slug } from "./schema.mts";
import { coreOutputs, envSchema } from "./core.mts";
import { compositionOutputs } from "./composition.mts";
import { allOutputs, managed } from "./sync.mts";
import { register, name, input, parseJson, execute } from "./command.mts";
const { loadEnvConfig } = nextEnv;
register("core:sync", "Regenerar arquivos gerenciados", [], async (project, flags) =>
  execute(project, flags, await allOutputs(project), { reconcile: managed }),
);
register("core:diff", "Exibir patch proposto sem escrever", [], async (project, flags) =>
  execute(project, { ...flags, diff: true }, await allOutputs(project), { reconcile: managed }),
);
register(
  "core:repair",
  "Exibir divergências e reparar com autorização explícita",
  [["--confirm-repair", "autorizar a substituição dos arquivos gerenciados divergentes"]],
  async (project, flags) =>
    execute(project, flags.confirmRepair ? flags : { ...flags, diff: true }, await allOutputs(project), {
      repair: true,
      reconcile: managed,
    }),
);
register("core:version", "Consultar versão do manifesto", [], (project) => ({
  version: project.config.version,
}));
register("project:info", "Identificar o projeto e o manifesto", [], (project) => ({
  ...project.config.project,
  version: project.config.version,
  files: Object.keys(project.manifest.files).length,
}));
function providerDetails({ id, source, boundary, enabled, dependsOn }: import("./schema.mts").Provider) {
  return { id, source, boundary, enabled, dependsOn };
}
register("project:export", "Exportar estrutura sem valores de ambiente ou props", [], ({ config }) => ({
  version: config.version,
  project: config.project,
  generators: config.generators,
  query: config.query,
  routes: config.routes,
  styles: config.styles,
  providers: config.providers.map(providerDetails),
  env: config.env.map(({ name, type, required }) => ({ name, type, required })),
}));
register(
  "query:configure",
  "Configurar defaults do TanStack Query",
  [["--value <json>", "objeto com defaults da query"]],
  (project, flags) => {
    const value = z.record(z.string(), z.unknown()).parse(parseJson(flags));
    project.config.query = configSchema.shape.query.parse({ ...project.config.query, ...value });
    return execute(project, flags, coreOutputs(project.config));
  },
);

register("core:env:list", "Listar contratos sem ler valores locais", [], (project) =>
  project.config.env.map(({ name, type, description, required, values }) => ({
    name,
    type,
    description,
    required,
    values,
  })),
);
register("core:env:sync", "Regenerar schemas e exemplo", [], (project, flags) =>
  execute(project, flags, coreOutputs(project.config)),
);
register("core:env:validate", "Validar o ambiente sem imprimir valores", [], (project) => {
  loadEnvConfig(project.root, true, { info() {}, error() {} });
  const errors = project.config.env
    .filter((entry) => !envSchema(entry).safeParse(process.env[entry.name]).success)
    .map(({ name }) => name);
  if (errors.length) throw new Error("Variáveis inválidas: " + errors.join(", "));
  return { valid: true };
});
for (const operation of ["add", "remove", "edit"]) {
  register(
    "core:env:" + operation,
    "Editar contratos de ambiente",
    [name, ["--value <json>", "definição da variável"]],
    (project, flags) => {
      const key = z
        .string()
        .regex(/^[A-Z][A-Z0-9_]*$/)
        .parse(flags.name);
      const index = project.config.env.findIndex((entry) => entry.name === key);
      if (operation === "remove") {
        if (index !== -1) project.config.env.splice(index, 1);
      } else {
        const value = z.record(z.string(), z.unknown()).parse(parseJson(flags));
        const old = project.config.env[index];
        if (operation === "edit" && !old) throw new Error("Variável não registrada.");
        const entry = configSchema.shape.env.element.safeParse({
          ...(operation === "edit" ? old : {}),
          ...value,
          name: key,
        });
        if (!entry.success) throw new Error("Contrato de variável inválido.");
        if (operation === "add" && old && JSON.stringify(old) !== JSON.stringify(entry.data))
          throw new Error("Use core:env:edit.");
        if (index < 0) project.config.env.push(entry.data);
        else project.config.env[index] = entry.data;
      }
      return execute(project, flags, coreOutputs(project.config));
    },
  );
}

register("core:provider:list", "Listar providers adicionais", [], (project) =>
  project.config.providers.map(providerDetails),
);
for (const op of ["add", "remove", "configure", "enable", "disable", "reorder"]) {
  register(
    "core:provider:" + op,
    "Gerenciar providers da composição",
    [name, ["--value <json>", "configuração ou ordem"]],
    async (project, flags) => {
      const providers = project.config.providers;
      if (op === "reorder") {
        const order = z.array(slug).parse(parseJson(flags));
        if (
          order.length !== providers.length ||
          new Set(order).size !== providers.length ||
          order.some((id) => !providers.some((provider) => provider.id === id))
        )
          throw new Error("Informe todos os providers uma vez.");
        project.config.providers = order.map((id) => providers.find((provider) => provider.id === id)!);
      } else {
        const id = slug.parse(flags.name);
        const index = providers.findIndex((provider) => provider.id === id);
        if (op === "add" || op === "configure") {
          if (op === "configure" && index === -1) throw new Error("Provider não registrado.");
          const value = z.record(z.string(), z.unknown()).parse(parseJson(flags));
          const entry = configSchema.shape.providers.parse([
            { ...(op === "configure" ? providers[index] : {}), ...value, id },
          ])[0];
          if (index === -1) providers.push(entry);
          else if (op === "configure") providers[index] = entry;
          else if (JSON.stringify(providers[index]) !== JSON.stringify(entry))
            throw new Error("Use core:provider:configure.");
        } else if (index !== -1) {
          if (op === "remove") providers.splice(index, 1);
          else providers[index].enabled = op === "enable";
        }
      }
      return execute(project, flags, await compositionOutputs(project));
    },
  );
}
register("style:list", "Listar estilos registrados", [], (project) => project.config.styles);
for (const operation of ["register", "unregister", "reorder"]) {
  register(
    "style:" + operation,
    "Gerenciar estilos globais",
    [
      ["--source <file>", "arquivo CSS"],
      ["--value <json>", "ordem dos arquivos"],
    ],
    async (project, flags) => {
      const previous = project.config.styles;
      if (operation === "reorder") {
        const order = configSchema.shape.styles.parse(parseJson(flags));
        if (
          order.length !== previous.length ||
          new Set(order).size !== previous.length ||
          order.some((item) => !previous.includes(item))
        )
          throw new Error("Informe todos os estilos uma vez.");
        project.config.styles = order;
      } else {
        const source = configSchema.shape.styles.parse([await input(flags, "source")])[0];
        project.config.styles =
          operation === "register"
            ? [...new Set([...previous, source])]
            : previous.filter((item) => item !== source);
      }
      return execute(project, flags, await compositionOutputs(project));
    },
  );
}
