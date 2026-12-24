import { beforeEach, describe, expect, mock, test } from "bun:test";

const RECIPE_ID = "ckrecipe00000000000000001";

const deleteImageInS3 = mock(async (_id: string) => {});
const imageFindUnique = mock(async (): Promise<{ id: string } | null> => ({
  id: "old-hash",
}));
const imageCount = mock(async () => 0);

const calls: string[] = [];
const tx = {
  image: { deleteMany: mock(async () => ({ count: 1 })) },
  recipeIngredient: {
    deleteMany: mock(async (_args: unknown) => {
      calls.push("recipeIngredient.deleteMany");
      return { count: 2 };
    }),
  },
  recipe: {
    update: mock(async (_args: unknown) => {
      calls.push("recipe.update");
      return { id: RECIPE_ID };
    }),
  },
};

mock.module("server-only", () => ({}));
mock.module("@kk/aws", () => ({
  deleteImageInS3,
  detectAllergens: mock(async () => []),
  detectTags: mock(async () => []),
}));
mock.module("@kk/db", () => ({
  prisma: {
    recipe: { findUnique: mock(async () => ({ id: RECIPE_ID })) },
    image: { findUnique: imageFindUnique, count: imageCount },
    $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx),
  },
}));
mock.module("../demo-mode", () => ({ assertWritable: () => {} }));

const { updateRecipeForUser } = await import("./mutations");

const update = (image?: { id: string; src: string } | null) =>
  updateRecipeForUser("user-1", { id: RECIPE_ID, image });

describe("updateRecipeForUser S3 cleanup", () => {
  beforeEach(() => {
    deleteImageInS3.mockReset();
    deleteImageInS3.mockImplementation(async () => {});
    imageFindUnique.mockReset();
    imageFindUnique.mockImplementation(async () => ({ id: "old-hash" }));
    imageCount.mockReset();
    imageCount.mockImplementation(async () => 0);
  });

  test("deletes the old object when the photo is replaced", async () => {
    await update({ id: "new-hash", src: "https://cdn/new-hash.webp" });
    expect(deleteImageInS3).toHaveBeenCalledWith("old-hash");
  });

  test("deletes the old object when the photo is removed", async () => {
    await update(null);
    expect(deleteImageInS3).toHaveBeenCalledWith("old-hash");
  });

  test("keeps the object when the same image is re-sent", async () => {
    await update({ id: "old-hash", src: "https://cdn/old-hash.webp" });
    expect(deleteImageInS3).not.toHaveBeenCalled();
  });

  test("does nothing when image is omitted", async () => {
    await update(undefined);
    expect(imageFindUnique).not.toHaveBeenCalled();
    expect(deleteImageInS3).not.toHaveBeenCalled();
  });

  test("does nothing when the recipe had no photo", async () => {
    imageFindUnique.mockImplementation(async () => null);
    await update(null);
    expect(deleteImageInS3).not.toHaveBeenCalled();
  });

  test("keeps the object while another Image row references the hash", async () => {
    imageCount.mockImplementation(async () => 1);
    await update(null);
    expect(deleteImageInS3).not.toHaveBeenCalled();
  });

  test("does not fail the update when the S3 delete throws", async () => {
    deleteImageInS3.mockImplementation(async () => {
      throw new Error("S3 down");
    });
    const warn = mock(() => {});
    const original = console.warn;
    console.warn = warn;
    try {
      await expect(update(null)).resolves.toEqual({ id: RECIPE_ID });
      expect(warn).toHaveBeenCalled();
    } finally {
      console.warn = original;
    }
  });
});

describe("updateRecipeForUser ingredients", () => {
  beforeEach(() => {
    calls.length = 0;
    tx.recipeIngredient.deleteMany.mockClear();
    tx.recipe.update.mockClear();
  });

  test("deletes the old rows, then creates the new ones numbered in order", async () => {
    const ingredients = [
      {
        section: null,
        name: "steak",
        amount: "1",
        unit: "lb",
        note: null,
        optional: false,
      },
      {
        section: "Sauce",
        name: "parsley",
        amount: null,
        unit: null,
        note: "chopped",
        optional: true,
      },
    ];
    await updateRecipeForUser("user-1", { id: RECIPE_ID, ingredients });

    expect(calls).toEqual(["recipeIngredient.deleteMany", "recipe.update"]);
    expect(tx.recipeIngredient.deleteMany).toHaveBeenCalledWith({
      where: { recipeId: RECIPE_ID },
    });
    const [{ data }] = tx.recipe.update.mock.calls[0] as [
      { data: { ingredients: unknown } },
    ];
    expect(data.ingredients).toEqual({
      create: [
        { ...ingredients[0], position: 0 },
        { ...ingredients[1], position: 1 },
      ],
    });
  });

  test("leaves the rows alone when ingredients aren't sent", async () => {
    await updateRecipeForUser("user-1", { id: RECIPE_ID, title: "New title" });
    expect(tx.recipeIngredient.deleteMany).not.toHaveBeenCalled();
    const [{ data }] = tx.recipe.update.mock.calls[0] as [
      { data: { ingredients: unknown } },
    ];
    expect(data.ingredients).toBeUndefined();
  });
});
