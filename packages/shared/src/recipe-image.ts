/**
 * Recipe photo types the server accepts (upload and photo drafts). HEIC/HEIF
 * are converted to JPEG in the browser first (apps/web/src/lib/heic-to-jpeg.ts)
 * because the server's prebuilt sharp can't decode them.
 */
export const RECIPE_IMAGE_TYPES = [
  "image/jpg",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type RecipeImageType = (typeof RECIPE_IMAGE_TYPES)[number];

const recipeImageTypes = new Set<string>(RECIPE_IMAGE_TYPES);

export function isRecipeImageType(type: string): type is RecipeImageType {
  return recipeImageTypes.has(type);
}

/** Reads the format from a file's first bytes, which can't be faked by renaming it. */
export function sniffRecipeImageType(
  bytes: Uint8Array,
): "image/jpeg" | "image/png" | "image/webp" | null {
  const at = (offset: number, ...expected: number[]) =>
    expected.every((b, i) => bytes[offset + i] === b);
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  // "RIFF" <size> "WEBP"
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) {
    return "image/webp";
  }
  return null;
}

/**
 * True when the declared MIME type is allowed and the bytes really are that
 * format (`image/jpg` counts as JPEG).
 */
export function isRecipeImage(type: string, bytes: Uint8Array): boolean {
  if (!isRecipeImageType(type)) return false;
  const sniffed = sniffRecipeImageType(bytes);
  return sniffed === (type === "image/jpg" ? "image/jpeg" : type);
}
