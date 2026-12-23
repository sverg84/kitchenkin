import { describe, expect, test } from "bun:test";

import { safeReturnPath, signInHref } from "./return-path";

describe("safeReturnPath", () => {
  test.each([
    ["/recipe/new", "/recipe/new"],
    ["/recipe/cmabc123/edit", "/recipe/cmabc123/edit"],
    ["/recipes?search=pad+thai", "/recipes?search=pad+thai"],
    ["/recipes?search=pad%20thai", "/recipes?search=pad+thai"],
    ["/recipes?search=mac*(easy)", "/recipes?search=mac%2A%28easy%29"],
    ["/profile?tab=favorites#top", "/profile?tab=favorites"],
    ["/loginish", "/loginish"],
  ])("keeps %s", (next, expected) => {
    expect(safeReturnPath(next)).toBe(expected);
  });

  test.each([
    undefined,
    null,
    "",
    "recipes",
    "https://evil.example",
    "javascript:alert(1)",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/a/..//evil.example",
    "/%2Fevil.example",
    "/%5Cevil.example",
    "/login",
    "/LOGIN",
    "/register?next=/login",
    "/recipes/../login",
    "/api/auth/sign-out",
  ])("sends %p home", (next) => {
    expect(safeReturnPath(next)).toBe("/");
  });

  test("sends a repeated ?next= home", () => {
    expect(safeReturnPath(["/recipes", "/profile"])).toBe("/");
  });
});

describe("signInHref", () => {
  test("carries the page to return to", () => {
    expect(signInHref("/register", "/recipe/new")).toBe(
      "/register?next=%2Frecipe%2Fnew",
    );
  });

  test("round-trips a search", () => {
    const href = signInHref("/login", "/recipes?search=salt+%26+pepper");
    const next = new URL(href, "http://localhost").searchParams.get("next");
    expect(next).toBe("/recipes?search=salt+%26+pepper");
  });

  test("leaves the home page out", () => {
    expect(signInHref("/login", "/")).toBe("/login");
  });
});
