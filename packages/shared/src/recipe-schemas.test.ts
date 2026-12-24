import { describe, expect, test } from "bun:test";

import {
  createRecipeInputSchema,
  findNonContiguousSections,
  formatIngredientLine,
  ingredientAmountPattern,
  ingredientInputSchema,
  ingredientFormEntriesSchema,
  ingredientsInputSchema,
  recipeFormSchema,
  updateRecipeInputSchema,
} from "./recipe-schemas";

const issuesOf = (result: {
  success: boolean;
  error?: { issues: unknown[] };
}) =>
  (result.error?.issues ?? []) as Array<{
    path: PropertyKey[];
    message: string;
  }>;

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

  test.each([
    "",
    "a can",
    "½",
    "1.255",
    "2-",
    "-3",
    "2 or 3",
    "2to3",
    "2 - 3 - 4",
  ])("rejects %p", (amount: string) => {
    expect(ingredientAmountPattern.test(amount)).toBe(false);
  });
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
    const row = ingredientInputSchema.parse({
      name: "large eggs",
      amount: "3",
    });
    expect(row).toMatchObject({ amount: "3", unit: null });
  });

  test("accepts ranges", () => {
    for (const amount of ["2-3", "2–3", "2 to 3"]) {
      expect(
        ingredientInputSchema.parse({ name: "garlic", amount }).amount,
      ).toBe(amount);
    }
  });

  test("rejects a unit without an amount", () => {
    const result = ingredientInputSchema.safeParse({
      name: "flour",
      unit: "cup",
    });
    expect(result.success).toBe(false);
    expect(issuesOf(result)).toEqual([
      expect.objectContaining({
        path: ["unit"],
        message: "Add an amount, or clear the unit.",
      }),
    ]);
  });

  test("rejects an amount in words", () => {
    const result = ingredientInputSchema.safeParse({
      name: "tomatoes",
      amount: "a can",
    });
    expect(result.success).toBe(false);
    expect(issuesOf(result)[0].path).toEqual(["amount"]);
  });

  test("rejects a blank name and unknown keys", () => {
    expect(ingredientInputSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(
      ingredientInputSchema.safeParse({ name: "salt", qty: "1" }).success,
    ).toBe(false);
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
    expect(
      findNonContiguousSections([{}, { section: null }, { section: "A" }]),
    ).toEqual([]);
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
    expect(
      createRecipeInputSchema.safeParse({ ...base, prepMinutes }).success,
    ).toBe(false);
  });

  // Each case is wrapped in an array, so `[]` reaches the test as a value.
  test.each([[null], [""], ["  "], [false], [true], [[]], ["soon"]])(
    "rejects %p instead of coercing it to a number of minutes",
    (prepMinutes: unknown) => {
      expect(
        issuesOf(createRecipeInputSchema.safeParse({ ...base, prepMinutes })),
      ).toEqual([
        expect.objectContaining({
          path: ["prepMinutes"],
          message: "Enter a whole number of minutes.",
        }),
      ]);
    },
  );

  test("trims the yield label, clears it when blank and caps it at 40 characters", () => {
    expect(
      createRecipeInputSchema.parse({ ...base, yieldLabel: " 12 pancakes " })
        .yieldLabel,
    ).toBe("12 pancakes");
    expect(
      createRecipeInputSchema.parse({ ...base, yieldLabel: "  " }).yieldLabel,
    ).toBeNull();
    expect(
      createRecipeInputSchema.safeParse({ ...base, yieldLabel: "x".repeat(41) })
        .success,
    ).toBe(false);
  });

  test("leaves the yield label out of an update that doesn't send it", () => {
    const update = updateRecipeInputSchema.parse({
      id: "ckrecipe00000000000000001",
      title: "New",
    });
    expect("yieldLabel" in update && update.yieldLabel !== undefined).toBe(
      false,
    );
  });
});

