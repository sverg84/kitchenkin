import Link from "next/link";
import { ChefHat, Plus } from "lucide-react";
import {
  ButtonLink,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@sverg84/kkds-react";

import MyRecipesList from "../recipe/list/my-recipes-list";

export default function ProfileRecipes() {
  return (
    <section aria-labelledby="my-recipes-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        {/* Same shape as the Favorites header, so both tabs (and the
            profile skeleton) have a heading row of the same height. */}
        <div className="space-y-1">
          <h2 id="my-recipes-heading" className="text-xl font-semibold">
            My Recipes
          </h2>
          <p className="text-sm text-muted-foreground">
            Recipes you&apos;ve created.
          </p>
        </div>
        <ButtonLink render={<Link href="/recipe/new" />}>
          <Plus aria-hidden="true" />
          Create Recipe
        </ButtonLink>
      </div>

      <MyRecipesList
        headingLevel={3}
        emptyState={
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ChefHat aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle render={<h3 />}>No recipes yet</EmptyTitle>
              <EmptyDescription>
                You haven&apos;t created any recipes yet.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <ButtonLink render={<Link href="/recipe/new" />}>
                <Plus aria-hidden="true" />
                Create your first recipe
              </ButtonLink>
            </EmptyContent>
          </Empty>
        }
      />
    </section>
  );
}
