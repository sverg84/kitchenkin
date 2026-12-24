import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  queryKeys,
  type CreateRecipeInput,
  type RecipeConnection,
  type RecipeDTO,
  type SetFavoriteResponse,
  type UpdateRecipeInput,
} from "@kk/shared";

import { useKkClient } from "./context";

/** Recipes per page in every list. */
export const RECIPE_PAGE_SIZE = 24;

const getNextPageParam = (lastPage: RecipeConnection) =>
  lastPage.pageInfo.hasNextPage ? lastPage.pageInfo.endCursor : undefined;

/** Every recipe across an infinite query's loaded pages, in order. */
export function flattenRecipePages(
  data: InfiniteData<RecipeConnection> | undefined,
): RecipeDTO[] {
  return (
    data?.pages.flatMap((page) => page.edges.map((edge) => edge.node)) ?? []
  );
}

/** Sets `isFavorited` on a recipe in every cached list and its detail. */
export function patchRecipeFavoritedInCaches(
  queryClient: QueryClient,
  recipeId: string,
  favorited: boolean,
): void {
  queryClient.setQueriesData<InfiniteData<RecipeConnection>>(
    { queryKey: queryKeys.recipes.all },
    (data) => {
      if (!data?.pages) return data;
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          edges: page.edges.map((edge) =>
            edge.node.id === recipeId
              ? { ...edge, node: { ...edge.node, isFavorited: favorited } }
              : edge,
          ),
        })),
      };
    },
  );
  queryClient.setQueryData<RecipeDTO>(
    queryKeys.recipes.detail(recipeId),
    (recipe) => (recipe ? { ...recipe, isFavorited: favorited } : recipe),
  );
}

/** Public recipes, newest first, optionally filtered by a search term. */
export function useRecipes(search?: string | null) {
  const { apiClient } = useKkClient();
  return useInfiniteQuery({
    queryKey: queryKeys.recipes.list({ search: search ?? null }),
    queryFn: ({ pageParam }) =>
      apiClient.get<RecipeConnection>("/api/recipes", {
        searchParams: {
          first: RECIPE_PAGE_SIZE,
          after: pageParam ?? undefined,
          search: search ?? undefined,
        },
      }),
    initialPageParam: null as string | null,
    getNextPageParam,
  });
}

/** The signed-in user's recipes. */
export function useMyRecipes(options: { enabled?: boolean } = {}) {
  const { apiClient } = useKkClient();
  return useInfiniteQuery({
    queryKey: queryKeys.recipes.mine(),
    queryFn: ({ pageParam }) =>
      apiClient.get<RecipeConnection>("/api/recipes/mine", {
        searchParams: {
          first: RECIPE_PAGE_SIZE,
          after: pageParam ?? undefined,
        },
      }),
    initialPageParam: null as string | null,
    getNextPageParam,
    enabled: options.enabled,
  });
}

/** The signed-in user's favorites. */
export function useFavoriteRecipes(options: { enabled?: boolean } = {}) {
  const { apiClient } = useKkClient();
  return useInfiniteQuery({
    queryKey: queryKeys.recipes.favorites(),
    queryFn: ({ pageParam }) =>
      apiClient.get<RecipeConnection>("/api/recipes/favorites", {
        searchParams: {
          first: RECIPE_PAGE_SIZE,
          after: pageParam ?? undefined,
        },
      }),
    initialPageParam: null as string | null,
    getNextPageParam,
    enabled: options.enabled,
  });
}

/** One recipe, with `isFavorited` for the signed-in user. */
export function useRecipe(id: string | undefined) {
  const { apiClient } = useKkClient();
  return useQuery({
    queryKey: queryKeys.recipes.detail(id ?? ""),
    queryFn: () => apiClient.get<RecipeDTO>(`/api/recipes/${id}`),
    enabled: Boolean(id),
  });
}

/**
 * Saves a favorite. Lists and the detail update at once and roll back if
 * the request fails; the favorites list refetches after it succeeds.
 */
export function useSetFavorite() {
  const { apiClient, onFavoriteChange } = useKkClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      recipeId,
      favorited,
    }: {
      recipeId: string;
      favorited: boolean;
    }) =>
      apiClient.post<SetFavoriteResponse>(`/api/recipes/${recipeId}/favorite`, {
        body: { favorited },
      }),
    onMutate: async ({ recipeId, favorited }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.recipes.all });
      const previous = queryClient.getQueriesData({
        queryKey: queryKeys.recipes.all,
      });
      patchRecipeFavoritedInCaches(queryClient, recipeId, favorited);
      return { previous };
    },
    onError: (_error, _vars, context) => {
      for (const [queryKey, data] of context?.previous ?? []) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSuccess: (result, { recipeId }) => {
      patchRecipeFavoritedInCaches(queryClient, recipeId, result.favorited);
      onFavoriteChange?.({ recipeId, favorited: result.favorited });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.recipes.favorites(),
      });
    },
  });
}

/** Creates a recipe through the REST API (mobile; web uses a Server Action). */
export function useCreateRecipe() {
  const { apiClient } = useKkClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRecipeInput) =>
      apiClient.post<{ id: string }>("/api/recipes", { body: input }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.recipes.all }),
  });
}

/** Updates a recipe through the REST API. Send only the changed fields. */
export function useUpdateRecipe() {
  const { apiClient } = useKkClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateRecipeInput) =>
      apiClient.patch<{ id: string }>(`/api/recipes/${input.id}`, {
        body: input,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.recipes.all }),
  });
}

/** Deletes a recipe through the REST API and drops it from every cache. */
export function useDeleteRecipe() {
  const { apiClient } = useKkClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ success: true }>(`/api/recipes/${id}`),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.recipes.detail(id) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.recipes.all });
    },
  });
}
