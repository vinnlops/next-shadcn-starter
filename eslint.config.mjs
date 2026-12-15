import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...Object.entries({ app: [], core: ["app", "features"], features: ["app"], shared: ["app", "core", "features"] }).map(([layer, forbidden]) => ({
    files: ["src/" + layer + "/**/*.{ts,tsx,js,jsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["@/tooling", "@/tooling/**", ...forbidden.flatMap((name) => ["@/" + name, "@/" + name + "/**"])], message: "Respeite as fronteiras de runtime do starter." }],
      }],
    },
  })),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
