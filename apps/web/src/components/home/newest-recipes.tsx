import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { ButtonLink } from "@sverg84/kkds-web/server";
import { listRecipes } from "@kk/domain";

import { auth } from "@/auth";
import { RecipeCard } from "@/components/recipe/list/recipe-card";

/**
 * The three newest recipes. Left out when there are none, or when they can't
 * be loaded: the rest of the home page works without them.
 */
export async function NewestRecipes() {
  await connection();
  const recipes = await loadNewest();
  if (recipes.length === 0) return null;

  return (
    <section
      aria-labelledby="newest-title"
      className="mx-auto flex max-w-7xl flex-col items-start gap-10 px-4 py-14 md:py-20"
    >
      <div className="flex max-w-2xl flex-col gap-4">
        <h2
          id="newest-title"
          className="text-3xl leading-tight font-bold text-balance md:text-4xl"
        >
          See what&rsquo;s in it before you start
        </h2>
        <p className="text-lg text-pretty text-muted-foreground">
          Every card shows how long the recipe takes. KitchenKin also reads the
          ingredients and flags nine common allergens. The flags are automatic,
          so still check your labels.
        </p>
      </div>
      <ul className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {recipes.map((recipe) => (
          <li key={recipe.id}>
            <RecipeCard recipe={recipe} headingLevel={3} />
          </li>
        ))}
      </ul>
      <ButtonLink
        render={<Link href="/recipes" />}
        size="lg"
        className="min-h-12 text-base"
      >
        Browse all recipes
      </ButtonLink>
    </section>
  );
}

async function loadNewest() {
  try {
    const session = await auth();
    const { edges } = await listRecipes({
      first: 3,
      viewerUserId: session?.user?.id,
    });
    return edges.map((edge) => edge.node);
  } catch (error) {
    // Next.js signals dynamic rendering by throwing; that isn't ours to catch.
    unstable_rethrow(error);
    console.error("[home] Couldn't load the newest recipes", error);
    return [];
  }
}
