"use client";

import Link from "next/link";
import { ButtonLink, cn } from "@sverg84/kkds-web";

import { useDemoMode } from "@/components/demo/demo-mode";
import { useSession } from "@/hooks/use-session";

/**
 * Site links in the header. Signed out, "Sign In" and "Sign Up" fill a phone's
 * header, so the link waits for `sm`; every page has its own way to the list.
 */
export function MainNav() {
  const { data: session } = useSession();
  const demoMode = useDemoMode();
  const hasRoom = demoMode || Boolean(session?.user);

  return (
    <nav aria-label="Main" className={cn(!hasRoom && "hidden sm:block")}>
      <ButtonLink render={<Link href="/recipes" />} variant="ghost" size="sm">
        Recipes
      </ButtonLink>
    </nav>
  );
}
