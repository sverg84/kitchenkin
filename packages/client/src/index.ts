/**
 * @kk/client — data and form logic shared by apps/web (Next.js) and
 * apps/mobile (Expo). React, TanStack Query and react-hook-form only: no DOM,
 * Next.js or React Native imports, so both apps run the same code.
 */
export {
  KkClientProvider,
  useKkClient,
  type FavoriteChange,
  type KkClientConfig,
} from "./context";
export {
  RECIPE_PAGE_SIZE,
  flattenRecipePages,
  patchRecipeFavoritedInCaches,
  useCreateRecipe,
  useDeleteRecipe,
  useFavoriteRecipes,
  useMyRecipes,
  useRecipe,
  useRecipes,
  useSetFavorite,
  useUpdateRecipe,
} from "./recipes";
export {
  blobImageFormData,
  draftRecipeFromPhoto,
  uploadRecipeImage,
  type ImageFormDataBuilder,
} from "./uploads";
export * from "./recipe-form/helpers";
export {
  useRecipeForm,
  type RecipeFormController,
  type RecipeImageTicket,
  type RecipeSaveResult,
  type UseRecipeFormOptions,
} from "./recipe-form/use-recipe-form";
