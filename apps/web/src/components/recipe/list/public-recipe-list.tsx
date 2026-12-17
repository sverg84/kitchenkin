"use client";

import Link from "next/link";
import { Plus, SearchX, UtensilsCrossed } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  ButtonLink,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@sverg84/kkds-react";

import { useRecipes } from "@/lib/query/hooks/use-recipes";

import { RecipeListShell } from "./recipe-list-shell";

function PublicRecipesEmptyState({
  search,
}: Readonly<{ search: string | null }>) {
  if (search) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle render={<h2 />}>No matching recipes</EmptyTitle>
          <EmptyDescription>
            No recipes match &ldquo;{search}&rdquo;.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <ButtonLink render={<Link href="/" />} variant="outline">
            Clear search
          </ButtonLink>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UtensilsCrossed aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle render={<h2 />}>No recipes yet</EmptyTitle>
        <EmptyDescription>No recipes have been shared yet.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <ButtonLink render={<Link href="/recipe/new" />}>
          <Plus aria-hidden="true" />
          Share the first recipe
        </ButtonLink>
      </EmptyContent>
    </Empty>
  );
}

export default function PublicRecipeList() {
  const searchParams = useSearchParams();
  const search = searchParams.get("search");
  const query = useRecipes(search);

  return (
    <RecipeListShell
      {...query}
      headingLevel={2}
      emptyState={<PublicRecipesEmptyState search={search} />}
    />
  );
}
