import type { Metadata } from "next";
import { Suspense } from "react";
import { isDemoMode } from "@kk/shared";

import { Hero } from "@/components/home/hero";
import { NewestRecipes } from "@/components/home/newest-recipes";
import { PhotoDraftExample } from "@/components/home/photo-draft-example";
import { ShareRecipe } from "@/components/home/share-recipe";
import { SiteFooter } from "@/components/home/site-footer";

export const metadata: Metadata = {
  description:
    "A shared recipe box for home cooks. Find something to make, keep the ones you love, and add your own.",
};

export default function Home() {
  return (
    <>
      <main>
        <Hero />
        <PhotoDraftExample />
        {/* No skeleton: with no recipes, nothing replaces it. */}
        <Suspense fallback={null}>
          <NewestRecipes />
        </Suspense>
        {/* The demo has no sign-up, so nobody could share one. */}
        {isDemoMode() ? null : <ShareRecipe />}
      </main>
      <SiteFooter />
    </>
  );
}
