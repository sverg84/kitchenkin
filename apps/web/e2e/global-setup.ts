import { BASE_URL } from "./environment";
import { runE2eScript } from "./scripts";

const ROUTES = ["/", "/recipes", "/api/recipes", "/login", "/register"];

/** Migrates and seeds the test database: 18 demo recipes and one test account. */
export default async function globalSetup() {
  runE2eScript("prepare.ts");
  // `next dev` compiles a route on its first visit; don't time that in a test.
  await Promise.all(ROUTES.map((route) => fetch(new URL(route, BASE_URL))));
}
