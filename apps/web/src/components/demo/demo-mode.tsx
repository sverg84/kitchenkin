"use client";

import { createContext, useContext, type ReactNode } from "react";

const DemoModeContext = createContext(false);

/** Exposes the server-read demo flag to client components. */
export function DemoModeProvider({
  demoMode,
  children,
}: Readonly<{ demoMode: boolean; children: ReactNode }>) {
  return (
    <DemoModeContext.Provider value={demoMode}>
      {children}
    </DemoModeContext.Provider>
  );
}

export function useDemoMode(): boolean {
  return useContext(DemoModeContext);
}
