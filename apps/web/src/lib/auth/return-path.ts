/** Any origin works: it only shows whether a path stays on this site. */
const BASE = "http://site.invalid";

/** The relative `callbackURL`s Better Auth accepts; it rejects the rest with an error. */
const ACCEPTED = /^\/(?!\/|\\|%2f|%5c)[\w\-.+/@]*(?:\?[\w\-.+/=&%@]*)?$/i;

/** Returning to these would loop, or show JSON instead of a page. */
const EXCLUDED = /^\/(?:login|register|api)(?:\/|$)/i;

/**
 * Where to send someone after sign-in, from the untrusted `?next=` value:
 * a page on this site, or the home page for anything else.
 */
export function safeReturnPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";

  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE || EXCLUDED.test(url.pathname)) return "/";

  // Re-encoded so that any search text fits ACCEPTED ("*" is left as is).
  const search = url.searchParams.toString().replaceAll("*", "%2A");
  const path = search ? `${url.pathname}?${search}` : url.pathname;
  return ACCEPTED.test(path) ? path : "/";
}

/** Link to a sign-in page that comes back to `next` afterwards. */
export function signInHref(page: "/login" | "/register", next: string): string {
  const path = safeReturnPath(next);
  return path === "/" ? page : `${page}?${new URLSearchParams({ next: path })}`;
}
