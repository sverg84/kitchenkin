"use client";

import { ThemeProvider, ToastProvider } from "@sverg84/kkds-react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryKeys } from "@kk/shared";
import { type ReactNode, useEffect } from "react";

import { DemoModeProvider } from "@/components/demo/demo-mode";
import { subscribeFavoriteChange } from "@/lib/query/favorite-sync";
import { getQueryClient } from "@/lib/query/get-query-client";

function FavoriteSyncListener() {
  const queryClient = getQueryClient();

  useEffect(() => {
    return subscribeFavoriteChange(() => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.recipes.all,
      });
    });
  }, [queryClient]);

  return null;
}

export function Providers({
  children,
  demoMode = false,
}: {
  children: ReactNode;
  demoMode?: boolean;
}) {
  const queryClient = getQueryClient();

  return (
    <ThemeProvider>
      <DemoModeProvider demoMode={demoMode}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <FavoriteSyncListener />
            {children}
          </ToastProvider>
        </QueryClientProvider>
      </DemoModeProvider>
    </ThemeProvider>
  );
}
