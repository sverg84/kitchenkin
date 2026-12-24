/**
 * The database the end-to-end scripts may change: `E2E_DATABASE_URL`, and
 * only when it is on localhost with a name containing "e2e".
 */
export function requireE2eDatabase(): {
  databaseUrl: string;
  database: string;
} {
  const databaseUrl = process.env.E2E_DATABASE_URL?.trim();
  if (!databaseUrl)
    throw new Error("Set E2E_DATABASE_URL to a local e2e database.");
  const url = new URL(databaseUrl);
  const database = url.pathname.slice(1);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !database.includes("e2e")
  ) {
    throw new Error(
      `Refusing to use ${url.hostname}/${database}: the E2E database must be on localhost and named *e2e*.`,
    );
  }
  return { databaseUrl, database };
}
