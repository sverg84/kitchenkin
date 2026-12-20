import { StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Text } from "@sverg84/kkds-mobile";
import { queryKeys } from "@kk/shared";

import { authClient } from "@/lib/auth/auth-client";
import { useSocialSignIn } from "@/lib/auth/social-sign-in";

/** Google and Reddit sign-in. */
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
      {error ? <Alert variant="destructive" title="Couldn't sign in" description={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
});
