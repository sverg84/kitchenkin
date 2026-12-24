import { expect, test, type Page } from "@playwright/test";

import { open } from "./helpers";

/** Clicks a provider and returns the page the app asks to come back to. */
async function returnAddress(page: Page, button: string): Promise<string> {
  // Google and Reddit aren't configured here, so answer in the server's place.
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({ status: 400, json: { message: "Not in tests" } }),
  );
  const request = page.waitForRequest("**/api/auth/sign-in/social");
  await page.getByRole("button", { name: button }).click();
  return (await request).postDataJSON().callbackURL;
}

test("a heart comes back to the same search", async ({ page }) => {
  await open(page, "/recipes?search=soup");
  await page
    .getByRole("link", { name: "Sign in to save Creamy Tomato Basil Soup" })
    .click();
  await expect(page).toHaveURL("/login?next=%2Frecipes%3Fsearch%3Dsoup");
  expect(await returnAddress(page, "Sign in with Google")).toBe(
    "/recipes?search=soup",
  );
});

test("switching between login and sign-up keeps the way back", async ({
  page,
}) => {
  await open(page, "/login?next=/recipe/new");
  await page.getByRole("main").getByRole("link", { name: "Sign up" }).click();
  await expect(page).toHaveURL("/register?next=%2Frecipe%2Fnew");
  expect(await returnAddress(page, "Sign up with Reddit")).toBe("/recipe/new");
});

test("pages that need an account come back after sign-in", async ({ page }) => {
  await page.goto("/profile?tab=favorites");
  await expect(page).toHaveURL("/login?next=%2Fprofile%3Ftab%3Dfavorites");
  await page.goto("/recipe/new");
  await expect(page).toHaveURL("/login?next=%2Frecipe%2Fnew");
});

for (const next of [
  "https://evil.example",
  "//evil.example",
  "/a/..//evil.example",
]) {
  test(`${next} is not a way back`, async ({ page }) => {
    await open(page, `/login?${new URLSearchParams({ next })}`);
    expect(await returnAddress(page, "Sign in with Google")).toBe("/");
  });
}
