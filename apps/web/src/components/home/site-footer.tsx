import Link from "next/link";

import { PHOTO_CREDITS_URL, SOURCE_URL } from "@/lib/site-links";

const linkClassName =
  "inline-block rounded-sm py-1 underline underline-offset-4 hover:text-foreground";

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-6 text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">KitchenKin</span>
      <nav aria-label="Footer">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <Link href="/recipes" className={linkClassName}>
              Recipes
            </Link>
          </li>
          <li>
            <a href={SOURCE_URL} className={linkClassName}>
              Source
            </a>
          </li>
          <li>
            <a href={PHOTO_CREDITS_URL} className={linkClassName}>
              Photo credits
            </a>
          </li>
        </ul>
      </nav>
    </footer>
  );
}
