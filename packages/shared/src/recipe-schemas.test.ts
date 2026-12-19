import { describe, expect, test } from "bun:test";

import {
  createRecipeInputSchema,
  findNonContiguousSections,
  formatIngredientLine,
  ingredientAmountPattern,
  ingredientInputSchema,
  ingredientsInputSchema,
  updateRecipeInputSchema,
} from "./recipe-schemas";

const issuesOf = (result: { success: boolean; error?: { issues: unknown[] } }) =>
  (result.error?.issues ?? []) as Array<{ path: PropertyKey[]; message: string }>;

describe("ingredientAmountPattern", () => {
  test.each([
    "2",
    "1/2",
    "2 1/2",
    "1.25",
    ".5",
    "2-3",
    "2 - 3",
    "2–3",
    "2 to 3",
    "1/2-1",
    "1 1/2 to 2",
  ])("accepts %p", (amount: string) => {
    expect(ingredientAmountPattern.test(amount)).toBe(true);
  });

  test.each(["", "a can", "½", "1.255", "2-", "-3", "2 or 3", "2to3", "2 - 3 - 4"])(
    "rejects %p",
    (amount: string) => {
      expect(ingredientAmountPattern.test(amount)).toBe(false);
    },
  );
});

describe("ingredientInputSchema", () => {
  test("trims text, turns blanks into null and defaults optional to false", () => {
    expect(
      ingredientInputSchema.parse({
        section: "  ",
        name: " salt ",
        amount: "",
        unit: "",
        note: " to taste ",
      }),
    ).toEqual({
      section: null,
      name: "salt",
      amount: null,
      unit: null,
      note: "to taste",
      optional: false,
    });
  });

  test("accepts a count with no unit", () => {
    const row = ingredientInputSchema.parse({ name: "large eggs", amount: "3" });
    expect(row).toMatchObject({ amount: "3", unit: null });
  });

  test("accepts ranges", () => {
    for (const amount of ["2-3", "2–3", "2 to 3"]) {
      expect(ingredientInputSchema.parse({ name: "garlic", amount }).amount).toBe(amount);
    }
  });

  test("rejects a unit without an amount", () => {
    const result = ingredientInputSchema.safeParse({ name: "flour", unit: "cup" });
    expect(result.success).toBe(false);
    expect(issuesOf(result)).toEqual([
      expect.objectContaining({
        path: ["unit"],
        message: "Add an amount, or clear the unit.",
      }),
    ]);
  });

  test("rejects an amount in words", () => {
    const result = ingredientInputSchema.safeParse({ name: "tomatoes", amount: "a can" });
    expect(result.success).toBe(false);
    expect(issuesOf(result)[0].path).toEqual(["amount"]);
  });

  test("rejects a blank name and unknown keys", () => {
    expect(ingredientInputSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(ingredientInputSchema.safeParse({ name: "salt", qty: "1" }).success).toBe(false);
  });
});

describe("ingredientsInputSchema", () => {
  const row = (name: string, section?: string | null) => ({ name, section });

  test("needs at least one ingredient", () => {
    const result = ingredientsInputSchema.safeParse([]);
    expect(result.success).toBe(false);
    expect(issuesOf(result)[0].message).toBe("Add at least one ingredient.");
  });

  test("accepts ungrouped rows followed by contiguous sections", () => {
    const rows = ingredientsInputSchema.parse([
      row("flank steak"),
      row("salt"),
      row("parsley", "Chimichurri"),
      row("garlic", "Chimichurri"),
      row("lime", "To serve"),
    ]);
    expect(rows.map((r) => r.section)).toEqual([
      null,
      null,
      "Chimichurri",
      "Chimichurri",
      "To serve",
    ]);
  });

  test("rejects a section that comes back after another started", () => {
    const result = ingredientsInputSchema.safeParse([
      row("flour", "Dough"),
      row("tomatoes", "Sauce"),
      row("yeast", "Dough"),
    ]);
    expect(result.success).toBe(false);
    expect(issuesOf(result)).toEqual([
      expect.objectContaining({
        path: [2, "section"],
        message: 'Keep the ingredients for "Dough" together.',
      }),
    ]);
  });

  test("rejects ungrouped rows after the first section", () => {
    const result = ingredientsInputSchema.safeParse([
      row("flour", "Dough"),
      row("salt"),
    ]);
    expect(result.success).toBe(false);
    expect(issuesOf(result)[0].path).toEqual([1, "section"]);
  });
});

describe("findNonContiguousSections", () => {
  test("lists each row that reopens a closed group", () => {
    expect(
      findNonContiguousSections([
        { section: null },
        { section: "A" },
        { section: "B" },
        { section: "A" },
        { section: "A" },
        { section: null },
        { section: "B" },
      ]),
    ).toEqual([3, 5, 6]);
  });

  test("treats undefined like null", () => {
    expect(findNonContiguousSections([{}, { section: null }, { section: "A" }])).toEqual([]);
  });
});

describe("recipe times and yield", () => {
  const base = {
    title: "Pancakes",
    description: "Fluffy.",
    prepMinutes: "10",
    cookMinutes: 0,
    servings: 4,
    instructions: ["Mix.", "Cook."],
    ingredients: [{ name: "flour", amount: "2", unit: "cup" }],
  };

  test("coerces minutes and allows a 0-minute cook time", () => {
    const recipe = createRecipeInputSchema.parse(base);
    expect(recipe.prepMinutes).toBe(10);
    expect(recipe.cookMinutes).toBe(0);
    expect(recipe.yieldLabel).toBeUndefined();
  });

  test.each([-1, 1.5, 10_081])("rejects %p minutes", (prepMinutes: number) => {
    expect(createRecipeInputSchema.safeParse({ ...base, prepMinutes }).success).toBe(false);
  });

  test("trims the yield label, clears it when blank and caps it at 40 characters", () => {
    expect(createRecipeInputSchema.parse({ ...base, yieldLabel: " 12 pancakes " }).yieldLabel).toBe(
      "12 pancakes",
    );
    expect(createRecipeInputSchema.parse({ ...base, yieldLabel: "  " }).yieldLabel).toBeNull();
    expect(
      createRecipeInputSchema.safeParse({ ...base, yieldLabel: "x".repeat(41) }).success,
    ).toBe(false);
  });

  test("leaves the yield label out of an update that doesn't send it", () => {
    const update = updateRecipeInputSchema.parse({ id: "ckrecipe00000000000000001", title: "New" });
    expect("yieldLabel" in update && update.yieldLabel !== undefined).toBe(false);
  });
});

describe("formatIngredientLine", () => {
  test("joins amount, unit and name", () => {
    expect(formatIngredientLine({ name: "flour", amount: "2", unit: "cup" })).toBe("2 cup flour");
  });

  test("leaves out missing parts", () => {
    expect(formatIngredientLine({ name: "large eggs", amount: "3", unit: null })).toBe(
      "3 large eggs",
    );
    expect(formatIngredientLine({ name: "salt", amount: null, unit: null, note: "to taste" })).toBe(
      "salt, to taste",
    );
  });

  test("appends the note and (optional)", () => {
    expect(
      formatIngredientLine({
        name: "cilantro",
        amount: "1/4",
        unit: "cup",
        note: "chopped",
        optional: true,
      }),
    ).toBe("1/4 cup cilantro, chopped (optional)");
  });

  test("ignores blank parts", () => {
    expect(formatIngredientLine({ name: "salt", amount: " ", unit: "", note: "  " })).toBe("salt");
  });
});
