import "server-only";

import { z } from "zod";

import { env } from "@/env";

/*
 * The API's public account endpoints: codes by email, new accounts and new passwords. None needs a session.
 * Signing in itself is `signIn` in `session.ts`.
 */

const TIMEOUT_MS = 10_000;
/** The API sends a new sign-in code to the same person once a minute. */
const RESEND_AFTER_S = 60;

const answerSchema = z.object({
  message: z.string().default(""),
  data: z.object({ retryAfterSeconds: z.number() }).optional().catch(undefined),
});

/** `undefined` when the API couldn't be reached. */
async function post(path: `/${string}`, body: Record<string, string>) {
  try {
    const response = await fetch(`${env.AGENTDNA_API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = answerSchema.safeParse(await response.json().catch(() => null));
    const { message = "", data } = answer.data ?? {};
    return { status: response.status, isOk: response.ok, message, data };
  } catch (error) {
    console.error(`POST ${path} failed:`, error);
  }
}

function unavailable(path: string, answer: Awaited<ReturnType<typeof post>>) {
  if (answer) console.error(`POST ${path} failed: HTTP ${answer.status} ${answer.message}`);
  return { error: "unavailable" } as const;
}

/** `retryAfter`: seconds until another code can be sent. */
export type CodeSent = { retryAfter: number; error?: undefined };

/** Emails a member a 6-digit code to sign in with. It works once, for 5 minutes. */
export async function sendSignInCode(
  email: string,
): Promise<CodeSent | { error: "unregistered" | "unavailable" }> {
  const answer = await post("/login/send-otp", { email });
  if (answer?.isOk) return { retryAfter: RESEND_AFTER_S };
  // A code went out less than a minute ago. That one still works.
  if (answer?.status === 429)
    return { retryAfter: answer.data?.retryAfterSeconds ?? RESEND_AFTER_S };
  if (answer?.status === 404) return { error: "unregistered" };
  return unavailable("/login/send-otp", answer);
}

/** Creates a member's account. `taken`: the email already has one. */
export async function registerUser(user: {
  name: string;
  email: string;
  password: string;
  orgID: string;
}): Promise<"taken" | "unavailable" | undefined> {
  const answer = await post("/register-user", user);
  if (answer?.isOk) return;
  // The API passes on the database's own message, with status 500.
  if (answer?.message.includes("duplicate key")) return "taken";
  return unavailable("/register-user", answer).error;
}

/** Emails a code to set a new password with. Doesn't say so when the email has no account. */
export async function sendResetCode(email: string): Promise<CodeSent | { error: "unavailable" }> {
  const answer = await post("/forgot-password", { email });
  if (answer?.isOk || answer?.status === 404) return { retryAfter: RESEND_AFTER_S };
  return unavailable("/forgot-password", answer);
}

/** Sets a new password, for a member or an admin, and ends the account's sessions. `invalid`: a wrong code. */
export async function resetPassword(
  email: string,
  otp: string,
  password: string,
): Promise<"invalid" | "unavailable" | undefined> {
  const answer = await post("/reset-password", { email, otp, new_password: password });
  if (answer?.isOk) return;
  if (answer?.status === 400 && /otp/i.test(answer.message)) return "invalid";
  return unavailable("/reset-password", answer).error;
}
