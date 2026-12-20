"use client";

import { useMyRecipes } from "@kk/client";
import type { RecipeCardHeadingLevel } from "@sverg84/kkds-web";

import { RecipeListShell } from "./recipe-list-shell";

interface MyRecipesListProps {
  emptyState?: React.ReactElement;
  headingLevel: RecipeCardHeadingLevel;
}

export default function MyRecipesList({
  emptyState,
  headingLevel,
}: Readonly<MyRecipesListProps>) {
  const query = useMyRecipes();

  return (
    <RecipeListShell
      {...query}
      emptyState={emptyState}
      headingLevel={headingLevel}
    />
  );
}
