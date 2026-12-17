"use client";

import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import {
  LoadMore,
  RecipeCardSkeleton,
  type RecipeCardHeadingLevel,
} from "@sverg84/kkds-react";
import type { RecipeConnection } from "@kk/shared";

import { RecipeCard } from "./recipe-card";

type RecipeInfiniteQueryResult = Pick<
  UseInfiniteQueryResult<InfiniteData<RecipeConnection>>,
  "data" | "fetchNextPage" | "hasNextPage" | "isFetchingNextPage" | "isLoading"
>;

interface RecipeListShellProps extends RecipeInfiniteQueryResult {
  emptyState?: React.ReactElement;
  /** Heading level of each card title; match the page outline. */
  headingLevel: RecipeCardHeadingLevel;
}

export function RecipeListShell({
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isLoading,
  emptyState,
  headingLevel,
}: Readonly<RecipeListShellProps>) {
  if (isLoading) {
    return <RecipeCardSkeleton count={6} />;
  }

  const pages = data?.pages ?? [];
  const recipes = pages.flatMap((page) => page.edges.map((edge) => edge.node));
  const exists = pages[0]?.exists ?? false;

  if (!exists) {
    return emptyState ?? null;
  }

  // Announce each page after the first; LoadMore owns the live region.
  const lastPageSize = pages.at(-1)?.edges.length ?? 0;
  const statusMessage =
    pages.length > 1
      ? `Loaded ${lastPageSize} more ${lastPageSize === 1 ? "recipe" : "recipes"}`
      : undefined;

  return (
    <>
      <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {recipes.map((recipe) => (
          <li key={recipe.id}>
            <RecipeCard recipe={recipe} headingLevel={headingLevel} />
          </li>
        ))}
      </ul>
      <LoadMore
        className="mt-6"
        autoLoad={true}
        hasMore={Boolean(hasNextPage)}
        loading={isFetchingNextPage}
        onLoadMore={() => {
          if (hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
        statusMessage={statusMessage}
        endMessage={pages.length > 1 ? "You've seen every recipe" : undefined}
      />
    </>
  );
}