describe("ingredientFormEntriesSchema", () => {
  const flour = { name: "flour", amount: "2", unit: "cup" };
  const salt = { name: "salt", amount: "", unit: "", note: "to taste" };

  test("accepts ingredients with section rows between them", () => {
    const entries = ingredientFormEntriesSchema.parse([
      flour,
      { kind: "section", title: " For the sauce " },
      salt,
    ]);
    expect(entries[1]).toEqual({ kind: "section", title: "For the sauce" });
    expect(entries[2]).toMatchObject({
      name: "salt",
      amount: null,
      unit: null,
      note: "to taste",
    });
  });

  test("puts row errors on the field they're about", () => {
    const result = ingredientFormEntriesSchema.safeParse([
      { kind: "section", title: "  " },
      { name: "", amount: "", unit: "cup" },
    ]);
    const paths = issuesOf(result).map((issue) => issue.path.join("."));
    expect(paths).toContain("0.title");
    expect(paths).toContain("1.name");
    expect(paths).toContain("1.unit");
  });

  test("rejects a section with no ingredients under it", () => {
    const result = ingredientFormEntriesSchema.safeParse([
      flour,
      { kind: "section", title: "For the sauce" },
      { kind: "section", title: "For the topping" },
      salt,
    ]);
    expect(issuesOf(result)).toEqual([
      expect.objectContaining({
        path: [1, "title"],
        message: "Add an ingredient to this section, or remove it.",
      }),
    ]);
  });

  test("rejects two sections with the same name", () => {
    const result = ingredientFormEntriesSchema.safeParse([
      { kind: "section", title: "Sauce" },
      flour,
      { kind: "section", title: "Sauce " },
      salt,
    ]);
    expect(issuesOf(result)).toEqual([
      expect.objectContaining({ path: [2, "title"] }),
    ]);
  });

  test("needs at least one ingredient", () => {
    expect(ingredientFormEntriesSchema.safeParse([]).success).toBe(false);
    expect(
      ingredientFormEntriesSchema.safeParse([
        { kind: "section", title: "Sauce" },
      ]).success,
    ).toBe(false);
  });

  test("rejects a stored row's section field", () => {
    expect(
      ingredientFormEntriesSchema.safeParse([{ ...flour, section: "Sauce" }])
        .success,
    ).toBe(false);
  });
});

describe("recipeFormSchema minutes", () => {
  const form = {
    type: "create",
    title: "Pancakes",
    description: "Fluffy.",
    prepMinutes: "10",
    cookMinutes: 0,
    servings: 4,
    tags: [],
    instructions: ["Mix."],
    ingredients: [{ name: "flour", amount: "2", unit: "cup" }],
  };

  test("takes the text of a number input, and 0", () => {
    const parsed = recipeFormSchema.parse(form);
    expect(parsed.prepMinutes).toBe(10);
    expect(parsed.cookMinutes).toBe(0);
  });

  test.each(["", "  ", null])(
    "asks for minutes when the field is %p",
    (prepMinutes) => {
      expect(
        issuesOf(recipeFormSchema.safeParse({ ...form, prepMinutes })),
      ).toEqual([
        expect.objectContaining({
          path: ["prepMinutes"],
          message: "Enter minutes, or 0 for none.",
        }),
      ]);
    },
  );

  test("says what's wrong with text that isn't a number", () => {
    expect(
      issuesOf(recipeFormSchema.safeParse({ ...form, cookMinutes: "soon" })),
    ).toEqual([
      expect.objectContaining({
        path: ["cookMinutes"],
        message: "Enter a whole number of minutes.",
      }),
    ]);
  });
});

describe("formatIngredientLine", () => {
  test("joins amount, unit and name", () => {
    expect(
      formatIngredientLine({ name: "flour", amount: "2", unit: "cup" }),
    ).toBe("2 cup flour");
  });

  test("leaves out missing parts", () => {
    expect(
      formatIngredientLine({ name: "large eggs", amount: "3", unit: null }),
    ).toBe("3 large eggs");
    expect(
      formatIngredientLine({
        name: "salt",
        amount: null,
        unit: null,
        note: "to taste",
      }),
    ).toBe("salt, to taste");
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
    expect(
      formatIngredientLine({ name: "salt", amount: " ", unit: "", note: "  " }),
    ).toBe("salt");
  });
});
