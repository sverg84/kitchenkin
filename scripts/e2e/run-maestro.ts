/**
 * Runs the Maestro flows in apps/mobile/e2e on the booted iOS simulator, in
 * Expo Go, against a local stack:
 *
 *   1. E2E_DATABASE_URL=postgresql://$(whoami)@localhost:5432/kitchenkin_e2e bun run e2e:prepare
 *   2. Web, in E2E mode (apps/web):
 *      DATABASE_URL=$E2E_DATABASE_URL KK_E2E_AUTH=1 AUTH_SECRET=<any> \
 *        BETTER_AUTH_URL=http://127.0.0.1:3000 bun run dev
 *   3. Metro (apps/mobile):
 *      EXPO_PUBLIC_AUTH_ORIGIN=http://127.0.0.1:3000 EXPO_PUBLIC_E2E_AUTH=1 bunx expo start --localhost
 *   4. bun run e2e:mobile            # all flows
 *      bun run e2e:mobile 01-browse  # flows whose file name contains "01-browse"
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { E2E_ACCOUNT } from "./test-account";

const flowsDir = join(import.meta.dir, "../../apps/mobile/e2e");
const filter = process.argv[2];
const flows = readdirSync(flowsDir)
  .filter(
    (file) => /^\d.*\.yaml$/.test(file) && (!filter || file.includes(filter)),
  )
  .map((file) => join(flowsDir, file));

if (flows.length === 0) {
  console.error(`No flows match "${filter}".`);
  process.exit(1);
}

const env = {
  EXPO_URL: process.env.EXPO_URL ?? "exp://127.0.0.1:8081",
  E2E_EMAIL: E2E_ACCOUNT.email,
  E2E_PASSWORD: E2E_ACCOUNT.password,
};

/** Expo Go's floating tools button covers the header's right-hand button. */
const TOOLS_BUTTON = ["host.exp.Exponent", "EXDevMenuShowFloatingActionButton"];
function simulatorDefaults(...args: string[]) {
  return spawnSync(
    "xcrun",
    ["simctl", "spawn", "booted", "defaults", ...args],
    { encoding: "utf8" },
  );
}
const before = simulatorDefaults("read", ...TOOLS_BUTTON);
simulatorDefaults("write", ...TOOLS_BUTTON, "-bool", "false");

const result = spawnSync(
  "maestro",
  [
    "test",
    ...Object.entries(env).flatMap(([key, value]) => ["-e", `${key}=${value}`]),
    "--test-output-dir",
    join(flowsDir, ".maestro-output"),
    ...flows,
  ],
  { stdio: "inherit" },
);

// Put the developer's own setting back.
if (before.status === 0) {
  simulatorDefaults(
    "write",
    ...TOOLS_BUTTON,
    "-bool",
    before.stdout.trim() === "1" ? "true" : "false",
  );
} else {
  simulatorDefaults("delete", ...TOOLS_BUTTON);
}
process.exit(result.status ?? 1);
