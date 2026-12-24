import { describe, expect, it } from "bun:test";
import { act, renderHook, waitFor } from "@testing-library/react";
import { queryKeys, type RecipeConnection } from "@kk/shared";

import { flattenRecipePages, useRecipes, useSetFavorite } from "./recipes";
import { createWrapper, fakeApiClient, recipe } from "./test-utils";

function page(ids: string[], hasNextPage: boolean): RecipeConnection {
  return {
    edges: ids.map((id) => ({ cursor: id, node: recipe({ id }) })),
    pageInfo: { hasNextPage, endCursor: ids.at(-1) ?? null },
  } as RecipeConnection;
}

describe("useRecipes", () => {
  it("pages with the cursor and flattens the results", async () => {
    const { client, calls } = fakeApiClient({
      "GET /api/recipes": (_path, options) =>
        options?.searchParams?.after === "b"
          ? page(["c"], false)
          : page(["a", "b"], true),
    });
    const { Wrapper } = createWrapper({ apiClient: client });
    const { result } = renderHook(() => useRecipes("pasta"), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // TanStack Query re-renders for the fields a component reads, as a list does.
    expect(flattenRecipePages(result.current.data).map((r) => r.id)).toEqual([
      "a",
      "b",
    ]);
    await act(() => result.current.fetchNextPage());
    await waitFor(() =>
      expect(flattenRecipePages(result.current.data).map((r) => r.id)).toEqual([
        "a",
        "b",
        "c",
      ]),
    );
    expect(result.current.hasNextPage).toBe(false);
    expect(calls.map((call) => call.searchParams?.search)).toEqual([
      "pasta",
      "pasta",
    ]);
  });
});

describe("useSetFavorite", () => {
  it("patches every cache, then reports the change", async () => {
    const changes: unknown[] = [];
    const { client } = fakeApiClient({
      "POST /api/recipes/:id/favorite": () => ({ favorited: true }),
    });
    const { Wrapper, queryClient } = createWrapper({
      apiClient: client,
      onFavoriteChange: (change) => changes.push(change),
    });
    queryClient.setQueryData(queryKeys.recipes.list({ search: null }), {
      pages: [page(["a"], false)],
      pageParams: [null],
    });
    queryClient.setQueryData(
      queryKeys.recipes.detail("a"),
      recipe({ id: "a" }),
    );
    const { result } = renderHook(() => useSetFavorite(), { wrapper: Wrapper });
    await act(() =>
      result.current.mutateAsync({ recipeId: "a", favorited: true }),
    );
    const list = queryClient.getQueryData<{ pages: RecipeConnection[] }>(
      queryKeys.recipes.list({ search: null }),
    );
    expect(list?.pages[0]?.edges[0]?.node.isFavorited).toBe(true);
    expect(
      queryClient.getQueryData<{ isFavorited: boolean }>(
        queryKeys.recipes.detail("a"),
      )?.isFavorited,
    ).toBe(true);
    expect(changes).toEqual([{ recipeId: "a", favorited: true }]);
  });

  it("rolls the caches back when the request fails", async () => {
    const { client } = fakeApiClient({
      "POST /api/recipes/:id/favorite": () => {
        throw new Error("offline");
      },
    });
    const { Wrapper, queryClient } = createWrapper({ apiClient: client });
    queryClient.setQueryData(queryKeys.recipes.list({ search: null }), {
      pages: [page(["a"], false)],
      pageParams: [null],
    });
    const { result } = renderHook(() => useSetFavorite(), { wrapper: Wrapper });
    await act(() =>
      result.current
        .mutateAsync({ recipeId: "a", favorited: true })
        .catch(() => undefined),
    );
    const list = queryClient.getQueryData<{ pages: RecipeConnection[] }>(
      queryKeys.recipes.list({ search: null }),
    );
    expect(list?.pages[0]?.edges[0]?.node.isFavorited).toBe(false);
  });
});
