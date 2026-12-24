import { createContext, useContext, type ReactNode } from "react";
import type { ApiClient } from "@kk/shared";

export interface FavoriteChange {
  recipeId: string;
  favorited: boolean;
}

export interface KkClientConfig {
  /** `webApiClient` on web; a client that sends the session cookie on mobile. */
  apiClient: ApiClient;
  /** Called after a favorite is saved, e.g. to sync other browser tabs. */
  onFavoriteChange?: (change: FavoriteChange) => void;
}

const KkClientContext = createContext<KkClientConfig | null>(null);

/**
 * Supplies the API client to every `@kk/client` hook. Put it inside the
 * app's `QueryClientProvider`.
 */
export function KkClientProvider({
  children,
  ...config
}: KkClientConfig & { children: ReactNode }) {
  return (
    <KkClientContext.Provider value={config}>
      {children}
    </KkClientContext.Provider>
  );
}

export function useKkClient(): KkClientConfig {
  const config = useContext(KkClientContext);
  if (!config) {
    throw new Error("@kk/client hooks need a <KkClientProvider> above them.");
  }
  return config;
}
