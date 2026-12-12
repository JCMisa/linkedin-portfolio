// Runs Vitest (`npm test`, `npm run test:watch`), passing arguments through.
//
// Windows: a terminal opened in "c:\..." (lowercase drive, common in VS Code
// and Git Bash) makes Vitest load two copies of itself, and every test file
// fails with "Cannot read properties of undefined (reading 'config')".
// Starting it from the uppercase path avoids that; elsewhere this is a
// plain pass-through.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase());
const require = createRequire(path.join(cwd, "package.json"));
const cli = path.join(
  path.dirname(require.resolve("vitest/package.json")),
  "vitest.mjs",
);

const { status } = spawnSync(
  process.execPath,
  [cli, ...process.argv.slice(2)],
  {
    cwd,
    stdio: "inherit",
  },
);
process.exit(status ?? 1);
