"use server";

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
  password: newPassword,
});

/**
 * Creates a member's account and signs in with it. `created`: the account is there, but signing in failed.
 */
export async function createAccount(user: z.infer<typeof accountSchema>) {
  const parsed = accountSchema.safeParse(user);
  if (!parsed.success) return "invalid";
  const error = await account.registerUser({ ...parsed.data, orgID: ORG_ID });
  if (error) return error;
  const { email, password } = parsed.data;
  if (await signIn({ email, password })) return "created";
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
