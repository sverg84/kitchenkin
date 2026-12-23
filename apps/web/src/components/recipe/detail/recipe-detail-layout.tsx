import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@sverg84/kkds-web/server";

interface RecipeDetailLayoutProps {
  /** The recipe photo (or its placeholder). */
  media: ReactNode;
  /** Buttons under the photo; omit to leave the row out entirely. */
  actions?: ReactNode;
  /** Title, author, tags, metadata, allergens, ingredients and steps. */
  children: ReactNode;
  /** Set on the loading skeleton. */
  busy?: boolean;
}

/**
 * Page frame shared by the recipe page and its loading skeleton, so both
 * have the same structure at every width: one column below `lg`, photo and
 * details side by side from `lg` up.
 */
export function RecipeDetailLayout({
  media,
  actions,
  children,
  busy,
}: Readonly<RecipeDetailLayoutProps>) {
  return (
    <main
      className="mx-auto max-w-7xl px-4 py-8"
      aria-busy={busy ? true : undefined}
    >
      <ButtonLink
        render={<Link href="/recipes" />}
        variant="ghost"
        className="mb-4"
      >
        <ArrowLeft aria-hidden="true" />
        Back to recipes
      </ButtonLink>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-y-8">
          {media}
          {actions ? (
            <div className="flex gap-x-2 self-center">{actions}</div>
          ) : null}
        </div>
        <div className="flex flex-col gap-4">{children}</div>
      </div>
    </main>
  );
}
