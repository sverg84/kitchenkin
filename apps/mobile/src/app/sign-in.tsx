import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView } from "react-native";

import { SignInPanel } from "@/components/sign-in-panel";

/** Sign-in, then back, or on to the new-recipe form with `?next=/recipe/new`. */
export default function SignInScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <SignInPanel
        // Links can open this screen, so only the one known path is followed.
        onSignedIn={() =>
          next === "/recipe/new" ? router.replace("/recipe/new") : router.back()
        }
      />
    </ScrollView>
  );
}
