/**
 * The local E2E test account. It exists only in a local `*e2e*` database
 * that `prepare.ts` creates, and the server accepts email sign-in only with
 * KK_E2E_AUTH=1 outside production, so these values open nothing real.
 */
export const E2E_ACCOUNT = {
  email: "e2e-cook@kitchenkin.test",
  password: "kitchenkin-e2e-only",
  name: "E2E Cook",
} as const;

/** The recipe `prepare.ts` gives the test account, for the edit and delete flows. */
export const E2E_OWN_RECIPE_TITLE = "E2E Test Pancakes";
