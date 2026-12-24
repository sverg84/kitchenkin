import { useEffect, useState } from "react";
import {
  Quicksand_400Regular,
  Quicksand_500Medium,
  Quicksand_600SemiBold,
  Quicksand_700Bold,
  useFonts,
} from "@expo-google-fonts/quicksand";
import { QueryClientProvider } from "@tanstack/react-query";
import { SplashScreen, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { KkdsThemeProvider, useKkdsTheme } from "@sverg84/kkds-mobile";
import { KkClientProvider } from "@kk/client";

import { mobileApiClient } from "@/lib/api-client";
import { authClient } from "@/lib/auth/auth-client";
import { navigationTheme } from "@/lib/navigation-theme";
import { createMobileQueryClient } from "@/lib/query/get-query-client";
import { useThemePreference } from "@/lib/theme-preference";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Quicksand_400Regular,
    Quicksand_500Medium,
    Quicksand_600SemiBold,
    Quicksand_700Bold,
  });
  const theme = useThemePreference();
  const [queryClient] = useState(createMobileQueryClient);
  // A font that fails to load falls back to the system font; don't block on it.
  const ready = (fontsLoaded || Boolean(fontError)) && theme.loaded;

  useEffect(() => {
    // Warms the session cache; offline is fine, the screens show their own errors.
    authClient.getSession().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <KkClientProvider apiClient={mobileApiClient}>
        <KkdsThemeProvider
          preference={theme.preference}
          onPreferenceChange={theme.setPreference}
        >
          <AppStack />
        </KkdsThemeProvider>
      </KkClientProvider>
    </QueryClientProvider>
  );
}

function AppStack() {
  const theme = useKkdsTheme();
  return (
    <ThemeProvider value={navigationTheme(theme)}>
      <StatusBar style={theme.scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerTintColor: theme.colors.primaryText,
          headerTitleStyle: {
            fontFamily: theme.fonts.semibold,
            color: theme.colors.foreground,
          },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, title: "KitchenKin" }}
        />
        {/* "Back", because any of the tabs can be behind it. */}
        <Stack.Screen
          name="recipe/[id]/index"
          options={{ title: "", headerBackTitle: "Back" }}
        />
        <Stack.Screen
          name="recipe/[id]/edit"
          options={{ title: "Edit recipe", presentation: "modal" }}
        />
        <Stack.Screen
          name="recipe/new"
          options={{ title: "New recipe", presentation: "modal" }}
        />
        <Stack.Screen
          name="sign-in"
          options={{ title: "Sign in", presentation: "modal" }}
        />
      </Stack>
    </ThemeProvider>
  );
}
