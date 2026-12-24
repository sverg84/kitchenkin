import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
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

/** Every recipe, newest first. Opens with `?search=` filled in when Home sends one. */
export default function RecipesScreen() {
  const router = useRouter();
  const { search: requested } = useLocalSearchParams<{ search?: string }>();
  const { data: session } = authClient.useSession();
  const [search, setSearch] = useState(requested ?? "");
  /** How many searches Home has sent: a new one starts at the top of the list. */
  const [requests, setRequests] = useState(0);
  const term = useDebouncedValue(search.trim());
  const query = useRecipes(term || null);
  const canCreate = !DEMO_MODE && Boolean(session?.user);

  useEffect(() => {
    if (requested === undefined) return;
    // Copies a one-time route param into editable state, then clears the param.
    // oxlint-disable-next-line react/set-state-in-effect
    setSearch(requested);
    setRequests((count) => count + 1);
    // Used up, so sending the same search again counts as a new one.
    router.setParams({ search: undefined });
  }, [requested, router]);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
      <RecipeList
        key={requests}
        query={query}
        header={
          <>
            <ScreenTitle
              action={
                canCreate ? (
                  <Button
                    size="icon"
                    icon={Plus}
                    aria-label="New recipe"
                    onPress={() => router.push("/recipe/new")}
                  >
                    {null}
                  </Button>
                ) : null
              }
            >
              Recipes
            </ScreenTitle>
            {DEMO_MODE ? (
              <Alert
                icon={Info}
                title="Demo"
                description={DEMO_READ_ONLY_MESSAGE}
              />
            ) : null}
            <RecipeSearchBar value={search} onValueChange={setSearch} />
          </>
        }
        emptyIcon={term ? SearchX : undefined}
        emptyTitle={term ? `No recipes match "${term}"` : "No recipes yet"}
        emptyDescription={
          term
            ? "Try another word, or clear the search."
            : "Recipes people share show up here."
        }
      />
    </SafeAreaView>
  );
}
