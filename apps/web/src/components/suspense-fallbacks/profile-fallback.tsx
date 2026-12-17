import { RecipeCardSkeleton, Skeleton } from "@sverg84/kkds-react/server";

import { GhostText, SkeletonLine } from "./skeleton-line";

/**
 * Loading skeleton for /profile, mirroring UserProfile: the avatar and name
 * header, the two-tab bar, the heading row and the recipe grid (the same
 * RecipeCardSkeleton the list shows while it fetches). Both tabs' heading
 * rows are a title and a one-line subtitle, so this fits either tab.
 */
export function ProfileFallback() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8" aria-busy="true">
      <div className="space-y-8">
        <div className="flex flex-col items-center space-y-4 sm:flex-row sm:space-x-6 sm:space-y-0">
          <Skeleton className="size-24 shrink-0 rounded-full" />
          <div className="flex flex-col items-center space-y-2 sm:items-start">
            {/* h1, text-3xl */}
            <SkeletonLine width="w-48" height="h-9" bar="h-7" />
            {/* Email */}
            <SkeletonLine width="w-44" />
          </div>
        </div>

        {/* Tabs: TabsList (h-9, p-[3px]) above the panel (gap-2) */}
        <div className="flex flex-col gap-2">
          <div className="grid h-9 w-full grid-cols-2 rounded-lg bg-muted p-[3px]">
            <div className="flex items-center justify-center rounded-md bg-background">
              <Skeleton className="h-3.5 w-20" />
            </div>
            <div className="flex items-center justify-center">
              <Skeleton className="h-3.5 w-16" />
            </div>
          </div>

          <div className="space-y-4 pt-4">
            {/* "My Recipes" heading (text-xl), subtitle, Create Recipe button */}
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <SkeletonLine width="w-32" height="h-7" bar="h-5" />
                <p className="text-sm">
                  <GhostText>Recipes you&apos;ve created.</GhostText>
                </p>
              </div>
              <Skeleton className="h-[38px] w-36 rounded-md" />
            </div>
            <RecipeCardSkeleton count={6} />
          </div>
        </div>
      </div>
    </main>
  );
}
