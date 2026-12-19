import { isDemoMode } from "@kk/shared";
import { Skeleton } from "@sverg84/kkds-react/server";

import { RecipeDetailLayout } from "@/components/recipe/detail/recipe-detail-layout";

import { SkeletonLine as Line } from "./skeleton-line";

/** Placeholder rows sized to the KKDS lists they stand in for. */
const INGREDIENT_ROWS = ["w-3/5", "w-2/5", "w-1/2", "w-2/3", "w-1/3"];
const STEP_ROWS = 3;

/**
 * Loading skeleton for the recipe page. It renders inside the same
 * RecipeDetailLayout as the page, and each block matches the height of the
 * KKDS component it replaces (RecipeAuthor sm, badges, RecipeMetadata,
 * AllergenList, IngredientList, RecipeSteps), so nothing shifts on load.
 */
export function RecipeDetailFallback() {
  // The favourite button renders nothing in demo mode, so neither does this.
  const showActions = !isDemoMode();

  return (
    <RecipeDetailLayout
      busy
      media={<Skeleton className="aspect-video w-full rounded-lg" />}
      actions={
        // The Favorite button is min-h-9 plus a 1px border: 38px.
        showActions ? (
          <Skeleton className="h-[38px] w-[7.5rem] rounded-md" />
        ) : null
      }
    >
      {/* h1, text-3xl */}
      <Line width="w-3/4 max-w-md" height="h-9" bar="h-7" />

      {/* RecipeAuthor size="sm" */}
      <div className="flex items-center gap-3">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>

      {/* Description: two lines of body text */}
      <div>
        <Line width="w-full" />
        <Line width="w-2/3" />
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-[22px] w-14 rounded-md" />
        <Skeleton className="h-[22px] w-24 rounded-md" />
      </div>

      {/* RecipeMetadata: prep, cook, servings */}
      <div className="flex h-5 flex-wrap items-center gap-4">
        {["w-20", "w-20", "w-16"].map((width, index) => (
          <div key={index} className="flex items-center gap-1">
            <Skeleton className="size-4" />
            <Skeleton className={`h-3.5 ${width}`} />
          </div>
        ))}
      </div>

      {/* AllergenList: "Contains" heading and badges */}
      <div className="space-y-1.5">
        <Line width="w-16" height="h-4" bar="h-3" />
        <div className="flex h-6 items-center gap-1.5">
          <Skeleton className="h-[22px] w-16 rounded-md" />
          <Skeleton className="h-[22px] w-[4.5rem] rounded-md" />
        </div>
      </div>

      <hr className="my-2 border-border" />

      {/* IngredientList */}
      <div className="space-y-3">
        <Line width="w-24" />
        <ul className="divide-y rounded-lg border">
          {INGREDIENT_ROWS.map((width, index) => (
            <li key={index} className="px-4 py-2.5">
              <Line width={width} height="h-5" bar="h-3.5" />
            </li>
          ))}
        </ul>
      </div>

      {/* RecipeSteps */}
      <div className="mt-4 space-y-3">
        <Line width="w-28" />
        <ol className="space-y-4">
          {Array.from({ length: STEP_ROWS }, (_, index) => (
            <li key={index} className="flex gap-3">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 pt-1">
                <Line width="w-full" height="h-[22.75px]" bar="h-3.5" />
                <Line width="w-3/4" height="h-[22.75px]" bar="h-3.5" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </RecipeDetailLayout>
  );
}
