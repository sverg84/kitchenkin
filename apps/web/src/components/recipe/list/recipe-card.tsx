"use client";

import Link from "next/link";
import {
  RecipeCard as KkdsRecipeCard,
  type RecipeCardHeadingLevel,
} from "@sverg84/kkds-web";
import type { RecipeDTO } from "@kk/shared";

import { FavoriteButton } from "../favorite-button";
import { renderNextImage } from "../recipe-image";

interface RecipeCardProps {
  recipe: Pick<
    RecipeDTO,
    | "id"
    | "title"
    | "description"
    | "prepMinutes"
    | "cookMinutes"
    | "tags"
    | "allergens"
    | "image"
    | "isFavorited"
  >;
  /** Match the page outline: 2 directly under the page h1, 3 under a section h2. */
  headingLevel: RecipeCardHeadingLevel;
}

export function RecipeCard({
  recipe,
  headingLevel,
}: Readonly<RecipeCardProps>) {
  return (
    <KkdsRecipeCard
      id={recipe.id}
      title={recipe.title}
      description={recipe.description}
      imageUrl={recipe.image?.src}
      tags={recipe.tags}
      allergens={recipe.allergens}
      prepMinutes={recipe.prepMinutes}
      cookMinutes={recipe.cookMinutes}
      headingLevel={headingLevel}
      href={`/recipe/${recipe.id}`}
      renderLink={(props) => <Link {...props} />}
      renderImage={renderNextImage}
      action={
        <FavoriteButton
          recipeId={recipe.id}
          recipeTitle={recipe.title}
          initialFavorited={recipe.isFavorited}
        />
      }
    />
  );
}
