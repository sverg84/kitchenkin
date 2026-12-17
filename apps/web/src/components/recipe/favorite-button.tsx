"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useEffect, useState } from "react";
import {
  ButtonLink,
  FavoriteButton as KkdsFavoriteButton,
  cn,
} from "@sverg84/kkds-react";

import { useDemoMode } from "@/components/demo/demo-mode";
import { authClient } from "@/lib/auth/auth-client";
import { subscribeFavoriteChange } from "@/lib/query/favorite-sync";
import { useSetFavorite } from "@/lib/query/hooks/use-recipes";

interface FavoriteButtonProps {
  recipeId: string;
  recipeTitle: string;
  initialFavorited: boolean;
  size?: "sm" | "default";
  /** Constant visible "Favorite" text next to the heart (detail page). */
  showLabel?: boolean;
  className?: string;
}

/**
 * KKDS FavoriteButton wired to the optimistic favorite mutation. KKDS flips
 * the heart at once, announces the outcome, and reverts if the returned
 * promise rejects. Signed-out users get a sign-in link instead.
 */
export function FavoriteButton({
  recipeId,
  recipeTitle,
  initialFavorited,
  size = "sm",
  showLabel = false,
  className,
}: Readonly<FavoriteButtonProps>) {
  const { data: session, isPending } = authClient.useSession();
  const [favorited, setFavorited] = useState(initialFavorited);
  const [prevInitialFavorited, setPrevInitialFavorited] =
    useState(initialFavorited);
  const setFavorite = useSetFavorite();
  const demoMode = useDemoMode();

  // Sync from list/query cache updates without an effect (avoids cascading renders).
  if (initialFavorited !== prevInitialFavorited) {
    setPrevInitialFavorited(initialFavorited);
    setFavorited(initialFavorited);
  }

  useEffect(() => {
    return subscribeFavoriteChange((message) => {
      if (message.recipeId === recipeId) {
        setFavorited(message.favorited);
      }
    });
  }, [recipeId]);

  if (demoMode) {
    return null;
  }

  if (!isPending && !session?.user) {
    return (
      <ButtonLink
        render={<Link href="/login" />}
        variant="outline"
        size={size === "sm" ? "sm" : "default"}
        className={cn("bg-background", className)}
        aria-label={`Sign in to save ${recipeTitle} to favorites`}
      >
        <Heart aria-hidden="true" />
        {showLabel ? "Favorite" : null}
      </ButtonLink>
    );
  }

  return (
    <KkdsFavoriteButton
      recipeTitle={recipeTitle}
      pressed={favorited}
      size={size}
      showLabel={showLabel}
      className={className}
      onPressedChange={async (next) => {
        const result = await setFavorite.mutateAsync({
          recipeId,
          favorited: next,
        });
        setFavorited(result.favorited);
      }}
    />
  );
}
