import "server-only";

import { cookies } from "next/headers";

import { env } from "@/env";

import { SESSION_COOKIE } from "./session-cookie";

/** The API's own cookie name. We keep the same session in a cookie of ours and send it on each request. */
export { SESSION_COOKIE };

const TIMEOUT_MS = 10_000;

/** `unregistered`: an admin account this dashboard doesn't know. */
export type SignInError = "invalid" | "unregistered" | "unavailable";

export type Credentials =
  | { email: string; password: string }
  /** `otp`: the code from `sendSignInCode`. */
  | { email: string; otp: string }
  | { username: string; password: string };

/**
 * Signs in and stores the session in an HttpOnly cookie, so browser code never sees it.
 * Sets a cookie, so call it from a Server Function. Returns the error, or nothing on success.
 */
export async function signIn(credentials: Credentials): Promise<SignInError | undefined> {
  // Admins have accounts of their own, which `/login` doesn't know.
  const path =
    "username" in credentials
      ? "/admin-login"
      : "otp" in credentials
        ? "/login/verify-otp"
        : "/login";
  try {
    const response = await fetch(`${env.AGENTDNA_API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // The API answers 400, not 401, to wrong credentials.
    // 404: the account went away after its code was sent.
    if (response.status === 400 || response.status === 404) return "invalid";
    if (response.status === 403) return "unregistered";
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const session = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
    const token = session?.split(";")[0]?.slice(SESSION_COOKIE.length + 1);
    if (!session || !token) throw new Error("No session cookie in the response");

    const maxAge = /;\s*max-age=(\d+)/i.exec(session)?.[1];
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: maxAge ? Number(maxAge) : undefined,
    });
  } catch (error) {
    console.error(`POST ${path} failed:`, error);
    return "unavailable";
  }
}

/** `Cookie` header for API requests, or `undefined` when nobody is signed in. */
export async function getSessionHeader() {
  const session = (await cookies()).get(SESSION_COOKIE);
  return session && `${SESSION_COOKIE}=${session.value}`;
}

/**
 * Ends the session, in the API and in this browser. Call it from a Server Function. When the API can't be
 * reached, the browser still forgets the session.
 */
export async function endSession() {
  const session = await getSessionHeader();
  if (session)
    try {
      await fetch(`${env.AGENTDNA_API_URL}/logout`, {
        method: "POST",
        headers: { Cookie: session },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      console.error("POST /logout failed:", error);
    }
  (await cookies()).delete(SESSION_COOKIE);
}
