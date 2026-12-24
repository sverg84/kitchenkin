import { defineConfig, devices } from "@playwright/test";

import { BASE_URL, DATABASE_URL, PORT } from "./e2e/environment";

/**
 * Page and accessibility tests on a local dev server and database. The test
 * account's email sign-in (KK_E2E_AUTH) is off in production builds, so these
 * can't run against one.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "pages", testIgnore: "no-recipes.spec.ts" },
    // Empties the database, so it waits for everything else.
    {
      name: "no-recipes",
      testMatch: "no-recipes.spec.ts",
      dependencies: ["pages"],
    },
  ],
  webServer: {
    command: `bunx next dev --port ${PORT}`,
    url: `${BASE_URL}/login`,
    timeout: 120_000,
    // Never someone else's server, which may use another database.
    reuseExistingServer: false,
    env: {
      DATABASE_URL,
      KK_E2E_AUTH: "1",
      AUTH_SECRET: "web-e2e-only-not-a-secret-anywhere-else",
      BETTER_AUTH_URL: BASE_URL,
      NEXT_PUBLIC_APP_ORIGIN: BASE_URL,
      NEXT_TELEMETRY_DISABLED: "1",
      // Set but empty, so a developer's .env can't supply real services.
      REDIS_URL: "",
      AUTH_GOOGLE_ID: "",
      AUTH_GOOGLE_SECRET: "",
      AUTH_REDDIT_ID: "",
      AUTH_REDDIT_SECRET: "",
      AWS_ACCESS_KEY_ID: "",
      AWS_SECRET_ACCESS_KEY: "",
      KITCHENKIN_DEMO_MODE: "",
    },
  },
});
