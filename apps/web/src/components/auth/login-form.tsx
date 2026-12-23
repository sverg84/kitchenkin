"use client";

import { useTransition } from "react";

import { Card, CardContent, CardFooter } from "@sverg84/kkds-web";

import { AuthSwitchLink } from "./auth-switch-link";
import OAuthSection from "./oauth-section";

export function LoginForm() {
  const [isLoading, startTransition] = useTransition();

  return (
    <Card>
      <CardContent className="flex flex-col gap-y-4">
        <OAuthSection
          action="login"
          isLoading={isLoading}
          startTransition={startTransition}
        />
      </CardContent>
      <CardFooter className="flex justify-center border-t px-6 pt-4">
        <div className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <AuthSwitchLink href="/register">Sign up</AuthSwitchLink>
        </div>
      </CardFooter>
    </Card>
  );
}
