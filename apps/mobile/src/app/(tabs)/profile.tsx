import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { CookingPot, LogOut, Plus } from "lucide-react-native";
import {
  Avatar,
  Button,
  Card,
  Heading,
  Select,
  Text,
  useKkdsTheme,
  type ThemePreference,
} from "@sverg84/kkds-mobile";
import { useMyRecipes } from "@kk/client";
import { signOutAndClearQueries } from "@kk/shared";

import { RecipeList } from "@/components/recipe-list";
import { ScreenTitle } from "@/components/screen-title";
import { SignInPanel } from "@/components/sign-in-panel";
import { authClient } from "@/lib/auth/auth-client";
import { DEMO_MODE } from "@/lib/demo-mode";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Match device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function ThemeSetting() {
  const theme = useKkdsTheme();
  return (
    <Select
      label="Appearance"
      value={theme.preference}
      onValueChange={theme.setPreference}
      options={THEME_OPTIONS}
    />
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const myRecipes = useMyRecipes({ enabled: Boolean(user) });

  if (!user) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <ScrollView
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          <ScreenTitle>Profile</ScreenTitle>
          {isPending || DEMO_MODE ? null : (
            <Card>
              <Heading level={2} size="lg">
                Sign in
              </Heading>
              <SignInPanel />
            </Card>
          )}
          <ThemeSetting />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const name = user.name || user.email;
  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
      <RecipeList
        query={myRecipes}
        showFavorites={false}
        header={
          <>
            <ScreenTitle>Profile</ScreenTitle>
            <Card>
              <View style={styles.user}>
                <Avatar name={name} imageUrl={user.image} size={48} />
                <View style={{ flex: 1 }}>
                  <Text weight="semibold">{name}</Text>
                  {user.name ? (
                    <Text size="sm" tone="muted">
                      {user.email}
                    </Text>
                  ) : null}
                </View>
              </View>
              <ThemeSetting />
              <Button
                variant="outline"
                icon={LogOut}
                onPress={() =>
                  void signOutAndClearQueries(authClient, queryClient)
                }
              >
                Sign out
              </Button>
            </Card>
            <Heading level={2}>My recipes</Heading>
          </>
        }
        emptyIcon={CookingPot}
        emptyTitle="No recipes yet"
        emptyDescription="Recipes you share show up here."
        emptyAction={
          <Button icon={Plus} onPress={() => router.push("/recipe/new")}>
            New recipe
          </Button>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16 },
  user: { flexDirection: "row", alignItems: "center", gap: 12 },
});
