import { Heart } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@sverg84/kkds-react";

import FavoritesRecipeList from "../recipe/list/favorites-recipe-list";

export default function ProfileFavorites() {
  return (
    <section aria-labelledby="favorites-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="favorites-heading" className="text-xl font-semibold">
          Favorite Recipes
        </h2>
        <p className="text-sm text-muted-foreground">
          Recipes you&apos;ve saved as favorites appear here.
        </p>
      </div>
      <FavoritesRecipeList
        headingLevel={3}
        emptyState={
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Heart aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle render={<h3 />}>No favorites yet</EmptyTitle>
              <EmptyDescription>
                Save a recipe with its heart button and it will show up here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />
    </section>
  );
}
