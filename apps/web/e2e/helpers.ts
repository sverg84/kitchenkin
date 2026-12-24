import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

import { E2E_ACCOUNT } from "../../../scripts/e2e/test-account";
import { BASE_URL } from "./environment";

/** The narrowest WCAG reflow width, a phone, a tablet and a desktop. */
export const WIDTHS = [320, 390, 768, 1440];

export const THEMES = ["light", "dark"] as const;

/** Opens a page signed out, and waits until the header knows it. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(
    page.getByRole("link", { name: "Sign Up", exact: true }),
  ).toBeVisible();
}

/** Signs in with the test account, then opens a page as that user. */
export async function openSignedIn(page: Page, path: string) {
  const response = await page.request.post("/api/auth/sign-in/email", {
    headers: { origin: BASE_URL },
    data: { email: E2E_ACCOUNT.email, password: E2E_ACCOUNT.password },
  });
  expect(response.ok()).toBe(true);
  await page.goto(path);
  await expect(
    page.getByRole("button", { name: "account menu" }),
  ).toBeVisible();
}

/** Every axe rule, best practices and color contrast included. */
export async function expectNoAxeViolations(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page })
    // Next.js's dev overlay isn't part of the app.
    .exclude("nextjs-portal")
    .analyze();
  const summary = violations.flatMap(({ id, help, nodes }) =>
    nodes.map((node) => `${id} (${help}): ${node.html} ${node.failureSummary}`),
  );
  expect(summary, state).toEqual([]);
}

export async function expectNoSidewaysScroll(page: Page, state: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, state).toBeLessThanOrEqual(0);
}

/** Heading levels in page order, e.g. [1, 2, 3, 3]. */
export function headingLevels(page: Page): Promise<number[]> {
  return page
    .locator("main :is(h1, h2, h3, h4, h5, h6)")
    .evaluateAll((headings) => headings.map((h) => Number(h.tagName[1])));
}
