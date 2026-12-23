"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { safeReturnPath, signInHref } from "@/lib/auth/return-path";

type Props = Readonly<{ href: "/login" | "/register"; children: string }>;

const className =
  "font-medium text-primary-text underline underline-offset-4";

/** Link between login and sign-up that keeps the page to return to. */
export function AuthSwitchLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={props.href} className={className}>
          {props.children}
        </Link>
      }
    >
      <LinkWithReturn {...props} />
    </Suspense>
  );
}

function LinkWithReturn({ href, children }: Props) {
  const next = safeReturnPath(useSearchParams().get("next"));
  return (
    <Link href={signInHref(href, next)} className={className}>
      {children}
    </Link>
  );
}
