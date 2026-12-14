"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRecipes } from "@/lib/query/hooks/use-recipes";

import { RecipeListShell } from "./recipe-list-shell";

function PublicRecipesEmptyState({ search }: Readonly<{ search: string | null }>) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12">
        {search ? (
          <>
            <p className="mb-4 text-center text-muted-foreground">
              No recipes match &ldquo;{search}&rdquo;.
            </p>
            <Button asChild={true} variant="outline">
              <Link href="/">Clear search</Link>
            </Button>
          </>
        ) : (
          <>
            <p className="mb-4 text-center text-muted-foreground">
              No recipes have been shared yet.
            </p>
            <Button asChild={true}>
              <Link href="/recipe/new">
                <Plus className="mr-2 size-4" />
                Share the first recipe
              </Link>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function PublicRecipeList() {
  const searchParams = useSearchParams();
  const search = searchParams.get("search");
  const query = useRecipes(search);

  return (
    <RecipeListShell
      {...query}
      emptyState={<PublicRecipesEmptyState search={search} />}
    />
  );
}
