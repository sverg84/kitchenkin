import { Image } from "expo-image";
import type { RecipeImageRenderProps } from "@sverg84/kkds-mobile";

/** KKDS `renderImage` with expo-image: disk cache and a short fade-in. */
export function renderExpoImage({
  uri,
  alt,
  priority,
  style,
  onError,
}: RecipeImageRenderProps) {
  return (
    <Image
      source={{ uri }}
      style={style}
      contentFit="cover"
      transition={150}
      priority={priority ? "high" : "normal"}
      accessibilityLabel={alt || undefined}
      accessible={alt !== ""}
      onError={onError}
    />
  );
}
