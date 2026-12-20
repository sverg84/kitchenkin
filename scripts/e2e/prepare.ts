/**
 * Prepares a local database for the mobile end-to-end flows
 * (apps/mobile/e2e): the demo recipes, plus a signed-in test account
 * (test-account.ts) that owns one recipe.
 *
 *   E2E_DATABASE_URL=postgresql://localhost:5432/kitchenkin_e2e bun run e2e:prepare
 *
 * Safe to re-run: it applies migrations (`prisma migrate deploy`, which
 * only adds), replaces the test account and its recipe, and re-runs the
 * idempotent demo seed. It still only accepts a database on localhost whose
 * name contains "e2e". Create one with `createdb -T template0 kitchenkin_e2e`.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";

import { hashPassword } from "better-auth/crypto";

import { E2E_ACCOUNT, E2E_OWN_RECIPE_TITLE } from "./test-account";

const repoRoot = join(import.meta.dir, "../..");

function run(command: string, args: string[], env: Record<string, string>, cwd = repoRoot) {
  const result = spawnSync(command, args, { cwd, env: { ...process.env, ...env }, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
}

async function main() {
  const databaseUrl = process.env.E2E_DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error("Set E2E_DATABASE_URL to a local e2e database.");
  const url = new URL(databaseUrl);
  const database = url.pathname.slice(1);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !database.includes("e2e")) {
    throw new Error(
      `Refusing to use ${url.hostname}/${database}: the E2E database must be on localhost and named *e2e*.`,
    );
  }

  console.log(`Migrating ${database}…`);
  run("bunx", ["prisma", "migrate", "deploy"], { DATABASE_URL: databaseUrl }, join(repoRoot, "packages/db"));

  // @kk/db builds its client from DATABASE_URL at import time.
  process.env.DATABASE_URL = databaseUrl;
  const { prisma } = await import("@kk/db");
  try {
    // A previous run's account: its recipes, then the user (sessions,
    // accounts and favorites go with it). The demo seed refuses to run
    // while any other user exists.
    await prisma.recipe.deleteMany({ where: { author: { email: E2E_ACCOUNT.email } } });
    await prisma.user.deleteMany({ where: { email: E2E_ACCOUNT.email } });

    console.log("Seeding the demo recipes…");
    run("bun", ["scripts/demo/seed-demo.ts", "--apply"], { DEMO_DATABASE_URL: databaseUrl });

    const user = await prisma.user.create({
      data: { email: E2E_ACCOUNT.email, name: E2E_ACCOUNT.name, emailVerified: true },
    });
    await prisma.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: await hashPassword(E2E_ACCOUNT.password),
      },
    });

    await prisma.recipe.create({
      data: {
        title: E2E_OWN_RECIPE_TITLE,
        description: "Fluffy weekend pancakes, made by the E2E test account.",
        prepMinutes: 10,
        cookMinutes: 15,
        servings: 4,
        instructions: ["Whisk the dry ingredients.", "Whisk in milk and egg.", "Cook on a hot griddle."],
        tags: ["Breakfast"],
        allergens: ["Dairy", "Eggs", "Wheat"],
        author: { connect: { id: user.id } },
        ingredients: {
          create: [
            { position: 0, name: "flour", amount: "1 1/2", unit: "cup" },
            { position: 1, name: "milk", amount: "1 1/4", unit: "cup" },
            { position: 2, name: "egg", amount: "1" },
          ],
        },
      },
    });
    console.log(`\nReady: ${E2E_ACCOUNT.email} owns "${E2E_OWN_RECIPE_TITLE}".`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
