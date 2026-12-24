import { expo } from "@better-auth/expo";
import { redisStorage } from "@better-auth/redis-storage";
import type { BetterAuthOptions } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@kk/db";
import { getRedis } from "@kk/redis";
import { isDemoMode } from "@kk/shared";

import { envStr, requireEnv } from "./auth-env";
import { resilientSecondaryStorage } from "./resilient-secondary-storage";

/** Read-only demo: no sign-in providers, so no sessions and no Redis. */
const demoMode = isDemoMode();

/**
 * Local end-to-end tests (apps/mobile/e2e): email + password sign-in for a
 * seeded test account, so simulator flows can sign in without OAuth. Off in
 * every production build (Vercel builds Preview deployments with
 * NODE_ENV=production too) and in the demo; OAuth and Redis become optional.
 */
export const e2eAuth =
  process.env.KK_E2E_AUTH === "1" &&
  process.env.NODE_ENV !== "production" &&
  !demoMode;

function socialProviders() {
  if (demoMode) return {};
  const configured = (id: string, secret: string) =>
    Boolean(envStr([id]) && envStr([secret]));
  // In E2E mode a provider without credentials is left out instead of failing startup.
  const include = (id: string, secret: string) =>
    !e2eAuth || configured(id, secret);
  return {
    ...(include("AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET")
      ? {
          google: {
            clientId: requireEnv(["AUTH_GOOGLE_ID"]),
            clientSecret: requireEnv(["AUTH_GOOGLE_SECRET"]),
          },
        }
      : {}),
    ...(include("AUTH_REDDIT_ID", "AUTH_REDDIT_SECRET")
      ? {
          reddit: {
            clientId: requireEnv(["AUTH_REDDIT_ID"]),
            clientSecret: requireEnv(["AUTH_REDDIT_SECRET"]),
          },
        }
      : {}),
  };
}

function createSecondaryStorage() {
  requireEnv(["REDIS_URL"]);
  return resilientSecondaryStorage(
    redisStorage({
      client: getRedis()!,
      keyPrefix: "kk-auth:",
    }),
  );
}

/** Public origin for OAuth redirects and Expo `baseURL` must match Better Auth `baseURL`. */
function appBaseURL(): string {
  return (
    envStr(["BETTER_AUTH_URL", "NEXT_PUBLIC_APP_ORIGIN", "AUTH_URL"]) ||
    "http://localhost:3000"
  );
}

function trustedOrigins(): string[] {
  const fromEnv = envStr(["BETTER_AUTH_TRUSTED_ORIGINS"]);
  const extra = fromEnv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const out = new Set<string>([
    ...extra,
    appBaseURL(),
    envStr(["EXPO_PUBLIC_WEB_ORIGIN", "EXPO_PUBLIC_APP_ORIGIN"]),
    "kitchenkin://",
    "kitchenkin://*",
  ]);

  if (process.env.NODE_ENV === "development") {
    out.add("http://localhost:3000");
    out.add("http://127.0.0.1:3000");
    out.add("exp://");
  }

  out.delete("");
  return [...out];
}

/**
 * Shared Better Auth configuration (plugins **excluding** Next-only {@link nextCookies}).
 * Imported by `./server.ts` and merged in `./next.ts` (`apps/web`).
 */
export const kitchenKinBetterAuthOptions = {
  appName: "KitchenKin",
  baseURL: appBaseURL(),
  basePath: "/api/auth",
  secret: requireEnv(["AUTH_SECRET"]),
  trustedOrigins: trustedOrigins(),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: e2eAuth },
  socialProviders: socialProviders(),
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "reddit"],
    },
  },
  secondaryStorage:
    demoMode || (e2eAuth && !envStr(["REDIS_URL"]))
      ? undefined
      : createSecondaryStorage(),
  verification: {
    storeInDatabase: true,
  },
  session: {
    storeSessionInDatabase: true,
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  plugins: [expo()],
} satisfies BetterAuthOptions;
