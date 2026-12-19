import { describe, expect, test } from "bun:test";

import { isRecipeImage, sniffRecipeImageType } from "./recipe-image";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// "RIFF" <size> "WEBP"
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
]);
const GIF = new TextEncoder().encode("GIF89a");
const TEXT = new TextEncoder().encode("hello, world");

describe("sniffRecipeImageType", () => {
  test("recognises JPEG, PNG and WebP", () => {
    expect(sniffRecipeImageType(JPEG)).toBe("image/jpeg");
    expect(sniffRecipeImageType(PNG)).toBe("image/png");
    expect(sniffRecipeImageType(WEBP)).toBe("image/webp");
  });

  test("returns null for anything else, including too few bytes", () => {
    expect(sniffRecipeImageType(GIF)).toBeNull();
    expect(sniffRecipeImageType(TEXT)).toBeNull();
    expect(sniffRecipeImageType(new Uint8Array())).toBeNull();
    expect(sniffRecipeImageType(WEBP.slice(0, 8))).toBeNull();
  });
});

describe("isRecipeImage", () => {
  test("accepts an allowed type whose bytes match", () => {
    expect(isRecipeImage("image/jpeg", JPEG)).toBe(true);
    expect(isRecipeImage("image/jpg", JPEG)).toBe(true);
    expect(isRecipeImage("image/png", PNG)).toBe(true);
    expect(isRecipeImage("image/webp", WEBP)).toBe(true);
  });

  test("rejects a renamed file whose bytes don't match its type", () => {
    expect(isRecipeImage("image/jpeg", TEXT)).toBe(false);
    expect(isRecipeImage("image/png", JPEG)).toBe(false);
  });

  test("rejects types the server doesn't take", () => {
    expect(isRecipeImage("image/gif", GIF)).toBe(false);
    expect(isRecipeImage("image/heic", JPEG)).toBe(false);
    expect(isRecipeImage("", JPEG)).toBe(false);
  });
});
