"use client";

import { useMyRecipes } from "@/lib/query/hooks/use-recipes";
import type { RecipeCardHeadingLevel } from "@sverg84/kkds-react";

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
