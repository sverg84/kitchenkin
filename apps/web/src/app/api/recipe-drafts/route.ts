import { PhotoDraftError, recipeDraftFromPhotoHandler } from "@kk/domain";
import { checkRateLimit, getConnectedRedis } from "@kk/redis";
import { apiErrorCodes, isRecipeImage, RECIPE_IMAGE_TYPES } from "@kk/shared";
import { NextRequest } from "next/server";
import { unstable_rethrow } from "next/navigation";

import { requireUserId } from "@/lib/api/route-handler";
import {
  handleDomainError,
  jsonError,
  jsonResponse,
} from "@/lib/api/json-response";

/** Each draft is a Bedrock call, so cap them per user. */
const DRAFTS_PER_HOUR = 20;

/** Drafts a recipe from a photo of a finished dish, for the recipe form. */
export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId(req);

    const data = await req.formData();
    const image = data.get("image");

    if (!(image instanceof File)) {
      return jsonError("No image provided", 400, apiErrorCodes.BAD_REQUEST);
    }

    // Checked before the limit, so a file that was never going to reach
    // the model doesn't use up one of the user's drafts.
    const buffer = Buffer.from(await image.arrayBuffer());
    if (!isRecipeImage(image.type, buffer)) {
      return jsonError(
        `File must be an image of type: ${RECIPE_IMAGE_TYPES.join(", ")}`,
        400,
        apiErrorCodes.BAD_REQUEST,
      );
    }

    const limit = await checkRateLimit(await getConnectedRedis(), {
      name: "recipe-drafts",
      id: userId,
      limit: DRAFTS_PER_HOUR,
      windowSeconds: 60 * 60,
    });
    if (!limit.allowed) {
      const minutes = Math.ceil(limit.retryAfterSeconds / 60);
      const response = jsonError(
        `You've used Fill in from photo ${DRAFTS_PER_HOUR} times this hour. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}, or fill in the recipe yourself.`,
        429,
        apiErrorCodes.RATE_LIMITED,
      );
      response.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return response;
    }

    const result = await recipeDraftFromPhotoHandler({
      fileType: image.type,
      buffer,
    });

    if (!result.isFood) {
      return jsonError(
        "That photo doesn't look like a finished dish. Try a photo of the plated food.",
        422,
        apiErrorCodes.NOT_FOOD,
      );
    }

    return jsonResponse({ draft: result.draft });
  } catch (error) {
    unstable_rethrow(error);
    if (
      error instanceof Error &&
      error.message.startsWith("File must be an image of type:")
    ) {
      return jsonError(error.message, 400, apiErrorCodes.BAD_REQUEST);
    }
    if (error instanceof PhotoDraftError) {
      console.error("Recipe draft from photo failed:", error.message);
      return jsonError(
        "Couldn't read the photo. Try again, or fill in the recipe yourself.",
        502,
      );
    }
    return handleDomainError(error);
  }
}
