"use client";

import { useRouter } from "nextjs-toploader/app";
import { useState } from "react";
import { Button, RecipeSearchBar } from "@sverg84/kkds-web";

/** Searches from the home page: results open on /recipes. */
export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    // Our own form, not RecipeSearchBar's, so the button can sit beside it.
    <form
      role="search"
      className="flex flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const search = query.trim();
        router.push(
          search
            ? `/recipes?${new URLSearchParams({ search })}`
            : "/recipes",
        );
      }}
    >
      <div className="min-w-0 flex-[999_1_15rem]">
        <RecipeSearchBar
          className="h-12"
          value={query}
          onValueChange={setQuery}
          placeholder="Search recipes…"
        />
      </div>
      <Button type="submit" size="lg" className="min-h-12 flex-auto text-base">
        Find recipes
      </Button>
    </form>
  );
}
