import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import type { KkdsTheme } from "@sverg84/kkds-mobile";

/** Headers, tab bars and screen backgrounds in KKDS colors. */
export function navigationTheme(theme: KkdsTheme): Theme {
  const base = theme.scheme === "dark" ? DarkTheme : DefaultTheme;
  const { colors } = theme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primaryText,
      background: colors.background,
      card: colors.background,
      text: colors.foreground,
      border: colors.border,
      notification: colors.primary,
    },
  };
}
