"use server";

import { randomBytes } from "node:crypto";

import { z } from "zod";

import { type Credentials, signIn } from "@/lib/api/session";
import * as account from "@/lib/api/sign-up";

import { ORG_ID } from "./org";
import { isEmail, newPasswordError } from "./rules";

const email = z.string().trim().max(254).refine(isEmail);
const code = z.string().regex(/^\d{6}$/);
const password = z.string().min(1).max(1000);
const newPassword = z.string().refine((value) => !newPasswordError(value));

const credentialsSchema = z.union([
  z.strictObject({ email, password }),
  z.strictObject({ email, otp: code }),
  z.strictObject({ username: z.string().trim().min(1).max(254), password }),
]);

/** Starts a session. Returns the error, or nothing on success. */
export async function startSession(credentials: Credentials) {
  const parsed = credentialsSchema.safeParse(credentials);
  return parsed.success ? signIn(parsed.data) : "invalid";
}

export async function sendSignInCode(to: string) {
  const parsed = email.safeParse(to);
  return parsed.success
    ? account.sendSignInCode(parsed.data)
    : ({ error: "unregistered" } as const);
}

const accountSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email,
});

/**
 * Creates a member's account and emails a code to confirm the address. Until `confirmAccount`, the account has
 * a random password that nobody knows, so it is no use to someone who can't read that mailbox.
 * `isSent: false`: the account is there, but the code didn't go out.
 */
export async function createAccount(user: z.infer<typeof accountSchema>) {
  const parsed = accountSchema.safeParse(user);
  if (!parsed.success) return { error: "invalid" } as const;
  const password = randomBytes(32).toString("base64url");
  const error = await account.registerUser({ ...parsed.data, password, orgID: ORG_ID });
  if (error) return { error };
  const sent = await account.sendResetCode(parsed.data.email);
  return sent.error
    ? ({ isSent: false, retryAfter: 0 } as const)
    : ({ isSent: true, retryAfter: sent.retryAfter } as const);
}

export async function sendResetCode(to: string) {
  const parsed = email.safeParse(to);
  return parsed.success ? account.sendResetCode(parsed.data) : ({ error: "unavailable" } as const);
}

const resetSchema = z.object({ email, code, password: newPassword });

export async function resetPassword(reset: z.infer<typeof resetSchema>) {
  const parsed = resetSchema.safeParse(reset);
  if (!parsed.success) return "invalid";
  return account.resetPassword(parsed.data.email, parsed.data.code, parsed.data.password);
}

/**
 * Confirms a new account's email with the code, sets the password its owner chose, and signs in.
 * `created`: the account is ready, but signing in failed.
 */
export async function confirmAccount(confirmation: z.infer<typeof resetSchema>) {
  const error = await resetPassword(confirmation);
  if (error) return error;
  const { email, password } = resetSchema.parse(confirmation);
  if (await signIn({ email, password })) return "created";
}
