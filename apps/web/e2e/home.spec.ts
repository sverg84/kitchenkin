import { expect, test } from "@playwright/test";

import { open, openSignedIn } from "./helpers";

test("searches from the hero with the keyboard", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("searchbox", { name: "Search recipes" }).focus();
  await page.keyboard.type("salt & soup");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/recipes?search=salt+%26+soup");
  await expect(
    page.getByRole("searchbox", { name: "Search recipes" }),
  ).toHaveValue("salt & soup");
});

test("an empty search opens every recipe", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Find recipes" }).click();
  await expect(page).toHaveURL("/recipes");
});

test("a suggestion opens its results", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("link", { name: "Soup", exact: true }).click();
  await expect(page).toHaveURL("/recipes?search=Soup");
  await expect(
    page.getByRole("heading", { name: "Creamy Tomato Basil Soup" }),
  ).toBeVisible();
});

test("old search links still work", async ({ page }) => {
  await page.goto("/?search=pad%20thai");
  await expect(page).toHaveURL(/\/recipes\?search=pad(%20|\+)thai$/);
  await expect(
    page.getByRole("heading", { name: "Shrimp Pad Thai" }),
  ).toBeVisible();
});

test("shows the three newest recipes, which open", async ({ page }) => {
  await open(page, "/");
  const section = page.getByRole("region", { name: "See what’s in it" });
  await expect(section.getByRole("heading", { level: 3 })).toHaveCount(3);
  await section
    .getByRole("link", { name: "E2E Test Pancakes", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "E2E Test Pancakes" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to recipes" }).click();
  await expect(page).toHaveURL("/recipes");
});

test("the photo example announces changes and keeps focus", async ({
  page,
}) => {
  await open(page, "/");
  const section = page.getByRole("region", { name: "Add a photo" });
  const status = section.getByRole("status");
  const fill = section.getByRole("button", { name: "Fill in from photo" });
  await expect(status).toBeEmpty();

  await section.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(status).toHaveText("Example draft cleared");
  await expect(fill).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Reading your photo…");
  await expect(status).toHaveText("Example draft filled in");
  await expect(fill).toBeFocused();
  await expect(section.getByText("Shakshuka", { exact: true })).toBeVisible();
});

test("sharing a recipe goes through sign-up when signed out", async ({
  page,
}) => {
  await open(page, "/");
  await page.getByRole("link", { name: "Share a recipe" }).click();
  await expect(page).toHaveURL("/register?next=%2Frecipe%2Fnew");
});

test("sharing a recipe opens the form when signed in", async ({ page }) => {
  await openSignedIn(page, "/");
  await expect(page.getByText("Sign up with Google or Reddit.")).toBeHidden();
  await page.getByRole("link", { name: "Share a recipe" }).click();
  await expect(page).toHaveURL("/recipe/new");
  await expect(
    page.getByRole("heading", { name: "Create New Recipe" }),
  ).toBeVisible();
});
