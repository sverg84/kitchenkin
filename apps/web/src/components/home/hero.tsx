import Image from "next/image";
import Link from "next/link";
import {
  AllergenList,
  ButtonLink,
  Card,
  CardContent,
  RecipeMetadata,
} from "@sverg84/kkds-web/server";
import { HOME_EXAMPLE_RECIPE, HOME_SUGGESTIONS } from "@kk/shared";

import { HeroSearch } from "./hero-search";

export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-10 md:py-16 lg:grid-cols-2 lg:gap-16"
    >
      <div className="flex max-w-xl flex-col gap-6">
        <h1
          id="hero-title"
          className="text-[clamp(2.75rem,6vw,4.5rem)] leading-none font-bold tracking-tight text-balance"
        >
          What are you cooking tonight?
        </h1>
        <p className="text-lg text-pretty text-muted-foreground">
          KitchenKin is a shared recipe box for home cooks. Find something to
          make, keep the ones you love, and add your own.
        </p>
        <HeroSearch />
        <div className="flex flex-wrap items-center gap-2">
          <span
            id="suggestions-label"
            className="mr-1 text-sm text-muted-foreground"
          >
            Try
          </span>
          <ul
            aria-labelledby="suggestions-label"
            className="flex flex-wrap gap-2"
          >
            {HOME_SUGGESTIONS.map((term) => (
              <li key={term}>
                <ButtonLink
                  render={<Link href={`/recipes?search=${term}`} />}
                  variant="outline"
                >
                  {term}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </div>
        <p>
          <Link
            href="/recipes"
            className="rounded-sm font-medium text-primary-text underline underline-offset-4 hover:decoration-2"
          >
            Browse all recipes
          </Link>
        </p>
      </div>
      <figure className="flex flex-col items-center">
        <Image
          src="/home/pad-thai.jpg"
          alt={HOME_EXAMPLE_RECIPE.photoAlt}
          width={1204}
          height={1204}
          sizes="(min-width: 572px) 540px, 100vw"
          preload={true}
          className="aspect-square w-full max-w-[540px] rounded-full object-cover shadow-xl"
        />
        {/* An example of what a recipe shows, not a link: it may not exist here. */}
        <figcaption className="relative -mt-18 max-w-full self-start">
          <Card size="sm">
            <CardContent className="flex flex-col gap-2.5">
              <p className="text-lg font-semibold">
                {HOME_EXAMPLE_RECIPE.title}
              </p>
              <RecipeMetadata
                prepMinutes={HOME_EXAMPLE_RECIPE.prepMinutes}
                cookMinutes={HOME_EXAMPLE_RECIPE.cookMinutes}
              />
              <AllergenList
                variant="inline"
                allergens={HOME_EXAMPLE_RECIPE.allergens}
              />
            </CardContent>
          </Card>
        </figcaption>
      </figure>
    </section>
  );
}
