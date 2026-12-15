import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, expect } from "vitest";
import { languageCommand, languageModule } from "../language-commands.mts";
import { openProject, read } from "../files.mts";
it("gerencia traduções tipadas e preserva a configuração do módulo de sessão", async () => {
  const root = await mkdtemp(join(tmpdir(), "starter-language-"));
  try {
    const { config } = await openProject(process.cwd());
    config.modules = { session: { adapter: "custom" } };
    await mkdir(join(root, ".starter"));
    await writeFile(join(root, "starter.config.json"), JSON.stringify(config));
    await writeFile(join(root, ".starter/manifest.json"), '{"version":1,"files":{}}');
    await writeFile(join(root, "tsconfig.json"), '{"compilerOptions":{}}');
    const load = () => openProject(root);
    await languageModule(await load(), { locale: "pt-BR", languages: "en-US" }, "add");
    const run = async (op, flags = {}) => languageCommand(await load(), flags, "translation", op);
    expect((await run("check")).valid).toBe(false);
    const key = "common.welcome";
    await expect(run("configure", { key, locale: "en-US", value: "Hello {bad}" })).rejects.toThrow(
      "parâmetros",
    );
    await run("configure", { key, locale: "en-US", value: "Hello {name}" });
    expect((await run("check")).valid).toBe(true);
    await run("rename", { key, to: "common.greeting" });
    await run("add", { key: "common.save", value: "Salvar" });
    expect(await read(root, "src/core/i18n/messages/pt-BR/common.json")).toContain("greeting");
    await expect(run("remove", { key: "common.save" })).rejects.toThrow("confirm-remove");
    await run("remove", { key: "common.save", confirmRemove: true });
    await languageModule(await load(), { confirmRemove: true }, "remove");
    expect((await load()).config.modules.session.adapter).toBe("custom");
    expect(await read(root, "src/core/i18n/index.ts")).toBeNull();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
