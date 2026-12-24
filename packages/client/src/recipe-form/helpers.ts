import type { FieldError } from "react-hook-form";
import type { z } from "zod";
import {
  RECIPE_TAG_LABELS,
  formatRecipeTagLabel,
  type recipeFormSchema,
  type IngredientFormEntry,
  type RecipeDTO,
  type RecipeDraft,
} from "@kk/shared";
import { toIngredientEditorEntries } from "@sverg84/kkds-common";

/** The form's values as react-hook-form holds them (before the schema transforms them). */
export type RecipeFormValues = z.input<typeof recipeFormSchema>;

/** Uploads go through a Vercel Function, whose request body limit is 4.5 MB. */
export const RECIPE_IMAGE_MAX_MB = 4;

export const DEFAULT_SERVINGS = 4;

/** Tag chips for TagPicker, on both platforms. */
export const RECIPE_TAG_OPTIONS = RECIPE_TAG_LABELS.map((tag) => ({
  value: tag,
  label: formatRecipeTagLabel(tag),
}));

/** Labels and help for the minute fields. */
export const MINUTE_FIELDS = [
  { name: "prepMinutes", label: "Prep time", description: "In minutes." },
  {
    name: "cookMinutes",
    label: "Cook time",
    description: "In minutes. Enter 0 if there's no cooking.",
  },
] as const;

export const INGREDIENTS_DESCRIPTION =
  "Amounts can be whole numbers, fractions (1/2), mixed numbers (2 1/2), decimals or ranges (2-3). Leave the amount empty for things like salt to taste.";

export const TAGS_DESCRIPTION =
  "Optional. Leave empty and KitchenKin will suggest tags when you save.";

/** Plain-language messages for the shared schema's generic Zod errors. */
const FIELD_MESSAGES: Record<string, string> = {
  title: "Enter a title.",
  description: "Enter a short description.",
};

/** A field's message for people: the plain-language one where Zod's is generic. */
export function fieldMessage(
  name: string,
  error: FieldError | undefined,
): string | undefined {
  if (!error) return undefined;
  return FIELD_MESSAGES[name] ?? error.message;
}

/** A new, empty ingredient row. */
export const emptyIngredient = (): RecipeDraft["ingredients"][number] => ({
  name: "",
  amount: "",
  unit: "",
  note: "",
  optional: false,
});

/**
 * A recipe's stored ingredients as editor rows: a section row before each
 * run of rows that share a section, and blank strings for missing parts.
 */
export function toFormIngredients(
  ingredients: RecipeDTO["ingredients"],
): IngredientFormEntry[] {
  const rows = ingredients.map(
    ({ section, name, amount, unit, note, optional }) => ({
      section,
      name,
      amount: amount ?? "",
      unit: unit ?? "",
      note: note ?? "",
      optional,
    }),
  );
  // Rows have no `id` or `section` left, so they match the form schema.
  return toIngredientEditorEntries(rows) as IngredientFormEntry[];
}

/** The form's starting values for a new recipe or an existing one. */
export function recipeFormDefaults(
  type: "create" | "update",
  initialRecipe: RecipeDTO | undefined,
) {
  return {
    type,
    ...(type === "update" ? { id: initialRecipe?.id } : null),
    image: undefined,
    tags: initialRecipe?.tags ?? [],
    title: initialRecipe?.title ?? "",
    description: initialRecipe?.description ?? "",
    prepMinutes: initialRecipe?.prepMinutes ?? "",
    cookMinutes: initialRecipe?.cookMinutes ?? "",
    servings: initialRecipe?.servings ?? DEFAULT_SERVINGS,
    yieldLabel: initialRecipe?.yieldLabel ?? "",
    instructions: initialRecipe?.instructions.length
      ? initialRecipe.instructions
      : [""],
    // Editor rows, section headings included. Rows need no id, so the form
    // holds exactly what the schema accepts.
    ingredients: initialRecipe?.ingredients.length
      ? toFormIngredients(initialRecipe.ingredients)
      : [emptyIngredient()],
  } as RecipeFormValues;
}

/** True when a react-hook-form dirtyFields entry has any dirty leaf. */
export function isDirtyEntry(entry: unknown): boolean {
  if (typeof entry === "boolean") return entry;
  if (Array.isArray(entry)) return entry.some(isDirtyEntry);
  if (entry && typeof entry === "object") {
    return Object.values(entry).some(isDirtyEntry);
  }
  return false;
}

/** Form fields a photo draft fills in, in the order they're set. */
export const DRAFT_FIELDS = [
  "title",
  "description",
  "servings",
  "prepMinutes",
  "cookMinutes",
  "tags",
  "ingredients",
  "instructions",
] as const satisfies readonly (keyof RecipeDraft)[];

export type DraftField = (typeof DRAFT_FIELDS)[number];

/** A draft's values with at least one ingredient and one step row, for the editors. */
export function draftFormValues(draft: RecipeDraft): RecipeDraft {
  return {
    ...draft,
    ingredients: draft.ingredients.length
      ? draft.ingredients
      : [emptyIngredient()],
    instructions: draft.instructions.length ? draft.instructions : [""],
  };
}

/** Sorted, so the saved tags don't depend on the order they were picked. */
export function sortTags<T extends string>(tags: readonly T[]): T[] {
  return [...tags].sort((a, b) => a.localeCompare(b));
}
