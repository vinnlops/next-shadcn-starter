import { it, expect } from "vitest";
import { openProject } from "../files.mts";
import { changeTheme } from "../theme-commands.mts";
it("duplica, valida e protege tokens estruturais", async () => {
  const p = await openProject(process.cwd());
  delete p.config.appearance;
  const run = (type, op, f) => changeTheme(type, op, p, { ...f, dryRun: true });
  await run("theme", "duplicate", { name: "ocean", source: "default" });
  await run("token", "configure", { theme: "ocean", name: "primary", value: "#123456" });
  expect(p.config.appearance.palettes.ocean.dark.primary).toBe("#123456");
  expect(p.config.appearance.palettes.default.dark.primary).toBeUndefined();
  await expect(run("token", "remove", { name: "primary" })).rejects.toThrow();
  await expect(run("theme", "remove", { name: "default" })).rejects.toThrow();
  await expect(run("token", "add", { name: "custom", value: "red;display:none" })).rejects.toThrow();
});
