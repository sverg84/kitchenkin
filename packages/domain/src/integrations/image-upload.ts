import "server-only";

import { uploadRecipeImage, type UploadedImage } from "@kk/aws";
import { RECIPE_IMAGE_TYPES } from "@kk/shared";

import { assertWritable } from "../demo-mode";

export const fileTypes = RECIPE_IMAGE_TYPES;
export const validFileTypes = new Set<string>(fileTypes);

type ImageHandlerInput = {
  fileType: string;
  buffer: Buffer;
};

/**
 * Converts an uploaded recipe image to WebP, stores it in S3 and returns
 * its hosted location.
 *
 * @param fileType - The image MIME type
 * @param buffer - The original image bytes
 * @returns The image's content-hash id and CloudFront URL
 */
export async function imageCreateHandler({
  fileType,
  buffer,
}: ImageHandlerInput): Promise<UploadedImage> {
  assertWritable();

  if (!validFileTypes.has(fileType)) {
    throw new Error(`File must be an image of type: ${fileTypes.join(", ")}`);
  }

  return uploadRecipeImage({ buffer });
}
