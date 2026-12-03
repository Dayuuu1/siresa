// Lanza vitest normalizando la letra de unidad en Windows (c:\ → C:\).
// Con la unidad en minúscula Vite duplica módulos y vitest falla con
// "Cannot read properties of undefined (reading 'config')".
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (u) => u.toUpperCase());
const vitest = join(dirname(createRequire(import.meta.url).resolve("vitest/package.json")), "vitest.mjs");
const r = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd, stdio: "inherit", env: { ...process.env, PWD: cwd, INIT_CWD: cwd } });
process.exit(r.status ?? 1);
