import type { Project } from "./files.mts";
import type { Provider, Output } from "./schema.mts";
import { read } from "./files.mts";

export async function compositionOutputs(project: Project) {
  const entries = new Map<string, Provider>();
  for (const provider of project.config.providers) {
    if (entries.has(provider.id)) throw new Error("Provider duplicado: " + provider.id);
    entries.set(provider.id, provider);
  }
  const done = new Set();
  const active = new Set();
  const order: Provider[] = [];
  function visit(provider: Provider) {
    if (active.has(provider.id)) throw new Error("Ciclo entre providers: " + provider.id);
    if (done.has(provider.id)) return;
    active.add(provider.id);
    for (const dependency of provider.dependsOn) {
      const required = entries.get(dependency);
      if (!required?.enabled) throw new Error("Provider requerido indisponível: " + dependency);
      visit(required);
    }
    active.delete(provider.id);
    done.add(provider.id);
    order.push(provider);
  }
  for (const provider of entries.values()) if (provider.enabled) visit(provider);
  const outputs: Output[] = [];
  for (const mode of ["server", "client"]) {
    const selected = order.filter(({ boundary }) => mode === boundary);
    const imports = [];
    let body = "{children}";
    for (const [index, provider] of selected.entries()) {
      const source = await read(project.root, provider.source);
      if (source === null) throw new Error("Provider ausente: " + provider.source);
      const { default: ts } = await import("typescript");
      const first = ts.createSourceFile(provider.source, source, ts.ScriptTarget.Latest).statements[0];
      const client =
        first &&
        ts.isExpressionStatement(first) &&
        ts.isStringLiteral(first.expression) &&
        first.expression.text === "use client";
      if ((mode === "client") !== client)
        throw new Error("Fronteira incompatível no provider: " + provider.id);
      if (mode === "server" && provider.dependsOn.some((id) => entries.get(id)?.boundary === "client"))
        throw new Error("Provider server exige contexto client.");
      imports.push(
        "import Provider" +
          index +
          " from " +
          JSON.stringify("@/" + provider.source.slice(4).replace(/\.tsx?$/, "")) +
          ";",
      );
    }
    for (let index = selected.length - 1; index >= 0; index--) {
      const props = selected[index].props;
      body = "<Provider" + index + " {..." + JSON.stringify(props) + "}>" + body + "</Provider" + index + ">";
    }
    const symbol = mode === "server" ? "RegisteredServerProviders" : "RegisteredClientProviders";
    outputs.push({
      path: "src/app/_composition/" + mode + "-providers.generated.tsx",
      content:
        (mode === "client" ? '"use client";\n' : "") +
        'import type { PropsWithChildren } from "react";\n' +
        imports.join("\n") +
        "\nexport function " +
        symbol +
        "({ children }: PropsWithChildren) { return <>" +
        body +
        "</>; }",
      ownership: "managed",
      generator: "composition",
    });
  }
  const styles = [];
  for (const source of project.config.styles) {
    if ((await read(project.root, source)) === null) throw new Error("Estilo ausente: " + source);
    styles.push("import " + JSON.stringify("@/" + source.slice(4)) + ";");
  }
  outputs.push({
    path: "src/app/_composition/styles.generated.ts",
    content: styles.join("\n") + "\nexport {};",
    ownership: "managed",
    generator: "composition",
  });
  return outputs;
}
