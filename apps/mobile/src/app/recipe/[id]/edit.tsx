import { useLocalSearchParams } from "expo-router";
import { TriangleAlert } from "lucide-react-native";
import { Empty, Spinner } from "@sverg84/kkds-mobile";
import { useRecipe } from "@kk/client";

import { RecipeFormScreen } from "@/components/recipe-form-screen";
import { errorDescription } from "@/components/recipe-list";

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe, isPending, error } = useRecipe(id);
  if (isPending)
    return (
      <Spinner label="Loading recipe" size="large" style={{ padding: 48 }} />
    );
  if (error || !recipe) {
    return (
      <Empty
        icon={TriangleAlert}
        title="Couldn't load this recipe"
        description={error ? errorDescription(error) : undefined}
      />
    );
  }
  return <RecipeFormScreen type="update" initialRecipe={recipe} />;
}
