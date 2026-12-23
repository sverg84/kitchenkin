import type React from "react";
// KKDS first: globals.css maps the app's Tailwind theme onto its tokens.
import "@sverg84/kkds-web/styles.css";
import "./globals.css";
import type { Metadata } from "next";
import { Quicksand } from "next/font/google";
import { Providers } from "@/app/providers";
import { MainNav } from "@/components/main-nav";
import { UserMenu } from "@/components/auth/user-menu";
import Link from "next/link";
import NextTopLoader from "nextjs-toploader";
import { isDemoMode } from "@kk/shared";
import { ThemeScript, ThemeToggle } from "@sverg84/kkds-web/server";
import { DemoBanner } from "@/components/demo/demo-banner";
import Brand from "./brand";

const quicksand = Quicksand({
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "KitchenKin",
  description: "A delicious collection of recipes",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const demoMode = isDemoMode();

  return (
    // ThemeScript sets <html>'s class and color-scheme from localStorage
    // before hydration, so those attributes differ from the server render.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className={quicksand.className}>
        <Providers demoMode={demoMode}>
          <NextTopLoader
            color="hsl(var(--primary))"
            height={6}
            showSpinner={false}
          />
          {demoMode ? <DemoBanner /> : null}
          <header className="border-b">
            {/* Wraps below 390px or with large text, instead of overflowing. */}
            <div className="mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-4 max-w-7xl">
              <Link
                href="/"
                className="flex gap-x-2 items-center text-2xl font-bold"
              >
                <Brand />
                KitchenKin
              </Link>
              <div className="flex items-center gap-2">
                <MainNav />
                {/* Outside UserMenu, which renders nothing in demo mode. */}
                <ThemeToggle />
                <UserMenu />
              </div>
            </div>
          </header>
          {children}
        </Providers>
      </body>
    </html>
  );
}
