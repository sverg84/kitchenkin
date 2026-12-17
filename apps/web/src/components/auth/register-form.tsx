"use client";

import Link from "next/link";
import { useTransition } from "react";

import { Card, CardContent, CardFooter } from "@sverg84/kkds-react";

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
          <Link
            href="/login"
            className="font-medium text-primary-text underline underline-offset-4"
          >
            Sign in
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
