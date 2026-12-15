import { read, type Project } from "./files.mts";
import { appearance, type Output } from "./schema.mts";
export function palettes(p: Project) {
  return appearance.parse(
    p.config.appearance ?? {
      defaultTheme: "default",
      palettes: { default: { label: "Default", light: {}, dark: {} } },
    },
  );
}
export async function baseTokens(p: Project) {
  const css = (await read(p.root, "src/app/globals.css")) ?? "";
  function tokens(selector: string) {
    const block =
      css
        .split(selector + " {")[1]
        ?.split("}")[0]
        .split("/*")[0] ?? "";
    return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  }
  return { light: tokens(":root"), dark: tokens(".dark") };
}
export async function themeOutputs(p: Project): Promise<Output[]> {
  const { defaultTheme, palettes: items } = palettes(p);
  const base = await baseTokens(p);
  const themes = Object.entries(items).map(([id, v]) => ({ id, label: v.label }));
  const css: string[] = [];
  for (const [id, v] of Object.entries(items)) {
    for (const mode of ["light", "dark"] as const) {
      const declarations = Object.entries(v[mode])
        .map(([k, val]) => "--" + k + ":" + val + ";")
        .join("");
      if (!declarations) continue;
      const root = mode === "dark" ? ":root.dark" : ":root:not(.dark)";
      const selectors = [root + '[data-theme="' + id + '"]'];
      if (defaultTheme === id) selectors.push(root + ":not([data-theme])");
      css.push(selectors.join(",") + "{" + declarations + "}");
    }
  }
  return [
    {
      path: "src/core/themes/settings.generated.ts",
      content:
        "export const appearance=" +
        JSON.stringify({ defaultTheme, themes, palettes: items, base }) +
        " as const;",
      ownership: "managed",
      generator: "themes",
    },
    {
      path: "src/core/themes/palettes.generated.css",
      content: css.join("\n"),
      ownership: "managed",
      generator: "themes",
    },
  ];
}
