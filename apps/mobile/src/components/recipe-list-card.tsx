import { useRouter } from "expo-router";
import { RecipeCard, type HeadingLevel } from "@sverg84/kkds-mobile";
import { formatRecipeTagLabel, type RecipeDTO } from "@kk/shared";

import { renderExpoImage } from "@/components/expo-image";
import { FavoriteToggle } from "@/components/favorite-toggle";
import { resolveImageUrl } from "@/lib/api";

interface RecipeListCardProps {
  recipe: RecipeDTO;
  headingLevel: HeadingLevel;
  /** Show the favorite heart. Default: true. */
  showFavorite?: boolean;
}

/** A recipe from the API as a card that opens it. */
export function RecipeListCard({
  recipe,
  headingLevel,
  showFavorite = true,
}: RecipeListCardProps) {
  const router = useRouter();
  return (
    <RecipeCard
      title={recipe.title}
      description={recipe.description}
      imageUrl={resolveImageUrl(recipe.image?.src)}
      tags={recipe.tags.map(formatRecipeTagLabel)}
      allergens={recipe.allergens}
      prepMinutes={recipe.prepMinutes}
      cookMinutes={recipe.cookMinutes}
      headingLevel={headingLevel}
      onPress={() => router.push(`/recipe/${recipe.id}`)}
      renderImage={renderExpoImage}
      action={
        showFavorite ? (
          <FavoriteToggle
            recipeId={recipe.id}
            recipeTitle={recipe.title}
            favorited={recipe.isFavorited}
          />
        ) : undefined
      }
    />
  );
}
