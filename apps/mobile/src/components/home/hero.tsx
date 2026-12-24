import { useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import {
  AllergenList,
  Button,
  Card,
  Heading,
  RecipeMetadata,
  RecipeSearchBar,
  Text,
} from "@sverg84/kkds-mobile";
import { HOME_EXAMPLE_RECIPE, HOME_SUGGESTIONS } from "@kk/shared";

import { HEADING_MAX_SCALE, HomeSection } from "@/components/home/home-section";

/** What KitchenKin is, with a search that opens its results on the Recipes tab. */
export function Hero() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const openRecipes = (search: string) => {
    Keyboard.dismiss();
    // Home stays mounted behind the Recipes tab; don't keep an old search here.
    setQuery("");
    router.navigate({ pathname: "/recipes", params: { search } });
  };

  return (
    <HomeSection>
      <Heading
        level={1}
        weight="bold"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
        style={styles.title}
      >
        What are you cooking tonight?
      </Heading>
      <Text size="lg" tone="muted">
        KitchenKin is a shared recipe box for home cooks. Find something to
        make, keep the ones you love, and add your own.
      </Text>
      <View style={styles.search}>
        <RecipeSearchBar
          value={query}
          onValueChange={setQuery}
          onSubmit={(value) => openRecipes(value.trim())}
        />
        <Button size="lg" onPress={() => openRecipes(query.trim())}>
          Find recipes
        </Button>
      </View>
      <View style={styles.suggestions}>
        <Text size="sm" tone="muted">
          Try
        </Text>
        {HOME_SUGGESTIONS.map((term) => (
          <Button
            key={term}
            variant="outline"
            aria-label={`Search for ${term}`}
            onPress={() => openRecipes(term)}
          >
            {term}
          </Button>
        ))}
      </View>
      <Button
        variant="link"
        style={styles.link}
        onPress={() => openRecipes("")}
      >
        Browse all recipes
      </Button>
      <View>
        <Image
          source={require("../../../assets/images/home/pad-thai.jpg")}
          style={styles.photo}
          contentFit="cover"
          priority="high"
          accessible
          accessibilityLabel={HOME_EXAMPLE_RECIPE.photoAlt}
        />
        {/* An example of what a recipe shows, not a link: it may not exist here. */}
        <Card style={styles.caption}>
          <Text size="lg" weight="semibold">
            {HOME_EXAMPLE_RECIPE.title}
          </Text>
          <RecipeMetadata
            prepMinutes={HOME_EXAMPLE_RECIPE.prepMinutes}
            cookMinutes={HOME_EXAMPLE_RECIPE.cookMinutes}
          />
          <AllergenList
            variant="inline"
            allergens={HOME_EXAMPLE_RECIPE.allergens}
          />
        </Card>
      </View>
    </HomeSection>
  );
}

const styles = StyleSheet.create({
  // Above the KKDS type scale, like the web page's title.
  title: { fontSize: 40, lineHeight: 44 },
  search: { gap: 8 },
  suggestions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  photo: {
    width: "100%",
    maxWidth: 480,
    aspectRatio: 1,
    borderRadius: 9999,
    alignSelf: "center",
  },
  caption: {
    gap: 10,
    marginTop: -72,
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
});
