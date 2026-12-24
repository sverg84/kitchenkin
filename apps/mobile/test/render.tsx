import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import { KkdsThemeProvider } from "@sverg84/kkds-mobile";
import { KkClientProvider } from "@kk/client";
import {
  ApiRequestError,
  type ApiClient,
  type RecipeConnection,
  type RecipeDTO,
} from "@kk/shared";

type Handler = (
  path: string,
  options?: { body?: unknown; searchParams?: Record<string, unknown> },
) => unknown;

/** An ApiClient answered by `routes` ("GET /api/recipes/:id" → handler); records calls. */
export function fakeApi(routes: Record<string, Handler>) {
  const calls: {
    method: string;
    path: string;
    body?: unknown;
    searchParams?: Record<string, unknown>;
  }[] = [];
  const request =
    (method: string) =>
    async (
      path: string,
      options?: { body?: unknown; searchParams?: Record<string, unknown> },
    ) => {
      calls.push({
        method,
        path,
        body: options?.body,
        searchParams: options?.searchParams,
      });
      const key = Object.keys(routes).find((route) => {
        const [m, pattern] = route.split(" ");
        return (
          m === method &&
          new RegExp(`^${pattern!.replace(/:\w+/g, "[^/]+")}$`).test(path)
        );
      });
      if (!key)
        throw new ApiRequestError(`No route for ${method} ${path}`, 404);
      return routes[key]!(path, options);
    };
  const client = {
    get: request("GET"),
    post: request("POST"),
    patch: request("PATCH"),
    delete: request("DELETE"),
  } as unknown as ApiClient;
  return { client, calls };
}

export function renderScreen(ui: ReactElement, client: ApiClient) {
  const queryClient = new QueryClient({
    // No cleanup timers: they would keep Jest running for minutes afterwards.
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <KkClientProvider apiClient={client}>
        <KkdsThemeProvider defaultPreference="light">{ui}</KkdsThemeProvider>
      </KkClientProvider>
    </QueryClientProvider>,
  );
}

export function recipe(overrides: Partial<RecipeDTO> = {}): RecipeDTO {
  return {
    id: "cmxve36w900009kygmf1mqslg",
    title: "Pancakes",
    description: "Fluffy weekend pancakes.",
    image: null,
    tags: ["Breakfast"],
    allergens: ["Eggs", "Dairy"],
    prepMinutes: 10,
    cookMinutes: 15,
    servings: 4,
    yieldLabel: null,
    instructions: ["Whisk.", "Cook."],
    ingredients: [
      {
        id: "i1",
        section: null,
        name: "flour",
        amount: "2",
        unit: "cup",
        note: null,
        optional: false,
      },
      {
        id: "i2",
        section: null,
        name: "egg",
        amount: "1",
        unit: null,
        note: null,
        optional: false,
      },
    ],
    author: { id: "u1", name: "Maria" },
    isFavorited: false,
    ...overrides,
  } as RecipeDTO;
}

export function connection(
  recipes: RecipeDTO[],
  hasNextPage = false,
): RecipeConnection {
  return {
    exists: true,
    edges: recipes.map((node) => ({ cursor: node.id, node })),
    pageInfo: {
      hasNextPage,
      hasPreviousPage: false,
      startCursor: null,
      endCursor: recipes.at(-1)?.id ?? null,
    },
  } as RecipeConnection;
}
