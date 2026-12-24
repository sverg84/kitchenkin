import { expect, test } from "@playwright/test";

import {
  WIDTHS,
  expectNoAxeViolations,
  expectNoSidewaysScroll,
  headingLevels,
  open,
} from "./helpers";
import { runE2eScript } from "./scripts";

test.beforeAll(() => runE2eScript("clear-recipes.ts"));

test("without recipes, the home page leaves their section out", async ({
  page,
}) => {
  await open(page, "/");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("heading", { name: "See what’s in it" }),
  ).toHaveCount(0);
  expect(await headingLevels(page)).toEqual([1, 2, 3, 4, 2]);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoSidewaysScroll(page, `no recipes at ${width}px`);
    await expectNoAxeViolations(page, `no recipes at ${width}px`);
  }
});
