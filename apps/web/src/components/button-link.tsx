"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonVariants, cn } from "@sverg84/kkds-react";

type ButtonLinkProps = ComponentProps<typeof Link> &
  NonNullable<Parameters<typeof buttonVariants>[0]>;

/**
 * A navigation link styled as a KKDS Button. KKDS `Button render={<Link />}`
 * adds role="button", so screen readers would announce links as buttons;
 * this keeps the native link role.
 */
export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: Readonly<ButtonLinkProps>) {
  return (
    <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
