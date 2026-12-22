import { execFileSync } from "node:child_process";
import { join } from "node:path";

import { DATABASE_URL } from "./environment";

/** Runs a script from scripts/e2e, which use Bun, on the test database. */
export function runE2eScript(name: "prepare.ts" | "clear-recipes.ts") {
  const repoRoot = join(__dirname, "../../..");
  execFileSync("bun", [join("scripts/e2e", name)], {
    cwd: repoRoot,
    env: { ...process.env, E2E_DATABASE_URL: DATABASE_URL },
    stdio: "inherit",
  });
}
