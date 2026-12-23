/**
 * Deletes every recipe in the local E2E database, for the web tests that
 * cover a site with none (apps/web/e2e/no-recipes.spec.ts). `prepare.ts`
 * brings them back.
 */
import { requireE2eDatabase } from "./database";

const { databaseUrl, database } = requireE2eDatabase();

// @kk/db builds its client from DATABASE_URL at import time.
process.env.DATABASE_URL = databaseUrl;
const { prisma } = await import("@kk/db");
try {
  const { count } = await prisma.recipe.deleteMany();
  console.log(`Deleted ${count} recipes from ${database}.`);
} finally {
  await prisma.$disconnect();
}
