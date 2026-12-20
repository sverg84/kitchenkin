import Link from "next/link";
import { Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
// The /server entry has no "use client", so helpers and render props work here.
import {
  AllergenList,
  ButtonLink,
  CategoryBadge,
  DietaryBadge,
  IngredientList,
  RecipeAuthor,
  RecipeImage,
  RecipeMetadata,
  RecipeSteps,
  isDietaryTag,
} from "@sverg84/kkds-react/server";
import { getRecipeById } from "@kk/domain";
import { isDemoMode } from "@kk/shared";

import { auth } from "@/auth";
import { DeleteRecipeButton } from "@/components/recipe/delete-recipe-button";
import { FavoriteButton } from "@/components/recipe/favorite-button";
import { RecipeDetailLayout } from "@/components/recipe/detail/recipe-detail-layout";
import { renderNextImage } from "@/components/recipe/recipe-image";
import { RecipeDetailFallback } from "@/components/suspense-fallbacks/recipe-detail-fallback";

export default function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<RecipeDetailFallback />}>
      <RecipePageContent params={params} />
    </Suspense>
  );
}

async function RecipePageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  const recipe = await getRecipeById(id, session?.user?.id);

  if (!recipe) {
    notFound();
  }

  const isAuthor = session?.user?.id === recipe.author.id;

  return (
    <RecipeDetailLayout
      media={
        <RecipeImage
          src={recipe.image?.src}
          alt={recipe.title}
          priority={true}
          className="rounded-lg"
          renderImage={renderNextImage}
        />
      }
      // FavoriteButton renders nothing in demo mode; skip the empty row.
      actions={
        isDemoMode() ? null : (
          <>
            <FavoriteButton
              recipeId={recipe.id}
              recipeTitle={recipe.title}
              initialFavorited={recipe.isFavorited}
              size="default"
              showLabel={true}
            />
            {isAuthor ? (
              <>
                <ButtonLink
                  render={<Link href={`/recipe/${recipe.id}/edit`} />}
                  variant="secondary"
                >
                  <Pencil aria-hidden="true" />
                  Edit
                </ButtonLink>
                <DeleteRecipeButton
                  recipeId={recipe.id}
                  recipeTitle={recipe.title}
                />
              </>
            ) : null}
          </>
        )
      }
    >
      <h1 className="text-3xl font-bold">{recipe.title}</h1>
      <RecipeAuthor name={recipe.author.name} size="sm" />
      <p className="text-muted-foreground">{recipe.description}</p>
      {recipe.tags.length > 0 ? (
        <ul aria-label="Tags" className="flex flex-wrap gap-2">
          {recipe.tags.map((tag) => (
            // flex: inline badges sit on the text baseline, which the leaf
            // icon in DietaryBadge moves, so mixed badges sat at two heights.
            <li key={tag} className="flex">
              {isDietaryTag(tag) ? (
                <DietaryBadge tag={tag} />
              ) : (
                <CategoryBadge label={tag} />
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <RecipeMetadata
        // Minutes are formatted ("1 hr 15 min") with a machine-readable
        // dateTime; a 0-minute cook time is left out.
        prepMinutes={recipe.prepMinutes}
        cookMinutes={recipe.cookMinutes}
        servings={recipe.servings}
        yieldLabel={recipe.yieldLabel}
      />
      <AllergenList
        allergens={recipe.allergens}
        headingLevel={2}
        emptyText="No major allergens detected"
      />
      <hr className="my-2 border-border" />
      {/* Sections get h3 headings under this h2. */}
      <IngredientList
        ingredients={recipe.ingredients}
        title="Ingredients"
        headingLevel={2}
      />
      <RecipeSteps
        steps={recipe.instructions}
        title="Instructions"
        headingLevel={2}
        className="mt-4"
      />
    </RecipeDetailLayout>
  );
}
