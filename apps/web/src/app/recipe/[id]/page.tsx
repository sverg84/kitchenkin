import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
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

import { auth } from "@/auth";
import { DeleteRecipeButton } from "@/components/recipe/delete-recipe-button";
import { FavoriteButton } from "@/components/recipe/favorite-button";
import { renderNextImage } from "@/components/recipe/recipe-image";
import { RecipeDetailFallback } from "@/components/suspense-fallbacks/recipe-detail-fallback";

/** "15 min" / "15 minutes" → "PT15M" for `<time dateTime>`. */
function toIsoDuration(time: string): string | undefined {
  const minutes = /^(\d+)/.exec(time)?.[1];
  return minutes ? `PT${minutes}M` : undefined;
}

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
    <main className="mx-auto px-4 py-8 max-w-7xl">
      <ButtonLink render={<Link href="/" />} variant="ghost" className="mb-4">
        <ArrowLeft aria-hidden="true" />
        Back to recipes
      </ButtonLink>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="flex flex-col gap-y-8">
          <RecipeImage
            src={recipe.image?.src}
            alt={recipe.title}
            priority={true}
            className="rounded-lg"
            renderImage={renderNextImage}
          />
          <div className="self-center flex gap-x-2">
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
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-bold">{recipe.title}</h1>
          <RecipeAuthor name={recipe.author.name} size="sm" />
          <p className="text-muted-foreground">{recipe.description}</p>
          {recipe.tags.length > 0 ? (
            <ul aria-label="Tags" className="flex flex-wrap gap-2">
              {recipe.tags.map((tag) => (
                <li key={tag}>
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
            prepTime={recipe.prepTime}
            cookTime={recipe.cookTime}
            servings={recipe.servings}
            prepDateTime={toIsoDuration(recipe.prepTime)}
            cookDateTime={toIsoDuration(recipe.cookTime)}
          />
          <AllergenList
            allergens={recipe.allergens}
            headingLevel={2}
            emptyText="No major allergens detected"
          />
          <hr className="my-2 border-border" />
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
        </div>
      </div>
    </main>
  );
}
