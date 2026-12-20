import { RECIPE_TAG_LABELS, formatRecipeTagLabel } from "@kk/shared";
import { Card, CardContent, Skeleton, cn } from "@sverg84/kkds-react/server";

import { GhostText, PULSE } from "./skeleton-line";

interface RecipeFormFallbackProps {
  formMode: "create" | "update";
}

/** A button-sized placeholder as wide as the real button's label. */
function GhostButton({
  children,
  icon = false,
}: Readonly<{ children: string; icon?: boolean }>) {
  return (
    <span
      className={cn(
        PULSE,
        "inline-flex h-[38px] w-fit items-center gap-2 rounded-md px-4 text-sm font-medium text-transparent select-none",
      )}
    >
      {icon ? <span className="size-4" /> : null}
      {children}
    </span>
  );
}

/** FieldLabel (text-sm, leading-snug) above its control. */
function FieldSkeleton({
  label,
  control,
  description,
}: Readonly<{ label: string; control: string; description?: string }>) {
  return (
    <div className="flex flex-col">
      <span className="text-sm leading-snug font-medium">
        <GhostText>{label}</GhostText>
      </span>
      <Skeleton className={cn("mt-3 w-full", control)} />
      {description ? (
        <p className="mt-2 text-sm leading-normal">
          <GhostText>{description}</GhostText>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Loading skeleton for the create and edit recipe pages. It follows
 * RecipeForm block for block (Card, ImageDropzone, fields, ServingsStepper,
 * TagPicker, the ingredient and step editors, the action buttons) with the
 * same gaps and breakpoints, and reuses the form's text so it wraps the same.
 */
export function RecipeFormFallback({
  formMode,
}: Readonly<RecipeFormFallbackProps>) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8" aria-busy="true">
      <h1 className="mb-6 text-3xl font-bold">
        {formMode === "update" ? "Edit Recipe" : "Create New Recipe"}
      </h1>

      <Card>
        <CardContent>
          <div className="flex flex-col gap-8">
            {/* ImageDropzone */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                <GhostText>Recipe photo</GhostText>
              </span>
              <Skeleton className="h-[120px] w-full rounded-lg" />
              <p className="text-sm">
                <GhostText>PNG, JPG, WebP or HEIC, up to 4 MB.</GhostText>
              </p>
            </div>

            <FieldSkeleton label="Recipe title" control="h-9" />
            <FieldSkeleton label="Description" control="h-16" />

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <FieldSkeleton
                label="Prep time"
                control="h-9"
                description="In minutes."
              />
              <FieldSkeleton
                label="Cook time"
                control="h-9"
                description="In minutes. Enter 0 if there's no cooking."
              />
              {/* ServingsStepper: label (leading-none) and stepper */}
              <div className="flex flex-col gap-2">
                <span className="text-sm leading-none font-medium">
                  <GhostText>Servings</GhostText>
                </span>
                <Skeleton className="h-[38px] w-[130px]" />
              </div>
              <FieldSkeleton
                label="Makes"
                control="h-9"
                description="Optional, for recipes counted in pieces or loaves."
              />
            </div>

            {/* TagPicker */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1 text-sm">
                <span className="font-medium">
                  <GhostText>Tags</GhostText>
                </span>
                <p>
                  <GhostText>
                    Optional. Leave empty and KitchenKin will suggest tags when
                    you save.
                  </GhostText>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {RECIPE_TAG_LABELS.map((tag) => (
                  <span
                    key={tag}
                    className={cn(
                      PULSE,
                      "inline-flex h-8 min-w-8 items-center rounded-full border border-transparent px-2.5 text-sm font-medium text-transparent select-none",
                    )}
                  >
                    {formatRecipeTagLabel(tag)}
                  </span>
                ))}
              </div>
            </div>

            {/* IngredientEditor: sections, notes, optional and reordering on */}
            <div className="@container/ingredients flex flex-col gap-3">
              <div className="text-sm">
                <span className="block font-medium">
                  <GhostText>Ingredients</GhostText>
                </span>
                <p className="leading-normal">
                  <GhostText>
                    Amounts can be whole numbers, fractions (1/2), mixed
                    numbers (2 1/2), decimals or ranges (2-3). Leave the amount
                    empty for things like salt to taste.
                  </GhostText>
                </p>
              </div>
              {/* Column headings: hidden below 28rem, like the editor's. The
                  column classes are KKDS 0.8.1's IngredientEditor columns. */}
              <div className="hidden grid-cols-[5.5rem_minmax(0,1fr)] gap-2 @md/ingredients:grid-cols-[5.5rem_5.5rem_minmax(0,1fr)] md:@md/ingredients:grid-cols-[4.5rem_5.5rem_minmax(0,1fr)] pr-[6.75rem] text-xs font-medium @md/ingredients:grid">
                <span>
                  <GhostText>Amount</GhostText>
                </span>
                <span>
                  <GhostText>Unit</GhostText>
                </span>
                <span>
                  <GhostText>Ingredient</GhostText>
                </span>
              </div>
              <div className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-2 border-b border-border/60 pb-2">
                  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 @md/ingredients:grid-cols-[5.5rem_5.5rem_minmax(0,1fr)] md:@md/ingredients:grid-cols-[4.5rem_5.5rem_minmax(0,1fr)]">
                    <Skeleton className="h-9" />
                    <Skeleton className="h-9" />
                    <Skeleton className="col-span-2 h-9 @md/ingredients:col-span-1" />
                  </div>
                  {/* Note and the Optional checkbox: stacked below 28rem */}
                  <div className="flex flex-col items-start gap-2 @md/ingredients:flex-row @md/ingredients:items-center @md/ingredients:gap-3">
                    <Skeleton className="h-9 w-full min-w-0 @md/ingredients:flex-1" />
                    <span className="flex min-h-6 shrink-0 items-center gap-2 text-sm">
                      <Skeleton className="size-4 rounded-[4px]" />
                      <GhostText>Optional</GhostText>
                    </span>
                  </div>
                </div>
                {/* Move up, Move down, Remove */}
                <div className="flex shrink-0">
                  <Skeleton className="h-9 w-7" />
                  <Skeleton className="h-9 w-7" />
                </div>
                <Skeleton className="size-9 shrink-0" />
              </div>
              <div className="flex flex-wrap gap-2">
                <GhostButton icon>Add ingredient</GhostButton>
                <GhostButton icon>Add section</GhostButton>
              </div>
            </div>

            {/* StepEditor */}
            <div className="flex flex-col gap-3">
              <div className="text-sm">
                <span className="block font-medium">
                  <GhostText>Instructions</GhostText>
                </span>
                <div className="flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Skeleton className="mt-1.5 size-7 shrink-0 rounded-full" />
                    <Skeleton className="h-16 min-w-0 flex-1" />
                  </div>
                  <div className="flex shrink-0">
                    <Skeleton className="h-9 w-7" />
                    <Skeleton className="h-9 w-7" />
                  </div>
                  <Skeleton className="size-9 shrink-0" />
                </div>
              </div>
              <GhostButton icon>Add step</GhostButton>
            </div>

            <div className="flex justify-end gap-2">
              <GhostButton>Cancel</GhostButton>
              <GhostButton>
                {formMode === "update" ? "Save changes" : "Create recipe"}
              </GhostButton>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
