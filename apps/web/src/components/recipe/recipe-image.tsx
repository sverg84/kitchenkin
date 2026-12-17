"use client";

import Image from "next/image";
import {
  RecipeImage as KkdsRecipeImage,
  type RecipeImageRenderProps,
} from "@sverg84/kkds-react";

/** `RecipeImage.renderImage` for next/image. KKDS owns the frame and placeholder. */
export function renderNextImage({
  src,
  alt,
  priority,
  className,
}: RecipeImageRenderProps) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
      priority={priority}
      className={className}
    />
  );
}

/**
 * A recipe's photo, or the KKDS placeholder when it has none. Client-side
 * because `renderImage` is a function, which a Server Component can't pass.
 */
export function RecipeImage({
  recipe,
  priority,
  className,
}: Readonly<{
  recipe: { title: string; image?: { src?: string | null } | null };
  priority?: boolean;
  className?: string;
}>) {
  return (
    <KkdsRecipeImage
      src={recipe.image?.src}
      alt={recipe.title}
      priority={priority}
      className={className}
      renderImage={renderNextImage}
    />
  );
}
