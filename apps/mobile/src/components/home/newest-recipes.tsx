import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Text } from "@sverg84/kkds-mobile";
import { flattenRecipePages, useRecipes } from "@kk/client";

import { HomeSection, SectionTitle } from "@/components/home/home-section";
import { RecipeListCard } from "@/components/recipe-list-card";

/**
 * The three newest recipes, from the query the Recipes tab uses. Left out
 * while loading, when there are none, or when they can't be loaded: the rest
 * of the home screen works without them.
 */
export function NewestRecipes() {
  const router = useRouter();
  const { data } = useRecipes(null);
  const recipes = flattenRecipePages(data).slice(0, 3);
  if (recipes.length === 0) return null;

  return (
    <HomeSection>
      <SectionTitle>See what’s in it before you start</SectionTitle>
      <Text size="lg" tone="muted">
        Every card shows how long the recipe takes. KitchenKin also reads the
        ingredients and flags nine common allergens. The flags are automatic, so
        still check your labels.
      </Text>
      <View style={styles.cards}>
        {recipes.map((recipe) => (
          <RecipeListCard key={recipe.id} recipe={recipe} headingLevel={3} />
        ))}
      </View>
      <Button
        size="lg"
        onPress={() =>
          router.navigate({ pathname: "/recipes", params: { search: "" } })
        }
      >
        Browse all recipes
      </Button>
    </HomeSection>
  );
}

const styles = StyleSheet.create({
  cards: { gap: 16 },
});
