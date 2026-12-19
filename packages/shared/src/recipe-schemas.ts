import { z } from "zod";

import { recipeTagsInputSchema } from "./tags";

/** Longest prep or cook time a recipe can have: one week, in minutes. */
export const RECIPE_MAX_MINUTES = 10_080;

/** Longest yield label ("24 cookies", "1 loaf"). */
export const RECIPE_YIELD_LABEL_MAX_LENGTH = 40;

// One quantity: a whole number ("2"), a fraction ("1/2"), a mixed number
// ("2 1/2"), or a decimal with up to 2 places ("1.25", ".5").
const quantity = String.raw`(?:\d+(?: \d+\/\d+)?|\d+\/\d+|\d*\.\d{1,2})`;

/**
 * Ingredient amount: one quantity, or a range of two joined by "-", "–" or
 * "to" ("2-3", "2–3", "2 to 3", "1/2 - 1").
 */
export const ingredientAmountPattern = new RegExp(
  String.raw`^${quantity}(?:\s*[-–]\s*${quantity}|\s+to\s+${quantity})?$`,
);

/** Units offered as autocomplete on each ingredient row, and suggested to the photo-draft model. */
export const INGREDIENT_UNIT_OPTIONS = [
  // Capacity
  "cup",
  "fl oz",
  "L",
  "mL",
  "tbsp",
  "tsp",
  // Mass
  "g",
  "kg",
  "mg",
  "oz",
  "lb",
] as const;

/** Trimmed text where blank or missing becomes `null`. */
const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value || null);

/**
 * One ingredient row's fields, without the row-level rules of
 * {@link ingredientInputSchema}. For building other row shapes (such as the
 * form's editor items) that add their own refinements.
 */
export const ingredientFieldsSchema = z.strictObject({
  /** Group heading ("For the sauce"); `null` for rows before the first heading. */
  section: optionalText,
  name: z.string().trim().nonempty("Enter an ingredient."),
  /** As written, so "1/3" comes back as "1/3": a quantity or a range. */
  amount: optionalText.refine(
    (value) => value === null || ingredientAmountPattern.test(value),
    "Use a number, fraction or decimal (2, 1/2, 1 1/2, 0.25), or a range like 2-3.",
  ),
  unit: optionalText,
  /** "finely chopped", "to taste". */
  note: optionalText,
  optional: z.boolean().default(false),
});

/** One ingredient row. A unit needs an amount ("cup" alone means nothing). */
export const ingredientInputSchema = ingredientFieldsSchema.superRefine(
  (row, ctx) => {
    if (row.unit !== null && row.amount === null) {
      ctx.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Add an amount, or clear the unit.",
      });
    }
  },
);

/**
 * Index of each row whose section was already closed by an earlier one:
 * rows of one section must be consecutive, and ungrouped rows (`null`) come
 * before the first section.
 */
export function findNonContiguousSections(
  rows: ReadonlyArray<{ section?: string | null }>,
): number[] {
  const closed = new Set<string | null>();
  const bad: number[] = [];
  // The list starts in the ungrouped group, so it closes as soon as a section starts.
  let current: string | null = null;
  rows.forEach((row, index) => {
    const section = row.section ?? null;
    if (section === current) return;
    closed.add(current);
    if (closed.has(section)) bad.push(index);
    current = section;
  });
  return bad;
}

/** A recipe's ingredient rows, in display order (the array index is the position). */
export const ingredientsInputSchema = ingredientInputSchema
  .array()
  .min(1, "Add at least one ingredient.")
  .superRefine((rows, ctx) => {
    for (const index of findNonContiguousSections(rows)) {
      const section = rows[index].section;
      ctx.addIssue({
        code: "custom",
        path: [index, "section"],
        message:
          section === null
            ? "Ingredients without a section go before the first section."
            : `Keep the ingredients for "${section}" together.`,
      });
    }
  });

/**
 * One ingredient as a single line of text, for model prompts and plain-text
 * output: "2 cup flour, sifted (optional)". Missing parts are left out.
 */
