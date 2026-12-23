"use client";

import Link from "next/link";
import { ButtonLink } from "@sverg84/kkds-web";

import { useSession } from "@/hooks/use-session";
import { signInHref } from "@/lib/auth/return-path";

/** Opens the recipe form, by way of sign-up for people who are signed out. */
export function ShareRecipeLink() {
  const { data: session, isPending } = useSession();
  const signedOut = !isPending && !session?.user;

  return (
    <>
      <ButtonLink
        // Until the session is known, the form page itself asks for sign-in.
        render={
          <Link
            href={
              signedOut ? signInHref("/register", "/recipe/new") : "/recipe/new"
            }
          />
        }
        variant="outline"
        size="lg"
        // The usual ring is too close to the coral behind it.
        className="mt-2 min-h-12 bg-background text-base text-foreground focus-visible:ring-primary-foreground"
      >
        Share a recipe
      </ButtonLink>
      {session?.user ? null : (
        <p className="text-sm font-medium">Sign up with Google or Reddit.</p>
      )}
    </>
  );
}
