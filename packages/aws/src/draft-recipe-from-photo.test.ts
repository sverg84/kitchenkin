import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import sharp from "sharp";

import {
  draftRecipeFromPhoto,
  PhotoDraftError,
} from "./draft-recipe-from-photo";

const photo = readFileSync(
  join(import.meta.dir, "../../../apps/web/public/demo/shakshuka.jpg"),
);

/** In-memory stand-in for BedrockRuntimeClient.send: no AWS calls. */
function stubBedrock(content: Array<{ type: string; text?: string }>, extra = {}) {
  const calls: InvokeModelCommand[] = [];
  const client = {
    async send(command: unknown) {
      if (!(command instanceof InvokeModelCommand)) {
        throw new Error("unexpected command");
      }
      calls.push(command);
      const body = JSON.stringify({ content, stop_reason: "end_turn", ...extra });
      return { body: new TextEncoder().encode(body) };
    },
  };
  return { target: { client: client as never, modelId: "test-model" }, calls };
}

const textBlock = (value: unknown) => ({
  type: "text",
  text: typeof value === "string" ? value : JSON.stringify(value),
});

const modelDraft = {
  isFood: true,
  title: "Shakshuka",
  description: "Eggs poached in a spiced tomato and pepper sauce.",
  servings: 4,
  prepMinutes: 10,
  cookMinutes: 25,
  ingredients: [
    { name: "eggs", amount: "6", unit: "whole" },
    { name: "olive oil", amount: "2", unit: "tbsp" },
    { name: "crushed tomatoes", amount: "a can", unit: "can" },
  ],
  instructions: ["Soften the onion and pepper.", "Add the tomatoes.", ""],
  tags: ["Vegetarian", "Breakfast", "Brunchy"],
};

describe("draftRecipeFromPhoto", () => {
  test("maps the model's JSON to recipe form values", async () => {
    const { target } = stubBedrock([textBlock(modelDraft)]);
    const result = await draftRecipeFromPhoto({ buffer: photo }, target);

    expect(result).toEqual({
      isFood: true,
      draft: {
        title: "Shakshuka",
        description: "Eggs poached in a spiced tomato and pepper sauce.",
        servings: 4,
        prepTime: "10 min",
        cookTime: "25 min",
        ingredients: [
          { name: "eggs", amount: "6", unit: "whole" },
          { name: "olive oil", amount: "2", unit: "tbsp" },
          // Not a valid amount, so the form asks the user for one.
          { name: "crushed tomatoes", amount: "", unit: "can" },
        ],
        instructions: ["Soften the onion and pepper.", "Add the tomatoes."],
        // Unknown tag dropped, the rest sorted.
        tags: ["Breakfast", "Vegetarian"],
      },
    });
  });

  test("sends a shrunk JPEG and a structured-output schema, no sampling params", async () => {
    const { target, calls } = stubBedrock([textBlock(modelDraft)]);
    await draftRecipeFromPhoto({ buffer: photo }, target);

    expect(calls).toHaveLength(1);
    expect(calls[0].input.modelId).toBe("test-model");
    const body = JSON.parse(String(calls[0].input.body));
    expect(body.temperature).toBeUndefined();
    expect(body.thinking).toBeUndefined();
    expect(body.output_config.format.type).toBe("json_schema");
    expect(body.output_config.format.schema.required).toContain("ingredients");

    const image = body.messages[0].content[0];
    expect(image.type).toBe("image");
    expect(image.source.media_type).toBe("image/jpeg");
    const meta = await sharp(Buffer.from(image.source.data, "base64")).metadata();
    expect(meta.format).toBe("jpeg");
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(1568);
    expect(meta.exif).toBeUndefined();
  });

  test("reads the text block after a thinking block", async () => {
    const { target } = stubBedrock([
      { type: "thinking", text: "" },
      textBlock(modelDraft),
    ]);
    const result = await draftRecipeFromPhoto({ buffer: photo }, target);
    expect(result.isFood).toBe(true);
  });

  test("accepts JSON wrapped in a code fence", async () => {
    const fenced = "```json\n" + JSON.stringify(modelDraft) + "\n```";
    const { target } = stubBedrock([textBlock(fenced)]);
    const result = await draftRecipeFromPhoto({ buffer: photo }, target);
    expect(result.isFood).toBe(true);
  });

  test("reports a photo that isn't a dish", async () => {
    const { target } = stubBedrock([
      textBlock({ ...modelDraft, isFood: false }),
    ]);
    expect(await draftRecipeFromPhoto({ buffer: photo }, target)).toEqual({
      isFood: false,
    });
  });

  test("throws PhotoDraftError on non-JSON output", async () => {
    const { target } = stubBedrock([textBlock("Looks like shakshuka!")]);
    await expect(draftRecipeFromPhoto({ buffer: photo }, target)).rejects.toBeInstanceOf(
      PhotoDraftError,
    );
  });

  test("throws PhotoDraftError when the photo can't be decoded", async () => {
    const { target, calls } = stubBedrock([textBlock(modelDraft)]);
    await expect(
      draftRecipeFromPhoto({ buffer: Buffer.from("not an image") }, target),
    ).rejects.toBeInstanceOf(PhotoDraftError);
    expect(calls).toHaveLength(0);
  });

  test("throws PhotoDraftError on a refusal", async () => {
    const { target } = stubBedrock([], { stop_reason: "refusal" });
    await expect(draftRecipeFromPhoto({ buffer: photo }, target)).rejects.toBeInstanceOf(
      PhotoDraftError,
    );
  });
});
