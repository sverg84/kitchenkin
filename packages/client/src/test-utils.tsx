import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiRequestError, type ApiClient, type RecipeDTO } from "@kk/shared";

import { KkClientProvider, type KkClientConfig } from "./context";

type RequestOptions = {
  body?: unknown;
  searchParams?: Record<string, unknown>;
};
type Handler = (path: string, options?: RequestOptions) => unknown;

/** An ApiClient whose responses come from `routes` ("POST /api/x" → handler). */
export function fakeApiClient(routes: Record<string, Handler>) {
  const calls: {
    method: string;
    path: string;
    body?: unknown;
    searchParams?: Record<string, unknown>;
  }[] = [];
  const request =
    (method: string) =>
    async <T,>(path: string, options?: RequestOptions): Promise<T> => {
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
      return (await routes[key]!(path, options)) as T;
    };
  const client = {
    get: request("GET"),
    post: request("POST"),
    patch: request("PATCH"),
    delete: request("DELETE"),
  } as ApiClient;
  return { client, calls };
}

export function createWrapper(
  config: KkClientConfig,
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  }),
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <KkClientProvider {...config}>{children}</KkClientProvider>
      </QueryClientProvider>
    );
  }
  return { Wrapper, queryClient };
}

export function recipe(overrides: Partial<RecipeDTO> = {}): RecipeDTO {
  return {
    id: "ckz1a2b3c0000qwertyuiop12",
    title: "Carbonara",
    description: "Eggs, pecorino, guanciale.",
    image: { id: "abc", src: "https://cdn.example/abc.webp" },
    tags: ["Weeknight"],
    allergens: [],
    prepMinutes: 10,
    cookMinutes: 20,
    servings: 4,
    yieldLabel: null,
    instructions: ["Boil pasta.", "Mix eggs and cheese."],
    ingredients: [
      {
        id: "i1",
        section: null,
        name: "spaghetti",
        amount: "400",
        unit: "g",
        note: null,
        optional: false,
      },
    ],
    author: { id: "u1", name: "Maria Rossi" },
    isFavorited: false,
    ...overrides,
  } as RecipeDTO;
}
