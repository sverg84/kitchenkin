import { useState } from "react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Info, Plus, SearchX } from "lucide-react-native";
import { Alert, Button, RecipeSearchBar } from "@sverg84/kkds-mobile";
import { useRecipes } from "@kk/client";
import { DEMO_READ_ONLY_MESSAGE } from "@kk/shared";

import { RecipeList } from "@/components/recipe-list";
import { ScreenTitle } from "@/components/screen-title";
import { authClient } from "@/lib/auth/auth-client";
import { DEMO_MODE } from "@/lib/demo-mode";
import { useDebouncedValue } from "@/lib/use-debounced-value";

export default function RecipesScreen() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search.trim());
  const query = useRecipes(term || null);
  const canCreate = !DEMO_MODE && Boolean(session?.user);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
      <RecipeList
        query={query}
        header={
          <>
            <ScreenTitle
              action={
                canCreate ? (
                  <Button size="icon" icon={Plus} aria-label="New recipe" onPress={() => router.push("/recipe/new")}>
                    {null}
                  </Button>
                ) : null
              }
            >
              Recipes
            </ScreenTitle>
            {DEMO_MODE ? <Alert icon={Info} title="Demo" description={DEMO_READ_ONLY_MESSAGE} /> : null}
            <RecipeSearchBar value={search} onValueChange={setSearch} />
          </>
        }
        emptyIcon={term ? SearchX : undefined}
        emptyTitle={term ? `No recipes match "${term}"` : "No recipes yet"}
        emptyDescription={term ? "Try another word, or clear the search." : "Recipes people share show up here."}
      />
    </SafeAreaView>
  );
}
