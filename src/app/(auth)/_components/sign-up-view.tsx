"use client";

import { type ReactNode, useState } from "react";

import { confirmAccount, createAccount, sendResetCode } from "../_lib/actions";
import { ORG_ID } from "../_lib/org";
import { isEmail } from "../_lib/rules";
import { useAuthForm } from "../_lib/use-auth-form";
import { CodeField, Field, SendAgain, SubmitButton, TextButton } from "./fields";
import { Heading } from "./heading";
import { AuthIcon } from "./icon";
import { NewPassword, newPasswordRules } from "./new-password";
import { useScreen } from "./screen-context";
import { UNAVAILABLE } from "./sign-in-views";

type Pending = { email: string; password: string; isSent: boolean };

/** Two steps: the details, then the code that confirms the email. The password stays here in between. */
export function SignUpView() {
  const [pending, setPending] = useState<Pending>();
  return pending ? (
    <ConfirmStep {...pending} onBack={() => setPending(undefined)} />
  ) : (
    <DetailsStep onCreated={setPending} />
  );
}

function DetailsStep({ onCreated }: { onCreated: (pending: Pending) => void }) {
  const { typed, keep, show, onCodeSent } = useScreen();
  const form = useAuthForm({
    rules: {
      name: (value: string) => (value ? "" : "Enter your full name."),
      email: (value: string) =>
        !value
          ? "Enter your email."
          : isEmail(value)
            ? ""
            : "Enter a full email, like you@company.com.",
      ...newPasswordRules,
    },
    needsAll: false,
    onType: keep,
    submit: async ({ name, email, new: password }) => {
      const result = await createAccount({ name, email });
      if (result.error === "taken")
        return {
          email: (
            <>
              This email already has an account.{" "}
              <button type="button" onClick={() => show("signin")}>
                Sign in?
              </button>
            </>
          ),
        };
      if (result.error === "invalid") return { email: "Check your details and try again." };
      if (result.error) return { again: UNAVAILABLE };
      onCodeSent(result.retryAfter);
      onCreated({ email, password, isSent: result.isSent });
    },
  });
  return (
    <>
      <Heading>Create your account</Heading>
      <form {...form.formProps}>
        <Field
          name="name"
          label="Full name"
          autoComplete="name"
          defaultValue={typed.name}
          error={form.errors.name}
        />
        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          defaultValue={typed.email}
          error={form.errors.email}
        />
        <NewPassword errors={form.errors} onLeaveAgain={() => form.check("again")} />
        <div className="lgn-org">
          <span>Organisation</span>
          <b>
            <AuthIcon name="lock" />
            {ORG_ID}
          </b>
        </div>
        <SubmitButton form={form} busyLabel="Creating account">
          Create account
        </SubmitButton>
      </form>
      <p className="lgn-alt">
        Already have an account? <TextButton onClick={() => show("signin")}>Sign in</TextButton>
      </p>
    </>
  );
}

const NOT_SENT = "Couldn’t send the code. Try again.";

function ConfirmStep({ email, password, isSent, onBack }: Pending & { onBack: () => void }) {
  const { show, enter, codeSent, onCodeSent } = useScreen();
  const [sendError, setSendError] = useState<ReactNode>(isSent ? undefined : NOT_SENT);
  const form = useAuthForm({
    rules: { code: (value) => (value.length < 6 ? "Enter all 6 digits." : "") },
    onType: () => setSendError(undefined),
    submit: async ({ code }) => {
      const error = await confirmAccount({ email, code, password });
      if (error === "created") return void show("password", "Your account is ready. Sign in.");
      if (error)
        return { code: error === "invalid" ? "That code is wrong or has expired." : UNAVAILABLE };
      enter("user");
    },
  });

  async function sendAgain() {
    const result = await sendResetCode(email).catch(() => ({ error: "unavailable" }) as const);
    if (result.error) return setSendError(NOT_SENT);
    setSendError(undefined);
    onCodeSent(result.retryAfter);
  }

  return (
    <>
      <Heading>Confirm your email</Heading>
      <p className="lgn-sub">
        Enter the 6-digit code for <b>{email}</b>
      </p>
      <form {...form.formProps}>
        <CodeField error={form.errors.code || sendError} onComplete={form.submitNow} />
        <SubmitButton form={form} busyLabel="Confirming">
          Confirm email
        </SubmitButton>
      </form>
      <p className="lgn-alt">
        <SendAgain key={codeSent.count} wait={codeSent.wait} onSend={sendAgain} /> ·{" "}
        <TextButton onClick={onBack}>Use another email</TextButton>
      </p>
    </>
  );
}
