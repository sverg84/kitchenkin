import { z } from "zod";

import { allergenSchema } from "../allergens";
import { recipeTagSchema } from "../tags";
import { connectionSchema } from "./pagination";

export const imageDtoSchema = z.object({
  src: z.string(),
});

export type ImageDTO = z.infer<typeof imageDtoSchema>;

export const authorDtoSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
});

export type AuthorDTO = z.infer<typeof authorDtoSchema>;

/** One ingredient row. `ingredients` arrays are in display order. */
export const ingredientDtoSchema = z.object({
  id: z.string(),
  /** Group heading; `null` for rows before the first heading. A section's rows are consecutive. */
  section: z.string().nullable(),
  name: z.string(),
  /** As written: "2", "1/2", "2 1/2", "1.25", or a range like "2-3". */
  amount: z.string().nullable(),
  unit: z.string().nullable(),
  note: z.string().nullable(),
  optional: z.boolean(),
});

export type IngredientDTO = z.infer<typeof ingredientDtoSchema>;

/** Full recipe shape for detail views and list cards. */
export const recipeDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  prepMinutes: z.number().int(),
  /** 0 means no cooking. */
  cookMinutes: z.number().int(),
  servings: z.number().int(),
  /** What the recipe makes, e.g. "24 cookies"; `null` when not set. */
  yieldLabel: z.string().nullable(),
  instructions: z.array(z.string()),
  tags: z.array(recipeTagSchema),
  image: imageDtoSchema.nullable().optional(),
  author: authorDtoSchema,
  ingredients: z.array(ingredientDtoSchema),
  allergens: z.array(allergenSchema),
  /** True when the current viewer has favorited this recipe; always false when anonymous. */
  isFavorited: z.boolean(),
});

export type RecipeDTO = z.infer<typeof recipeDtoSchema>;

/** List card subset — same fields, all required in schema for stable API responses. */
export const recipeListItemDtoSchema = recipeDtoSchema.pick({
  id: true,
  title: true,
  description: true,
  prepMinutes: true,
  cookMinutes: true,
  yieldLabel: true,
  tags: true,
  image: true,
  isFavorited: true,
});

export type RecipeListItemDTO = z.infer<typeof recipeListItemDtoSchema>;

export const recipeConnectionSchema = connectionSchema(recipeDtoSchema);
export type RecipeConnection = z.infer<typeof recipeConnectionSchema>;

export const recipesListQuerySchema = z.object({
  first: z.coerce.number().int().min(1).max(100).default(24),
  after: z.string().optional(),
  search: z.string().optional(),
});

export type RecipesListQuery = z.infer<typeof recipesListQuerySchema>;

export const setFavoriteBodySchema = z.object({
  favorited: z.boolean(),
});

export type SetFavoriteBody = z.infer<typeof setFavoriteBodySchema>;

export const setFavoriteResponseSchema = z.object({
  favorited: z.boolean(),
});

export type SetFavoriteResponse = z.infer<typeof setFavoriteResponseSchema>;
