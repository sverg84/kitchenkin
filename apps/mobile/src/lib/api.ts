/**
 * The web app's origin, without a trailing slash. API paths carry their own
 * `/api` (`/api/recipes`), so it isn't part of this.
 */
export function resolveApiOrigin(): string {
  return (
    process.env.EXPO_PUBLIC_AUTH_ORIGIN?.trim().replace(/\/$/, "") ||
    "http://127.0.0.1:3000"
  );
}

/**
 * An image URL the phone can load. Uploaded photos are absolute CloudFront
 * URLs; the demo's photos are served by the web app (`/demo/…`).
 */
export function resolveImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  if (/^https?:\/\//.test(src)) return src;
  return `${resolveApiOrigin()}${src.startsWith("/") ? src : `/${src}`}`;
}
