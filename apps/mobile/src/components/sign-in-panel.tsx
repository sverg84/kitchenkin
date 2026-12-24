import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Text, TextField } from "@sverg84/kkds-mobile";
import { queryKeys } from "@kk/shared";

import { authClient } from "@/lib/auth/auth-client";
import { useSocialSignIn } from "@/lib/auth/social-sign-in";

/**
 * Local end-to-end tests only: email sign-in for a seeded test account.
 * The server accepts it only with KK_E2E_AUTH=1 outside production.
 */
const E2E_AUTH = process.env.EXPO_PUBLIC_E2E_AUTH === "1";

/** Google and Reddit sign-in (and the test-only email form in E2E builds). */
export function SignInPanel({ onSignedIn }: { onSignedIn?: () => void }) {
  const queryClient = useQueryClient();
  const google = useSocialSignIn("google");
  const reddit = useSocialSignIn("reddit");
  const providers = [
    { label: "Google", ...google },
    { label: "Reddit", ...reddit },
  ];
  const anyBusy = providers.some((p) => p.status === "busy");
  const error = providers.map((p) => p.error).find(Boolean) ?? null;

  const finish = async () => {
    // Lists carry isFavorited for the viewer: refetch them as this user.
    await queryClient.invalidateQueries({ queryKey: queryKeys.recipes.all });
    onSignedIn?.();
  };

  return (
    <View style={styles.panel}>
      <Text size="sm" tone="muted">
        Sign in to save favorites and share your own recipes.
      </Text>
      {providers.map((provider) => (
        <Button
          key={provider.label}
          variant="outline"
          loading={provider.status === "busy"}
          disabled={anyBusy || provider.status === "unconfigured"}
          onPress={async () => {
            await provider.signIn();
            const session = await authClient.getSession().catch(() => null);
            if (session?.data?.user) await finish();
          }}
        >
          {`Continue with ${provider.label}`}
        </Button>
      ))}
      {error ? (
        <Alert
          variant="destructive"
          title="Couldn't sign in"
          description={error}
        />
      ) : null}
      {E2E_AUTH ? <TestSignIn onSignedIn={finish} /> : null}
    </View>
  );
}

function TestSignIn({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={styles.panel}>
      <Text size="sm" weight="semibold">
        Test account (local E2E only)
      </Text>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <Button
        loading={busy}
        onPress={async () => {
          setBusy(true);
          setError(null);
          try {
            const result = await authClient.signIn.email({ email, password });
            if (result.error)
              setError(result.error.message ?? "Couldn't sign in");
            else await onSignedIn();
          } catch {
            setError(
              "Couldn't reach KitchenKin. Check your connection and try again.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        Sign in with email
      </Button>
      {error ? (
        <Alert
          variant="destructive"
          title="Couldn't sign in"
          description={error}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
});