export function formatIngredientLine(ingredient: {
  name: string;
  amount?: string | null;
  unit?: string | null;
  note?: string | null;
  optional?: boolean | null;
}): string {
  const main = [ingredient.amount, ingredient.unit, ingredient.name]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  const note = ingredient.note?.trim();
  return `${main}${note ? `, ${note}` : ""}${ingredient.optional ? " (optional)" : ""}`;
}

const minutesSchema = z.coerce
  .number()
  .int("Use whole minutes.")
  .min(0, "Can't be negative.")
  .max(RECIPE_MAX_MINUTES, "Must be at most a week (10080 minutes).");

/**
 * Client-side image payload captured by the recipe form: a base64-encoded
 * blob plus filename/MIME type. The client uploads this to
 * `/api/image-upload` on web, which returns a {@link ImageInput}.
 */
export const clientImageInputSchema = z.strictObject({
  encoded: z.base64().nonempty(),
  fileName: z.string().nonempty(),
  fileType: z.string().nonempty(),
});

/**
 * Persisted image reference attached to a recipe — the id (S3/CloudFront
 * key) and src URL returned by `/api/image-upload`. This is what the
 * server-side recipe create/update server actions receive after the
 * client has finished the upload step.
 */
export const imageInputSchema = z.strictObject({
  id: z.string().nonempty(),
  src: z.string().nonempty(),
});

/**
 * Common recipe fields shared by create and update flows on the server.
 * `image` here is the persisted {@link imageInputSchema} (post-upload).
 */
export const recipeInputBaseSchema = z.strictObject({
  title: z.string().trim().nonempty(),
  description: z.string().trim().nonempty(),
  prepMinutes: minutesSchema,
  /** 0 means no cooking. */
  cookMinutes: minutesSchema,
  servings: z.coerce.number().int().gt(0),
  /**
   * What the recipe makes ("24 cookies"). Omit to leave it unchanged on
   * update; blank or `null` clears it.
   */
  yieldLabel: z
    .string()
    .trim()
    .max(RECIPE_YIELD_LABEL_MAX_LENGTH)
    .nullish()
    .transform((value) => (value === "" ? null : value)),
  tags: recipeTagsInputSchema,
  instructions: z.array(z.string().trim().nonempty()),
  image: imageInputSchema.optional(),
  ingredients: ingredientsInputSchema,
});

/** Server-action payload for creating a recipe (no `type` discriminator). */
export const createRecipeInputSchema = recipeInputBaseSchema.extend({
  tags: recipeTagsInputSchema.default([]),
});


/**
 * Server-action / REST payload for updating a recipe.
 * Fields are partial so dirty-field form submits and mobile PATCH work;
 * `id` is always required. `image: null` removes the recipe's photo.
 */
export const updateRecipeInputSchema = recipeInputBaseSchema.partial().extend({
  id: z.string().cuid(),
  /** Omit to keep the current image; `null` removes it. */
  image: imageInputSchema.nullable().optional(),
});

// --- Client-form schemas (image is the raw base64 upload payload) ---

const recipeFormBaseSchema = recipeInputBaseSchema.extend({
  image: clientImageInputSchema.optional(),
});

const createRecipeFormSchema = recipeFormBaseSchema.extend({
  type: z.literal("create"),
});

const updateRecipeFormSchema = recipeFormBaseSchema.extend({
  type: z.literal("update"),
  id: z.string().cuid(),
});

/**
 * Discriminated union for react-hook-form (and equivalent client form
 * libraries). The form holds {@link clientImageInputSchema}-shaped data
 * until the client uploads the image, then replaces it with an
 * {@link imageInputSchema} for the server-action call.
 */
export const recipeFormSchema = z.discriminatedUnion("type", [
  createRecipeFormSchema,
  updateRecipeFormSchema,
]);

export type IngredientInput = z.infer<typeof ingredientInputSchema>;
export type ClientImageInput = z.infer<typeof clientImageInputSchema>;
export type ImageInput = z.infer<typeof imageInputSchema>;
export type CreateRecipeInput = z.infer<typeof createRecipeInputSchema>;
export type UpdateRecipeInput = z.infer<typeof updateRecipeInputSchema>;
export type RecipeFormData = z.infer<typeof recipeFormSchema>;
