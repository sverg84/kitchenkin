import "server-only";

import {
  InvokeModelCommand,
  type BedrockRuntimeClient,
} from "@aws-sdk/client-bedrock-runtime";
import {
  INGREDIENT_UNIT_OPTIONS,
  RECIPE_DRAFT_SERVINGS,
  RECIPE_TAG_LABELS,
  recipeDraftJsonSchema,
  recipeDraftResponseSchema,
  type RecipeDraftResult,
} from "@kk/shared";

import { stripMarkdownFences } from "./bedrock-json";
import { getBedrockClient } from "./clients";
import { getBedrockVisionModelId } from "./env";

/** Claude scales larger images down to about this long edge anyway. */
const MAX_IMAGE_EDGE_PX = 1568;
/**
 * Bedrock compiles a new structured-output schema on first use (AWS
 * documents up to ~90 s, and recommends a read timeout of at least 120 s);
 * after that the compiled schema is cached.
 */
const TIMEOUT_MS = 120_000;

/** The model call or its output failed; the caller should let the user fill the form in by hand. */
export class PhotoDraftError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhotoDraftError";
  }
}

type DraftTarget = {
  client: Pick<BedrockRuntimeClient, "send">;
  modelId: string;
};

const systemMessage = `You are a recipe developer. From a photo of a finished dish, you write a home-cook recipe that would produce it. Your answer fills in a recipe form that the user will check and edit.

Return one JSON object that matches the given schema.

Rules:
- "isFood": false when the photo is not a plated or served dish (for example a person, a screenshot, raw groceries, or an empty plate). Then use empty strings, 0 and empty arrays for the other fields.
- "title": the dish's usual name in title case, for example "Shakshuka" or "Spaghetti Carbonara". No adjectives like "delicious".
- "description": one or two plain sentences on what the dish is.
- "servings": ${RECIPE_DRAFT_SERVINGS}. Size every ingredient amount for ${RECIPE_DRAFT_SERVINGS} servings.
- "prepMinutes" and "cookMinutes": whole minutes. "cookMinutes" is 0 for a dish that isn't cooked.
- "ingredients": every ingredient a cook would need, including ones not visible (oil, salt, stock), in the order a cook would use them. "name" is the ingredient alone ("garlic", "olive oil"), with no amount, unit or preparation.
- "amount": a whole number ("2"), a fraction ("1/2"), a mixed number ("1 1/2"), a decimal with up to 2 places ("0.25"), or a range of two of those ("2-3"). Never words or unicode fractions. Use "" when there is no amount, as for salt "to taste".
- "unit": prefer one of ${INGREDIENT_UNIT_OPTIONS.join(", ")}, or a unit such as "clove", "slice", "can" or "pinch". Things counted whole have an amount and no unit: amount "3", unit "", name "large eggs". Use "" when there is no amount.
- "note": preparation or a hint, without the name ("finely chopped", "at room temperature", "to taste"). Use "" when there is none.
- "optional": true only for garnishes or extras the dish works without; otherwise false.
- "instructions": short steps in order, one action per step, without step numbers.
- "tags": only those that clearly fit, from ${RECIPE_TAG_LABELS.join(", ")}.`;

const userPrompt = "Write the recipe for the dish in this photo.";

/**
 * Shrinks a photo for the model: long edge at most 1568 px, JPEG, with
 * EXIF (including GPS location) removed after applying its rotation.
 */
async function prepareImage(buffer: Buffer): Promise<string> {
  // Loaded on first use, as in upload-image.ts, so a sharp load failure
  // breaks only the routes that process images.
  const { default: sharp } = await import("sharp");
  const jpeg = await sharp(buffer)
    .rotate()
    .resize({
      width: MAX_IMAGE_EDGE_PX,
      height: MAX_IMAGE_EDGE_PX,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();
  return jpeg.toString("base64");
}

/**
 * Drafts a recipe from a photo of a finished dish with Claude on Amazon
 * Bedrock. The response uses structured outputs and is then validated again
 * with Zod, so the draft always fits the recipe form.
 *
 * @param input.buffer - The photo's bytes (JPEG, PNG or WebP)
 * @param target - Bedrock client and model ID; defaults to the app's env
 * @returns The draft, or `{ isFood: false }` when the photo isn't a dish
 * @throws PhotoDraftError when the model call fails or its output can't be parsed
 */
export async function draftRecipeFromPhoto(
  { buffer }: { buffer: Buffer },
  target?: DraftTarget,
): Promise<RecipeDraftResult> {
  const { client, modelId } = target ?? {
    client: getBedrockClient(),
    modelId: getBedrockVisionModelId(),
  };

  let imageData: string;
  try {
    imageData = await prepareImage(buffer);
  } catch (err) {
    // sharp failed to load or couldn't decode the photo.
    const message =
      err instanceof Error ? err.message : "Image processing failed";
    throw new PhotoDraftError(`Couldn't prepare the photo: ${message}`);
  }

  // No temperature, thinking or forced tool_choice: newer Claude models
  // reject them, and AWS_BEDROCK_VISION_MODEL_ID may name any of them.
  const command = new InvokeModelCommand({
    modelId,
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify({
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 2048,
      system: systemMessage,
      output_config: {
        format: { type: "json_schema", schema: recipeDraftJsonSchema },
      },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/jpeg",
                data: imageData,
              },
            },
            { type: "text", text: userPrompt },
          ],
        },
      ],
    }),
  });

  let data: {
    content?: Array<{ type?: string; text?: string }>;
    stop_reason?: string;
  };
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await client.send(command, {
      abortSignal: controller.signal,
    });
    data = JSON.parse(new TextDecoder().decode(resp.body));
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Bedrock invocation failed";
    throw new PhotoDraftError(message);
  } finally {
    clearTimeout(timeoutId);
  }

  if (data.stop_reason === "refusal") {
    throw new PhotoDraftError("Model declined to read the photo");
  }

  // Newer models may put a thinking block first, so find the text block.
  const text = data.content?.find((block) => block.type === "text")?.text;
  if (typeof text !== "string") {
    throw new PhotoDraftError("Empty or invalid model response");
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(stripMarkdownFences(text));
  } catch {
    throw new PhotoDraftError("Model response was not valid JSON");
  }

  const result = recipeDraftResponseSchema.safeParse(rawJson);
  if (!result.success) {
    throw new PhotoDraftError("Model JSON did not match the recipe draft");
  }
  return result.data;
}
