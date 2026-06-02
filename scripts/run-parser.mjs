// Launches the Python parser sidecar using the project's local venv.
// Cross-platform: resolves .venv\Scripts\python on Windows, .venv/bin/python elsewhere.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const isWin = process.platform === "win32";
const python = isWin
  ? join(root, ".venv", "Scripts", "python.exe")
  : join(root, ".venv", "bin", "python");

if (!existsSync(python)) {
  console.error(
    `\nParser venv not found at ${python}\n` +
      `Create it first:\n` +
      `  python -m venv .venv\n` +
      `  ${isWin ? ".venv\\Scripts\\pip" : ".venv/bin/pip"} install -r parser/requirements.txt\n`,
  );
  process.exit(1);
}

const args = [
  "-m",
  "uvicorn",
  "main:app",
  "--app-dir",
  "parser",
  "--host",
  "127.0.0.1",
  "--port",
  "8000",
];

const child = spawn(python, args, { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
