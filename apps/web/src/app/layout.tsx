import type React from "react";
// KKDS first: globals.css maps the app's Tailwind theme onto its tokens.
import "@sverg84/kkds-react/styles.css";
import "./globals.css";
import type { Metadata } from "next";
import { Quicksand } from "next/font/google";
import { Providers } from "@/app/providers";
import { UserMenu } from "@/components/auth/user-menu";
import Link from "next/link";
import NextTopLoader from "nextjs-toploader";
import { isDemoMode } from "@kk/shared";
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
    <html lang="en">
      <body className={quicksand.className}>
        <Providers demoMode={demoMode}>
          <NextTopLoader color="#ff7b54" height={6} showSpinner={false} />
          {demoMode ? <DemoBanner /> : null}
          <header className="border-b">
            <div className="mx-auto flex items-center justify-between px-4 py-4 max-w-7xl">
              <Link
                href="/"
                className="flex gap-x-2 items-center text-2xl font-bold"
              >
                <Brand />
                KitchenKin
              </Link>
              <UserMenu />
            </div>
          </header>
          {children}
        </Providers>
      </body>
    </html>
  );
}
