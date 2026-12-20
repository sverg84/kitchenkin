/**
 * Resolve the KitchenKin REST API base URL (includes `/api`, no trailing slash).
 */
export function resolveApiBase(): string {
  const authOrigin = process.env.EXPO_PUBLIC_AUTH_ORIGIN?.trim().replace(
    /\/$/,
    "",
  );
  if (authOrigin) {
    return `${authOrigin}/api`;
  }
  return "http://127.0.0.1:3000/api";
}

export function apiUrl(path: string): string {
  const base = resolveApiBase();
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * An image URL the phone can load. Uploaded photos are absolute CloudFront
 * URLs; the demo's photos are served by the web app (`/demo/…`).
 */
export function resolveImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  if (/^https?:\/\//.test(src)) return src;
  return `${resolveApiBase().replace(/\/api$/, "")}${src.startsWith("/") ? src : `/${src}`}`;
}
