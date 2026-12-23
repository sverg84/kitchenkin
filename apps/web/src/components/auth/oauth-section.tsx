"use client";

import { useState, type TransitionStartFunction } from "react";
import { FaGoogle, FaReddit } from "react-icons/fa6";

import { Alert, AlertDescription } from "@sverg84/kkds-web";

import { authClient } from "@/lib/auth/auth-client";
import { safeReturnPath } from "@/lib/auth/return-path";

import OAuthButton from "./oauth-button";

type SocialProvider = "google" | "reddit";

type Props = Readonly<{
  action: "login" | "register";
  isLoading: boolean;
  startTransition: TransitionStartFunction;
}>;

export default function OAuthSection({
  action,
  isLoading,
  startTransition,
}: Props) {
  const actionText = action === "register" ? "Sign up" : "Sign in";
  const [error, setError] = useState<string | null>(null);

  async function signInWith(provider: SocialProvider) {
    setError(null);
    // Read on click rather than while rendering, so it's never too early.
    const next = new URLSearchParams(window.location.search).get("next");
    const { error: authError } = await authClient.signIn.social({
      provider,
      callbackURL: safeReturnPath(next),
    });
    if (authError) {
      setError(authError.message ?? `${actionText} failed`);
    }
  }

  function handleSocial(provider: SocialProvider) {
    startTransition(async () => {
      try {
        await signInWith(provider);
      } catch (e) {
        setError(e instanceof Error ? e.message : `${actionText} failed`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-y-4 mb-6">
      {error ? (
        <Alert variant="destructive" live="assertive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <OAuthButton
        disabled={isLoading}
        label={`${actionText} with Google`}
        Icon={FaGoogle}
        onClick={() => handleSocial("google")}
      />
      <OAuthButton
        disabled={isLoading}
        label={`${actionText} with Reddit`}
        Icon={FaReddit}
        onClick={() => handleSocial("reddit")}
      />
    </div>
  );
}
