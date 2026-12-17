/**
 * Public read-only demo deployment (e.g. demo.kitchenkin.app).
 *
 * Set `KITCHENKIN_DEMO_MODE=true` on the demo deployment only. When on:
 * - `apps/web/src/proxy.ts` rejects sign-in and every non-GET request;
 * - `@kk/domain` mutations and image upload throw {@link DEMO_READ_ONLY_MESSAGE};
 * - `@kk/auth` registers no sign-in providers and skips Redis;
 * - the web layout shows a demo banner.
 *
 * Read on the server only; client components get it from `DemoModeProvider`.
 */
export function isDemoMode(): boolean {
  return process.env.KITCHENKIN_DEMO_MODE === "true";
}

export const DEMO_READ_ONLY_MESSAGE =
  "This is a read-only demo. Sign-in and editing are disabled.";
