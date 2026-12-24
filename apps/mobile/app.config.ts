import type { ExpoConfig } from "expo/config";

/**
 * KitchenKin mobile. Every plugin here belongs to a module that Expo Go
 * bundles, so the app runs in Expo Go as-is; `bun run check:expo-go`
 * enforces that (see scripts/check-expo-go.ts).
 */
const config: ExpoConfig = {
  name: "KitchenKin",
  slug: "kitchenkin",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "kitchenkin",
  userInterfaceStyle: "automatic",
  ios: {
    bundleIdentifier: "app.kitchenkin",
    supportsTablet: true,
  },
  android: {
    package: "app.kitchenkin",
    adaptiveIcon: {
      backgroundColor: "#F4F5E4",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 160,
        backgroundColor: "#F4F5E4",
        dark: { backgroundColor: "#1C1208" },
      },
    ],
    "expo-secure-store",
    "expo-font",
    "expo-image",
    "expo-status-bar",
    "expo-web-browser",
    [
      "expo-image-picker",
      {
        photosPermission:
          "KitchenKin uses your photos to add a picture to a recipe.",
        cameraPermission:
          "KitchenKin uses the camera to photograph your dish for a recipe.",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
