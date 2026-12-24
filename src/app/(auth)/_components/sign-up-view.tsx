"use client";

import { createAccount } from "../_lib/actions";
import { ORG_ID } from "../_lib/org";
import { isEmail } from "../_lib/rules";
import { useAuthForm } from "../_lib/use-auth-form";
import { Field, SubmitButton, TextButton } from "./fields";
import { Heading } from "./heading";
import { AuthIcon } from "./icon";
import { NewPassword, newPasswordRules } from "./new-password";
import { useScreen } from "./screen-context";
import { UNAVAILABLE } from "./sign-in-views";

// The design also confirms the email with a code first. The API can send that code (`POST /send-otp`) but has
// no way to check it, so that step is left out until it does.
export function SignUpView() {
  const { typed, keep, show, enter } = useScreen();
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
      const error = await createAccount({ name, email, password });
      if (error === "taken")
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
      if (error === "created") return void show("password", "Your account is ready. Sign in.");
      if (error === "invalid") return { email: "Check your details and try again." };
      if (error) return { again: UNAVAILABLE };
      enter("user");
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
