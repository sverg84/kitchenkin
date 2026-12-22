import { expect, test } from "@playwright/test";

import {
  THEMES,
  WIDTHS,
  expectNoAxeViolations,
  expectNoSidewaysScroll,
  headingLevels,
  open,
  openSignedIn,
} from "./helpers";

const PAGES = [
  { path: "/", ready: "See what’s in it before you start" },
  { path: "/recipes", ready: "Margherita Pizza" },
  { path: "/recipes?search=zzz", ready: "No matching recipes" },
  { path: "/login", ready: "Login" },
  { path: "/register", ready: "Create an Account" },
];

for (const colorScheme of THEMES) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const { path, ready } of PAGES) {
      test(`${path} has no axe violations and reflows`, async ({ page }) => {
        await open(page, path);
        await expect(page.getByRole("heading", { name: ready })).toBeVisible();
        await expect(page.locator("html")).toHaveClass(
          colorScheme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/,
        );

        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          await expectNoSidewaysScroll(page, `${path} at ${width}px`);
          await expectNoAxeViolations(page, `${path} at ${width}px`);
        }
      });
    }

    test("the home page passes signed in, and with its example cleared", async ({
      page,
    }) => {
      await openSignedIn(page, "/");
      await expect(
        page.getByRole("heading", { name: "See what’s in it" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Undo" }).click();

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await expectNoSidewaysScroll(page, `signed in at ${width}px`);
        await expectNoAxeViolations(page, `signed in at ${width}px`);
      }
    });
  });
}

test("the home page still fits with text at 200%", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "/");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await expectNoSidewaysScroll(page, "200% text");
});

test("home page headings run in order", async ({ page }) => {
  await open(page, "/");
  await expect(
    page.getByRole("heading", { name: "See what’s in it" }),
  ).toBeVisible();
  // Hero, photo example (draft, its ingredients), newest recipes, share.
  expect(await headingLevels(page)).toEqual([1, 2, 3, 4, 2, 3, 3, 3, 2]);
});
