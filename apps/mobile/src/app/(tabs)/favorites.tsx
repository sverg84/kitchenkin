import { useRouter } from "expo-router";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Heart } from "lucide-react-native";
import { Button, Empty } from "@sverg84/kkds-mobile";
import { useFavoriteRecipes } from "@kk/client";

import { RecipeList } from "@/components/recipe-list";
import { ScreenTitle } from "@/components/screen-title";
import { authClient } from "@/lib/auth/auth-client";
import { DEMO_MODE } from "@/lib/demo-mode";

export default function FavoritesScreen() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const query = useFavoriteRecipes({ enabled: signedIn });

  if (!signedIn) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
          <ScreenTitle>Favorites</ScreenTitle>
          {isPending ? null : (
            <Empty
              icon={Heart}
              title={
                DEMO_MODE
                  ? "Favorites are off in the demo"
                  : "Save recipes you love"
              }
              description={
                DEMO_MODE
                  ? undefined
                  : "Sign in, then tap the heart on any recipe."
              }
            >
              {DEMO_MODE ? null : (
                <Button onPress={() => router.push("/sign-in")}>Sign in</Button>
              )}
            </Empty>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
      <RecipeList
        query={query}
        header={<ScreenTitle>Favorites</ScreenTitle>}
        emptyIcon={Heart}
        emptyTitle="No favorites yet"
        emptyDescription="Tap the heart on a recipe to keep it here."
      />
    </SafeAreaView>
  );
}
