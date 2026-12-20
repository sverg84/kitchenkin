"use client";

import { useFavoriteRecipes } from "@kk/client";
import type { RecipeCardHeadingLevel } from "@sverg84/kkds-web";

import { RecipeListShell } from "./recipe-list-shell";

interface FavoritesRecipeListProps {
  emptyState?: React.ReactElement;
  headingLevel: RecipeCardHeadingLevel;
}

export default function FavoritesRecipeList({
  emptyState,
  headingLevel,
}: Readonly<FavoritesRecipeListProps>) {
  const query = useFavoriteRecipes();

  return (
    <RecipeListShell
      {...query}
      emptyState={emptyState}
      headingLevel={headingLevel}
    />
  );
}
