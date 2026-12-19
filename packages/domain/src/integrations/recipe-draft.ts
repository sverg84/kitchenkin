import "server-only";

import { draftRecipeFromPhoto } from "@kk/aws";
import type { RecipeDraftResult } from "@kk/shared";

import { assertWritable } from "../demo-mode";
import { fileTypes, validFileTypes } from "./image-upload";

export { PhotoDraftError } from "@kk/aws";

type RecipeDraftHandlerInput = {
  fileType: string;
  buffer: Buffer;
};

/**
 * Drafts a recipe from a photo of a finished dish for the recipe form.
 *
 * @param fileType - The image MIME type
 * @param buffer - The photo's bytes
 * @returns The draft, or `{ isFood: false }` when the photo isn't a dish
 * @throws PhotoDraftError when the model call or its output fails
 */
export async function recipeDraftFromPhotoHandler({
  fileType,
  buffer,
}: RecipeDraftHandlerInput): Promise<RecipeDraftResult> {
  assertWritable();

  if (!validFileTypes.has(fileType)) {
    throw new Error(`File must be an image of type: ${fileTypes.join(", ")}`);
  }

  return draftRecipeFromPhoto({ buffer });
}
