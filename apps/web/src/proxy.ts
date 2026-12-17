import { NextResponse, type NextRequest } from "next/server";
import { DEMO_READ_ONLY_MESSAGE, isDemoMode } from "@kk/shared";

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Pages that only make sense with a signed-in user. */
function isAccountPage(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/profile" ||
    pathname === "/recipe/new" ||
    /^\/recipe\/[^/]+\/edit$/.test(pathname)
  );
}

function readOnly(): NextResponse {
  return NextResponse.json(
    { error: DEMO_READ_ONLY_MESSAGE, code: "FORBIDDEN" },
    { status: 403 },
  );
}

/**
 * Read-only demo gate. A no-op unless `KITCHENKIN_DEMO_MODE=true`.
 *
 * Blocks every Better Auth endpoint except session lookup, and every
 * non-read request (REST mutations, image upload, Server Actions).
 * `@kk/domain` repeats the write check as defense in depth.
 */
export function proxy(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api/auth/") &&
    pathname !== "/api/auth/get-session"
  ) {
    return readOnly();
  }

  if (!READ_METHODS.has(request.method)) {
    return readOnly();
  }

  if (isAccountPage(pathname)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
