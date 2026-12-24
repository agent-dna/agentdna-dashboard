import { type NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE } from "@/lib/api/session-cookie";

/**
 * Sign-in guard: a request without the session cookie goes to `/login` (architecture §8).
 * Only checks that the cookie exists; the API rejects a stale session and pages show their error state.
 * Runs before rewrites, so `/prototype-live` is guarded too.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Everything except Next internals, API routes, the sign-in and sign-up pages, public assets, the prototype
  // (plus the two live-data scripts it loads from the root, deleted in T44) and metadata files.
  // Must stay a literal: Next reads it at build time.
  matcher: [
    "/((?!_next/|api(?:/|$)|login(?:/|$)|signup(?:/|$)|assets/|prototype/|live-data\\.js$|live-intent\\.js$|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$).*)",
  ],
};
