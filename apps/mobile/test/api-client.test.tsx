import { renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { KkClientProvider, useRecipes } from "@kk/client";

import { resolveApiOrigin, resolveImageUrl } from "@/lib/api";
import { mobileApiClient } from "@/lib/api-client";
import { connection } from "./render";

jest.mock("expo-linking", () => ({
  createURL: (path: string) => `exp://127.0.0.1:8081${path}`,
}));

jest.mock("expo-secure-store", () => ({
  getItem: () =>
    JSON.stringify({
      "better-auth.session_token": { value: "abc", expires: null },
    }),
  setItem: jest.fn(),
}));

// The screen tests use a fake client, so only this one checks real URLs.
it("asks the web app's REST API for recipes", async () => {
  const fetchMock = jest.spyOn(globalThis, "fetch").mockImplementation(
    async () =>
      ({
        ok: true,
        status: 200,
        json: async () => connection([]),
      }) as Response,
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <KkClientProvider apiClient={mobileApiClient}>
        {children}
      </KkClientProvider>
    </QueryClientProvider>
  );
  const { result } = await renderHook(() => useRecipes(null), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(fetchMock.mock.calls[0]![0]).toBe(
    `${resolveApiOrigin()}/api/recipes?first=24`,
  );
  fetchMock.mockRestore();
  queryClient.clear();
});

it("loads the demo's photos from the web app and others as they are", () => {
  expect(resolveImageUrl("/demo/shakshuka.jpg")).toBe(
    `${resolveApiOrigin()}/demo/shakshuka.jpg`,
  );
  expect(resolveImageUrl("https://cdn.example.test/a.webp")).toBe(
    "https://cdn.example.test/a.webp",
  );
  expect(resolveImageUrl(null)).toBeNull();
});

it("sends the stored session cookie", () => {
  // setup.tsx mocks this module for the screens.
  const { getAuthCookie } = jest.requireActual<
    typeof import("@/lib/auth/auth-client")
  >("@/lib/auth/auth-client");
  expect(getAuthCookie()).toBe("better-auth.session_token=abc");
});
