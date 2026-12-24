import { describe, expect, it } from "bun:test";
import { ApiRequestError } from "@kk/shared";

import { draftRecipeFromPhoto, uploadRecipeImage } from "./uploads";
import { fakeApiClient } from "./test-utils";

const body = new FormData();

describe("draftRecipeFromPhoto", () => {
  it("returns a valid draft", async () => {
    const draft = {
      title: "Soup",
      description: "",
      servings: 2,
      prepMinutes: 5,
      cookMinutes: null,
      tags: [],
      ingredients: [
        { name: "leek", amount: "1", unit: "", note: "", optional: false },
      ],
      instructions: ["Simmer."],
    };
    const { client } = fakeApiClient({
      "POST /api/recipe-drafts": () => ({ draft }),
    });
    expect((await draftRecipeFromPhoto(client, body)).title).toBe("Soup");
  });

  it("passes on the server's message", async () => {
    const { client } = fakeApiClient({
      "POST /api/recipe-drafts": () => {
        throw new ApiRequestError(
          "That photo doesn't look like food.",
          422,
          "NOT_FOOD",
        );
      },
    });
    await expect(draftRecipeFromPhoto(client, body)).rejects.toThrow(
      "That photo doesn't look like food.",
    );
  });

  it("explains a failure without a message, and a malformed draft", async () => {
    const failing = fakeApiClient({
      "POST /api/recipe-drafts": () => {
        throw new ApiRequestError("Request failed (502)", 502);
      },
    });
    await expect(draftRecipeFromPhoto(failing.client, body)).rejects.toThrow(
      "Couldn't read the photo (502). Try again.",
    );
    const malformed = fakeApiClient({
      "POST /api/recipe-drafts": () => ({ draft: { title: 1 } }),
    });
    await expect(draftRecipeFromPhoto(malformed.client, body)).rejects.toThrow(
      /fill in the recipe yourself/,
    );
  });

  it("says when KitchenKin is unreachable", async () => {
    const { client } = fakeApiClient({
      "POST /api/recipe-drafts": () => {
        throw new TypeError("Network request failed");
      },
    });
    await expect(draftRecipeFromPhoto(client, body)).rejects.toThrow(
      /Couldn't reach KitchenKin/,
    );
  });
});

describe("uploadRecipeImage", () => {
  it("keeps 400 messages and summarises other failures", async () => {
    const bad = fakeApiClient({
      "POST /api/image-upload": () => {
        throw new ApiRequestError(
          "File must be an image of type: image/png",
          400,
        );
      },
    });
    await expect(uploadRecipeImage(bad.client, body)).rejects.toThrow(
      "File must be an image of type: image/png",
    );
    const down = fakeApiClient({
      "POST /api/image-upload": () => {
        throw new ApiRequestError("Request failed (500)", 500);
      },
    });
    await expect(uploadRecipeImage(down.client, body)).rejects.toThrow(
      "Photo upload failed (500). Try again.",
    );
  });
});
