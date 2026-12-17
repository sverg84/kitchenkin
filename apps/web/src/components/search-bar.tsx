"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { RecipeSearchBar } from "@sverg84/kkds-react";

import { useRecipes } from "@/lib/query/hooks/use-recipes";

interface SearchBarProps {
  className?: string;
}

/** Shares the list's query (same key, no extra fetch) to announce results. */
function useSearchStatus(search: string | null): string | undefined {
  const { data, hasNextPage, isLoading } = useRecipes(search);
  if (!search || isLoading || !data) return undefined;

  const count = data.pages.reduce((n, page) => n + page.edges.length, 0);
  if (count === 0) return `No recipes match ${search}`;
  if (hasNextPage) return `More than ${count} recipes match ${search}`;
  return `${count} ${count === 1 ? "recipe matches" : "recipes match"} ${search}`;
}

export function SearchBar({ className }: Readonly<SearchBarProps>) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const search = searchParams.get("search");

  const [query, setQuery] = useState(search ?? "");
  const [prevSearch, setPrevSearch] = useState(search);

  // Follow URL changes from elsewhere (e.g. the empty state's "Clear search").
  if (search !== prevSearch) {
    setPrevSearch(search);
    setQuery(search ?? "");
  }

  const statusMessage = useSearchStatus(search);

  const submit = (value: string) => {
    const updatedParams = new URLSearchParams(searchParams.toString());
    const trimmed = value.trim();
    if (trimmed) {
      updatedParams.set("search", trimmed);
    } else {
      updatedParams.delete("search");
    }
    const qs = updatedParams.toString();
    router.push(qs ? `/?${qs}` : "/");
  };

  return (
    <RecipeSearchBar
      className={className}
      value={query}
      onValueChange={setQuery}
      placeholder="Search recipes…"
      onSubmit={submit}
      onClear={() => {
        setQuery("");
        if (search) submit("");
      }}
      statusMessage={statusMessage}
    />
  );
}
