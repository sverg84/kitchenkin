import { RecipeCardSkeleton } from "@sverg84/kkds-web/server";
import type { Metadata } from "next";
import { Suspense } from "react";

import { SearchBar } from "@/components/search-bar";
import PublicRecipeList from "@/components/recipe/list/public-recipe-list";

export const metadata: Metadata = {
  title: "Recipes | KitchenKin",
  description: "Browse and search recipes shared on KitchenKin",
};

export default function RecipesPage() {
  return (
    <main className="mx-auto px-4 py-8 max-w-7xl">
      <h1 className="text-3xl font-bold mb-6">Delicious Recipes</h1>
      <Suspense fallback={<div className="mb-8 h-9 rounded-md border" />}>
        <SearchBar className="mb-8" />
      </Suspense>
      <Suspense fallback={<RecipeCardSkeleton count={6} />}>
        <PublicRecipeList />
      </Suspense>
    </main>
  );
}
