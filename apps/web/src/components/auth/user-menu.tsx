"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LogOut, Plus, User } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  ButtonLink,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Skeleton,
  getInitials,
} from "@sverg84/kkds-web";
import { signOutAndClearQueries } from "@kk/shared";
import { useQueryClient } from "@tanstack/react-query";

import { useDemoMode } from "@/components/demo/demo-mode";
import { useSession } from "@/hooks/use-session";
import { authClient } from "@/lib/auth/auth-client";

export function UserMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending } = useSession();
  const [isSigningOut, startTransition] = useTransition();
  const demoMode = useDemoMode();

  if (demoMode) {
    return null;
  }

  if (isPending) {
    return <Skeleton className="size-10 rounded-full" />;
  }

  if (!session?.user) {
    return (
      <nav aria-label="Account" className="flex gap-2">
        <ButtonLink render={<Link href="/login" />} variant="ghost" size="sm">
          Sign In
        </ButtonLink>
        <ButtonLink render={<Link href="/register" />} size="sm">
          Sign Up
        </ButtonLink>
      </nav>
    );
  }

  const user = session.user;
  const initials = getInitials(user.name) || "U";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="relative size-10 rounded-full p-0"
            // Starts with the visible text, so voice control finds it (WCAG 2.5.3).
            aria-label={`${initials}, account menu`}
          />
        }
      >
        <Avatar className="size-10">
          <AvatarImage src={user.image ?? undefined} alt="" />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-1">
            <span className="text-sm font-medium text-foreground">
              {user.name}
            </span>
            <span className="text-xs font-normal">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/profile" />}>
          <User aria-hidden="true" />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/recipe/new" />}>
          <Plus aria-hidden="true" />
          Create Recipe
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isSigningOut}
          onClick={() =>
            startTransition(async () => {
              await signOutAndClearQueries(authClient, queryClient, {
                onSuccess: () => {
                  router.push("/");
                },
              });
            })
          }
        >
          <LogOut aria-hidden="true" />
          {isSigningOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
