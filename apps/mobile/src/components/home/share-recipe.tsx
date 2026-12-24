import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { Button, Text, useKkdsTheme } from "@sverg84/kkds-mobile";

import { HomeSection, SectionTitle } from "@/components/home/home-section";
import { authClient } from "@/lib/auth/auth-client";

/** Opens the new-recipe form, by way of sign-in for people who are signed out. */
export function ShareRecipe() {
  const router = useRouter();
  const theme = useKkdsTheme();
  const { data: session, isPending } = authClient.useSession();

  const share = async () => {
    // Just after launch the session may still be loading: wait for the answer.
    const current = isPending
      ? (await authClient.getSession().catch(() => null))?.data
      : session;
    if (current?.user) router.push("/recipe/new");
    else router.push({ pathname: "/sign-in", params: { next: "/recipe/new" } });
  };

  return (
    <HomeSection background="primary">
      <SectionTitle color="primaryForeground">
        What’s the dish everyone asks you for?
      </SectionTitle>
      <Text size="lg" weight="medium" color="primaryForeground">
        Put it where they can find it. Your recipes and your favorites stay
        together on your profile.
      </Text>
      <View
        style={{
          backgroundColor: theme.colors.background,
          borderRadius: theme.tokens.radius.md,
        }}
      >
        <Button variant="outline" size="lg" onPress={() => void share()}>
          Share a recipe
        </Button>
      </View>
      {session?.user ? null : (
        <Text size="sm" weight="medium" color="primaryForeground">
          Sign in with Google or Reddit.
        </Text>
      )}
      <Image
        source={require("../../../assets/images/home/cookies.jpg")}
        style={styles.photo}
        contentFit="cover"
        accessible
        accessibilityLabel="A plate piled with chocolate chip cookies"
      />
    </HomeSection>
  );
}

const styles = StyleSheet.create({
  // Runs off the bottom of the section, which clips it.
  photo: {
    width: "100%",
    maxWidth: 480,
    aspectRatio: 1,
    borderRadius: 9999,
    alignSelf: "center",
    marginTop: 12,
    marginBottom: -120,
  },
});
