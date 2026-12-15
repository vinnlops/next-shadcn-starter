import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { safePrompt, type Flags } from "./command.mts";
import { safePath, type Project } from "./files.mts";
export async function openEditor(p: Project, f: Flags, path: string) {
  const file = await safePath(p.root, path);
  if (!safePrompt(f) || f.diff || f.dryRun) return { file };
  const vscode =
    process.platform === "win32"
      ? [
          process.env.LOCALAPPDATA &&
            join(process.env.LOCALAPPDATA, "Programs", "Microsoft VS Code", "Code.exe"),
          process.env.ProgramFiles && join(process.env.ProgramFiles, "Microsoft VS Code", "Code.exe"),
        ].find((v) => v && existsSync(v))
      : undefined;
  for (const command of [process.env.VISUAL, process.env.EDITOR, vscode, "code"]) {
    if (!command) continue;
    const args = existsSync(command)
      ? [command]
      : [...command.matchAll(/"([^"]+)"|'([^']+)'|([^\s]+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    if (!args.length) continue;
    const opened = await new Promise<boolean>((resolve) => {
      const child = spawn(args[0], [...args.slice(1), file], { stdio: "inherit", shell: false });
      child.once("error", () => resolve(false));
      child.once("spawn", () => {
        child.unref();
        resolve(true);
      });
    });
    if (opened) return { file, opened: true };
  }
  return { file, opened: false };
}
