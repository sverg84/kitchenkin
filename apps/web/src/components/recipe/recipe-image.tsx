import Image from "next/image";
import type { RecipeImageRenderProps } from "@sverg84/kkds-react/server";

/**
 * `renderImage` for KKDS RecipeImage / RecipeCard: next/image filling the
 * frame KKDS owns. Plain module, so Server and Client Components can pass it.
 */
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
