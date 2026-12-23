"use client";

import { useTransition } from "react";

import { Card, CardContent, CardFooter } from "@sverg84/kkds-web";

import { AuthSwitchLink } from "./auth-switch-link";
import OAuthSection from "./oauth-section";

export function RegisterForm() {
  const [isLoading, startTransition] = useTransition();

  return (
    <Card>
      <CardContent className="flex flex-col gap-y-4">
        <OAuthSection
          action="register"
          isLoading={isLoading}
          startTransition={startTransition}
        />
      </CardContent>
      <CardFooter className="flex justify-center border-t px-6 pt-4">
        <div className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <AuthSwitchLink href="/login">Sign in</AuthSwitchLink>
        </div>
      </CardFooter>
    </Card>
  );
}
