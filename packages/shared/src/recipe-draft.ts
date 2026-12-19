import { z } from "zod";

import { RECIPE_MAX_MINUTES, ingredientAmountPattern } from "./recipe-schemas";
import { recipeTagSchema, type RecipeTagLabel } from "./tags";

/** Servings the model is asked to size ingredient amounts for. */
export const RECIPE_DRAFT_SERVINGS = 4;

const MAX_SERVINGS = 100;

/**
 * The JSON object the vision model is asked to return for a meal photo.
 *
 * Used only to build {@link recipeDraftJsonSchema} for Bedrock structured
 * outputs. Plain types only (no lengths, bounds or regexes): format rules are
 * enforced afterwards by {@link recipeDraftResponseSchema}.
 */
export const recipeDraftModelSchema = z.strictObject({
  isFood: z.boolean(),
  title: z.string(),
  description: z.string(),
  servings: z.number(),
  prepMinutes: z.number(),
  cookMinutes: z.number(),
  ingredients: z.array(
    z.strictObject({
      name: z.string(),
      amount: z.string(),
      unit: z.string(),
      note: z.string(),
      optional: z.boolean(),
    }),
  ),
  instructions: z.array(z.string()),
  tags: z.array(recipeTagSchema),
});

/** JSON Schema for `output_config.format` on the Bedrock request. */
export const recipeDraftJsonSchema: Record<string, unknown> = (() => {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(
    recipeDraftModelSchema,
  ) as Record<string, unknown>;
  return schema;
})();

/**
 * A recipe draft in the recipe form's own shape. Ingredient `amount`,
 * `unit` and `note` may be empty strings ("salt", "to taste" has no amount),
 * and an amount that didn't fit the format is also "". A time is `null` when
 * the model gave no usable number. The form flags those for the user to fill
 * in rather than saving a guess. Photo drafts have no sections.
 */
export const recipeDraftSchema = z.strictObject({
  title: z.string(),
  description: z.string(),
  servings: z.number().int().min(1).max(MAX_SERVINGS),
  prepMinutes: z.number().int().min(0).max(RECIPE_MAX_MINUTES).nullable(),
  cookMinutes: z.number().int().min(0).max(RECIPE_MAX_MINUTES).nullable(),
  ingredients: z.array(
    z.strictObject({
      name: z.string(),
      amount: z.string(),
      unit: z.string(),
      note: z.string(),
      optional: z.boolean(),
    }),
  ),
  instructions: z.array(z.string()),
  tags: z.array(recipeTagSchema),
});

export type RecipeDraft = z.infer<typeof recipeDraftSchema>;

export type RecipeDraftResult =
  | { isFood: true; draft: RecipeDraft }
  | { isFood: false };

const text = z
  .string()
  .catch("")
  .transform((value) => value.trim());

/** Whole minutes, or `null` when the model gave no usable number. */
function toMinutes(value: number | null): number | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  const minutes = Math.round(value);
  return minutes <= RECIPE_MAX_MINUTES ? minutes : null;
}

function toServings(value: number | null): number {
  if (value === null || !Number.isFinite(value)) return RECIPE_DRAFT_SERVINGS;
  return Math.min(MAX_SERVINGS, Math.max(1, Math.round(value)));
}

function toTags(tags: unknown[]): RecipeTagLabel[] {
  const out = new Set<RecipeTagLabel>();
  for (const tag of tags) {
    const parsed = recipeTagSchema.safeParse(tag);
    if (parsed.success) out.add(parsed.data);
  }
  return [...out].sort((a, b) => a.localeCompare(b));
}

/**
 * Parses the vision model's JSON into form values. Model output is untrusted:
 * only `isFood` is required, every other field falls back to empty, unknown
 * tags are dropped, an amount that doesn't fit the form's format becomes ""
 * and a negative or missing time becomes `null`, so the form asks the user
 * for them.
 */
export const recipeDraftResponseSchema = z
  .object({
    isFood: z.boolean(),
    title: text,
    description: text,
    servings: z.number().nullable().catch(null),
    prepMinutes: z.number().nullable().catch(null),
    cookMinutes: z.number().nullable().catch(null),
    ingredients: z
      .array(
        z.object({
          name: text,
          amount: text,
          unit: text,
          note: text,
          optional: z.boolean().catch(false),
        }),
      )
      .catch([]),
    instructions: z.array(text).catch([]),
    tags: z.array(z.unknown()).catch([]),
  })
  .transform((raw): RecipeDraftResult => {
    if (!raw.isFood) return { isFood: false };
    return {
      isFood: true,
      draft: {
        title: raw.title,
        description: raw.description,
        servings: toServings(raw.servings),
        prepMinutes: toMinutes(raw.prepMinutes),
        cookMinutes: toMinutes(raw.cookMinutes),
        ingredients: raw.ingredients
          .filter((ingredient) => ingredient.name)
          .map(({ name, amount, unit, note, optional }) => ({
            name,
            amount: amount && ingredientAmountPattern.test(amount) ? amount : "",
            unit,
            note,
            optional,
          })),
        instructions: raw.instructions.filter(Boolean),
        tags: toTags(raw.tags),
      },
    };
  });
