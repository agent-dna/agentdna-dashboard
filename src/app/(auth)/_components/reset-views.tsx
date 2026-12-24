"use client";

import { type ReactNode, useState } from "react";

import { resetPassword, sendResetCode } from "../_lib/actions";
import { isEmail } from "../_lib/rules";
import { useAuthForm } from "../_lib/use-auth-form";
import { CodeField, Field, SendAgain, SubmitButton, TextButton } from "./fields";
import { Heading } from "./heading";
import { NewPassword, newPasswordRules } from "./new-password";
import { useScreen } from "./screen-context";
import { UNAVAILABLE } from "./sign-in-views";

/** Asks for the email, of admins too: the API finds accounts by email and sends a code, not a link. */
export function ForgotView() {
  const { typed, keep, show, onCodeSent, passwordView } = useScreen();
  const form = useAuthForm({
    rules: {
      email: (value) =>
        isEmail(value)
          ? ""
          : value
            ? "Enter a full email, like you@company.com."
            : "Enter your email.",
    },
    onType: keep,
    submit: async ({ email }) => {
      const result = await sendResetCode(email);
      if (result.error) return { email: UNAVAILABLE };
      onCodeSent(result.retryAfter);
      show("reset");
    },
  });
  return (
    <>
      <Heading>Reset your password</Heading>
      <p className="lgn-sub">We’ll email you a code to set a new one.</p>
      <form {...form.formProps}>
        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="you@company.com"
          defaultValue={typed.email}
          error={form.errors.email}
        />
        <SubmitButton form={form} busyLabel="Sending">
          Send code
        </SubmitButton>
      </form>
      <p className="lgn-alt">
        <TextButton onClick={() => show(passwordView)}>Back to sign in</TextButton>
      </p>
    </>
  );
}

export function ResetView() {
  const { typed, show, codeSent, onCodeSent, passwordView } = useScreen();
  const [sendError, setSendError] = useState<ReactNode>();
  const form = useAuthForm({
    rules: {
      code: (value: string) => (value.length < 6 ? "Enter all 6 digits." : ""),
      ...newPasswordRules,
    },
    needsAll: false,
    onType: () => setSendError(undefined),
    submit: async ({ code, new: password }) => {
      const error = await resetPassword({ email: typed.email, code, password });
      if (error === "invalid") return { code: "That code is wrong or has expired." };
      if (error) return { again: "Couldn’t change the password. Send a new code and try again." };
      show(passwordView, "Your password is changed. Sign in with the new one.");
    },
  });

  async function sendAgain() {
    const result = await sendResetCode(typed.email).catch(
      () => ({ error: "unavailable" }) as const,
    );
    if (result.error) return setSendError(UNAVAILABLE);
    setSendError(undefined);
    onCodeSent(result.retryAfter);
  }

  return (
    <>
      <Heading>Check your email</Heading>
      <p className="lgn-sub">
        If <b>{typed.email}</b> has an account, a 6-digit code is on its way. Enter it with your new
        password.
      </p>
      <form {...form.formProps}>
        <CodeField error={form.errors.code || sendError} />
        <NewPassword errors={form.errors} onLeaveAgain={() => form.check("again")} />
        <SubmitButton form={form} busyLabel="Saving">
          Set new password
        </SubmitButton>
      </form>
      <p className="lgn-alt">
        <SendAgain key={codeSent.count} wait={codeSent.wait} onSend={sendAgain} /> ·{" "}
        <TextButton onClick={() => show(passwordView)}>Back to sign in</TextButton>
      </p>
    </>
  );
}
