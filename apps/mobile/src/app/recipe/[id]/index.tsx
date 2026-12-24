import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Pencil, Trash2, TriangleAlert } from "lucide-react-native";
import {
  Alert,
  AlertDialog,
  AllergenList,
  Button,
  CategoryBadge,
  Empty,
  Heading,
  IngredientList,
  RecipeAuthor,
  RecipeImage,
  RecipeMetadata,
  RecipeSteps,
  SectionHeading,
  ServingsStepper,
  Skeleton,
  Text,
  announce,
} from "@sverg84/kkds-mobile";
import { useDeleteRecipe, useRecipe } from "@kk/client";
import { formatRecipeTagLabel } from "@kk/shared";

import { renderExpoImage } from "@/components/expo-image";
import { errorDescription } from "@/components/recipe-list";
import { FavoriteToggle } from "@/components/favorite-toggle";
import { authClient } from "@/lib/auth/auth-client";
import { DEMO_MODE } from "@/lib/demo-mode";
import { resolveImageUrl } from "@/lib/api";

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: recipe, isPending, error, refetch } = useRecipe(id);
  const { data: session } = authClient.useSession();
  const deleteRecipe = useDeleteRecipe();
  const [servings, setServings] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (isPending) {
    return (
      <View style={styles.page} aria-busy accessibilityLabel="Loading recipe">
        <Skeleton
          height={null}
          radius={12}
          style={{ aspectRatio: 16 / 9, width: "100%" }}
        />
        <Skeleton width="70%" height={32} />
        <Skeleton width="50%" />
        <Skeleton width="90%" />
      </View>
    );
  }
  if (error || !recipe) {
    return (
      <Empty
        icon={TriangleAlert}
        title="Couldn't load this recipe"
        description={error ? errorDescription(error) : undefined}
      >
        <Button variant="outline" onPress={() => void refetch()}>
          Try again
        </Button>
      </Empty>
    );
  }

  const isOwner = !DEMO_MODE && session?.user?.id === recipe.author.id;
  const shownServings = servings ?? recipe.servings;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen
        options={{
          title: recipe.title,
          headerRight: () => (
            <FavoriteToggle
              recipeId={recipe.id}
              recipeTitle={recipe.title}
              favorited={recipe.isFavorited}
            />
          ),
        }}
      />
      <RecipeImage
        src={resolveImageUrl(recipe.image?.src)}
        alt=""
        priority
        renderImage={renderExpoImage}
      />
      <Heading level={1} size="2xl">
        {recipe.title}
      </Heading>
      <RecipeAuthor name={recipe.author.name} size="sm" />
      <RecipeMetadata
        prepMinutes={recipe.prepMinutes}
        cookMinutes={recipe.cookMinutes}
        servings={recipe.servings}
        yieldLabel={recipe.yieldLabel}
      />
      {recipe.tags.length > 0 ? (
        <View style={styles.tags} role="list" aria-label="Tags">
          {recipe.tags.map((tag) => (
            <View key={tag} role="listitem">
              <CategoryBadge label={formatRecipeTagLabel(tag)} />
            </View>
          ))}
        </View>
      ) : null}
      {recipe.description ? <Text>{recipe.description}</Text> : null}
      <AllergenList allergens={recipe.allergens} headingLevel={2} />
      {isOwner ? (
        <View style={styles.actions}>
          <Button
            variant="outline"
            icon={Pencil}
            onPress={() => router.push(`/recipe/${recipe.id}/edit`)}
          >
            Edit
          </Button>
          <Button
            variant="outline"
            icon={Trash2}
            onPress={() => setConfirmDelete(true)}
          >
            Delete
          </Button>
        </View>
      ) : null}
      {deleteError ? (
        <Alert
          variant="destructive"
          icon={TriangleAlert}
          title="Couldn't delete the recipe"
          description={deleteError}
        />
      ) : null}

      <SectionHeading
        trailing={
          <ServingsStepper
            value={shownServings}
            onValueChange={setServings}
            min={1}
            max={100}
            hideLabel
          />
        }
      >
        Ingredients
      </SectionHeading>
      <IngredientList
        ingredients={recipe.ingredients}
        scale={shownServings / recipe.servings}
        checkable
      />
      <RecipeSteps title="Instructions" steps={recipe.instructions} />

      <AlertDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${recipe.title}?`}
        description="This can't be undone."
        confirmLabel="Delete recipe"
        destructive
        onConfirm={async () => {
          setDeleteError(null);
          try {
            await deleteRecipe.mutateAsync(recipe.id);
            setConfirmDelete(false);
            announce("Recipe deleted");
            router.back();
          } catch (err) {
            setConfirmDelete(false);
            setDeleteError(err instanceof Error ? err.message : "Try again.");
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16, paddingBottom: 48 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  actions: { flexDirection: "row", gap: 8 },
});
