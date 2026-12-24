"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { signIn, type SignInError } from "@/lib/api/session";

const formSchema = z.object({
  account: z.enum(["user", "admin"]),
  /** An email address, or an admin's username. */
  name: z.string().trim().min(1),
  password: z.string().min(1),
});

const messages: Record<SignInError, string> = {
  invalid: "These sign-in details aren’t right.",
  unregistered: "This admin account isn’t registered with this dashboard.",
  unavailable: "Couldn’t reach the server. Try again.",
};

export type LoginState = { error?: string; name?: string };

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const form = formSchema.safeParse(Object.fromEntries(formData));
  if (!form.success) return { error: "Fill in both fields." };

  const { account, name, password } = form.data;
  const error = await signIn(
    account === "admin" ? { username: name, password } : { email: name, password },
  );
  if (error) return { error: messages[error], name };

  redirect("/");
}
