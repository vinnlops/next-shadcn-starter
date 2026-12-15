import { plan, type Project } from "./files.mts";
import { coreOutputs } from "./core.mts";
import { compositionOutputs } from "./composition.mts";
import { routeOutputs } from "./routes.mts";

export const managed = new Set(["core", "routes", "composition"]);
export async function allOutputs(project: Project) {
  return [
    ...coreOutputs(project.config),
    ...(await compositionOutputs(project)),
    ...(await routeOutputs(project)),
  ];
}
export async function checkSync(project: Project, routesOnly = false) {
  const outputs = routesOnly ? await routeOutputs(project) : await allOutputs(project);
  const changes = await plan(project, outputs, { reconcile: routesOnly ? new Set(["routes"]) : managed });
  if (changes.length)
    throw new Error(
      "Sincronização pendente. Revise com " +
        (routesOnly ? "route:sync --diff" : "core:diff") +
        ": " +
        changes.map((change) => change.path).join(", "),
    );
  return { valid: true, warnings: project.warnings };
}
