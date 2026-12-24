import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import {
  Heading,
  useKkdsTheme,
  type HeadingProps,
  type KkdsTheme,
} from "@sverg84/kkds-mobile";

/**
 * The largest Dynamic Type sizes triple the text. Headings start large, so
 * they stop at double: past that, single words no longer fit on a phone.
 */
export const HEADING_MAX_SCALE = 2;

interface HomeSectionProps {
  /** Color role of the full-width band. Default: the page's background. */
  background?: keyof KkdsTheme["colors"];
  children: ReactNode;
}

/** A full-width band of the home screen, with its content in a readable column. */
export function HomeSection({
  background = "background",
  children,
}: HomeSectionProps) {
  const theme = useKkdsTheme();
  return (
    <View style={[styles.band, { backgroundColor: theme.colors[background] }]}>
      <View style={styles.column}>{children}</View>
    </View>
  );
}

/** A section's heading (level 2). */
export function SectionTitle({
  children,
  color,
}: {
  children: string;
  color?: HeadingProps["color"];
}) {
  return (
    <Heading
      level={2}
      size="3xl"
      weight="bold"
      color={color}
      maxFontSizeMultiplier={HEADING_MAX_SCALE}
    >
      {children}
    </Heading>
  );
}

const styles = StyleSheet.create({
  // Clips the photo that runs off the bottom of the last section.
  band: { overflow: "hidden", paddingHorizontal: 16, paddingVertical: 40 },
  column: { width: "100%", maxWidth: 640, alignSelf: "center", gap: 20 },
});
