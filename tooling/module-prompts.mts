import { input, select, confirm } from "@inquirer/prompts";
import type { Flags } from "./command.mts";
import { sessionSettings, type SessionSettings } from "./schema.mts";
import { editableFiles } from "./session.mts";
import { Cancelled } from "./prompts.mts";

export async function configurePrompt(current: SessionSettings | undefined, f: Flags, add: boolean) {
  if (add === !!current) return;
  const s = current ?? sessionSettings.parse({});
  const labels = {
    adapter: "Origem",
    endpoint: "Endpoint",
    cookie: "Cookie",
    browser: "Sessão no cliente",
    roles: "Cargos",
    staleTime: "Cache (ms)",
    focus: "Atualizar ao focar",
  };
  const values = { ...s, browser: s.client, focus: s.refetchOnWindowFocus };
  const keys = Object.keys(labels) as (keyof typeof labels)[];
  let field = "all";
  if (!add) {
    const files = {
      types: "Tipagem e schema",
      adapter: "Adaptador",
      roles: "Cargos",
      public: "Dados públicos",
      hook: "Hook",
    };
    field = await select({
      message: "Configurar sessão",
      choices: [
        ...keys.map((key) => ({ name: labels[key] + " · " + String(values[key]), value: key as string })),
        ...Object.keys(editableFiles)
          .filter((k) => s.client || !["public", "hook"].includes(k))
          .map((k) => ({ name: "Editar arquivo · " + files[k as keyof typeof files], value: "edit:" + k })),
        { name: "Cancelar", value: "cancel" },
      ],
    });
    if (field === "cancel") throw new Cancelled();
    if (field.startsWith("edit:")) {
      f.edit = field.slice(5);
      return;
    }
  }
  for (const key of keys) {
    if ((field !== "all" && field !== key) || f[key] !== undefined) continue;
    if (field === "all" && ["endpoint", "cookie"].includes(key) && f.adapter !== "http") continue;
    if (field === "all" && ["staleTime", "focus"].includes(key) && f.browser !== "true") continue;
    const message = labels[key];
    if (key === "adapter")
      f.adapter = await select({ message, choices: ["custom", "http"], default: s.adapter });
    else if (key === "browser" || key === "roles" || key === "focus")
      f[key] = String(await confirm({ message, default: values[key] }));
    else
      f[key] = await input({
        message,
        default: String(values[key]),
        validate: (v) =>
          sessionSettings.safeParse({
            ...s,
            adapter: f.adapter ?? s.adapter,
            [key]: key === "staleTime" ? (/^\d+$/.test(v) ? Number(v) : -1) : v,
          }).success || "Valor inválido.",
      });
  }
}
