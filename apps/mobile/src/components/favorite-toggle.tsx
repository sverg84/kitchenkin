import { useRouter } from "expo-router";
import { Heart } from "lucide-react-native";
import { Button, FavoriteButton } from "@sverg84/kkds-mobile";
import { useSetFavorite } from "@kk/client";

import { authClient } from "@/lib/auth/auth-client";
import { DEMO_MODE } from "@/lib/demo-mode";

interface FavoriteToggleProps {
  recipeId: string;
  recipeTitle: string;
  favorited: boolean;
  showLabel?: boolean;
}

/**
 * The favorite heart, saved through the optimistic mutation. Signed-out
 * users get a button to the sign-in screen instead; the demo shows neither.
 */
export function FavoriteToggle({
  recipeId,
  recipeTitle,
  favorited,
  showLabel,
}: FavoriteToggleProps) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const setFavorite = useSetFavorite();

  if (DEMO_MODE || isPending) return null;
  if (!session?.user) {
    return (
      <Button
        variant="outline"
        size={showLabel ? "default" : "icon"}
        icon={Heart}
        aria-label={`Sign in to save ${recipeTitle} to favorites`}
        onPress={() => router.push("/sign-in")}
        style={{ backgroundColor: "transparent" }}
      >
        {showLabel ? "Favorite" : null}
      </Button>
    );
  }
  return (
    <FavoriteButton
      recipeTitle={recipeTitle}
      pressed={favorited}
      showLabel={showLabel}
      onPressedChange={async (next) => {
        await setFavorite.mutateAsync({ recipeId, favorited: next });
      }}
    />
  );
}
