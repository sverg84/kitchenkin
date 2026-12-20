import { useRouter } from "expo-router";
import { ScrollView } from "react-native";

import { SignInPanel } from "@/components/sign-in-panel";

export default function SignInScreen() {
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <SignInPanel onSignedIn={() => router.back()} />
    </ScrollView>
  );
}
