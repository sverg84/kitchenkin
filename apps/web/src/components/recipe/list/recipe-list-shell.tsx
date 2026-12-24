"use client";

import type {
  InfiniteData,
  UseInfiniteQueryResult,
} from "@tanstack/react-query";
import { RotateCw, TriangleAlert } from "lucide-react";
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  LoadMore,
  RecipeCardSkeleton,
  type RecipeCardHeadingLevel,
} from "@sverg84/kkds-web";
import type { RecipeConnection } from "@kk/shared";

import { RecipeCard } from "./recipe-card";

type RecipeInfiniteQueryResult = Pick<
  UseInfiniteQueryResult<InfiniteData<RecipeConnection>>,
  | "data"
  | "fetchNextPage"
  | "hasNextPage"
  | "isError"
  | "isFetchingNextPage"
  | "isLoading"
  | "refetch"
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
  isError,
  isFetchingNextPage,
  isLoading,
  refetch,
  emptyState,
  headingLevel,
}: Readonly<RecipeListShellProps>) {
  if (isLoading) {
    return <RecipeCardSkeleton count={6} />;
  }

  // Only when nothing loaded: a failed later page keeps the recipes shown.
  // Without this, a failed request would read as "No recipes yet".
  if (isError && !data) {
    return (
      <Empty className="border" role="alert">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlert aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle render={<h2 />}>Couldn&rsquo;t load recipes</EmptyTitle>
          <EmptyDescription>
            Something went wrong on our side. Try again in a moment.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {/* While it retries, the list is pending again and shows skeletons. */}
          <Button variant="outline" onClick={() => void refetch()}>
            <RotateCw aria-hidden="true" />
            Try again
          </Button>
        </EmptyContent>
      </Empty>
    );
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
