"use client";

import { type ReactNode, useState } from "react";

import type { SignInError } from "@/lib/api/session";

import { sendSignInCode, startSession } from "../_lib/actions";
import { isEmail } from "../_lib/rules";
import { useAuthForm } from "../_lib/use-auth-form";
import {
  CodeField,
  Field,
  OtherWay,
  PasswordField,
  SendAgain,
  SubmitButton,
  TextButton,
} from "./fields";
import { AuthIcon } from "./icon";
import { useScreen } from "./screen-context";
import { Heading } from "./heading";

export const UNAVAILABLE = "Couldn’t reach the server. Try again.";

/** Email rule of the sign-in forms. Someone who types a username here is probably an admin. */
function useEmailRule() {
  const { show, keep } = useScreen();
  return function checkEmail(value: string): ReactNode {
    if (!value) return "Enter your email.";
    if (isEmail(value)) return "";
    if (value.includes("@")) return "Enter a full email, like you@company.com.";
    const toAdmin = () => {
      keep("username", value);
      keep("email", "");
      show("admin");
    };
    return (
      <>
        That’s not an email.{" "}
        <button type="button" onClick={toAdmin}>
          Sign in as an admin?
        </button>
      </>
    );
  };
}

/** Sends a sign-in code and opens the view to enter it. Returns the error, if any. */
function useSendCode() {
  const { show, onCodeSent } = useScreen();
  return async function send(email: string): Promise<ReactNode> {
    const result = await sendSignInCode(email);
    if (result.error === "unregistered")
      return (
        <>
          No account has this email.{" "}
          <button type="button" onClick={() => show("register")}>
            Create an account?
          </button>
        </>
      );
    if (result.error) return UNAVAILABLE;
    onCodeSent(result.retryAfter);
    show("code");
  };
}

/** The row under the form that goes to the other kind of account. */
function OtherAccount({ to }: { to: "admin" | "signin" }) {
  const { show } = useScreen();
  const isAdmin = to === "admin";
  return (
    <>
      <p className="lgn-ask">
        {isAdmin
          ? "Are you an admin? Switch to your admin account."
          : "Not an admin? Switch to your user account."}
      </p>
      <button type="button" className="lgn-ac" onClick={() => show(to)}>
        <span>
          <AuthIcon name={isAdmin ? "shield" : "user"} />
        </span>
        <b>
          {isAdmin ? "Sign in as admin" : "Sign in as user"}
          <em>{isAdmin ? "Username and password" : "Email code or password"}</em>
        </b>
        <AuthIcon name="next" />
      </button>
    </>
  );
}

export function EmailView() {
  const { typed, keep, show } = useScreen();
  const sendCode = useSendCode();
  const form = useAuthForm({
    rules: { email: useEmailRule() },
    onType: keep,
    submit: async ({ email }) => {
      const error = await sendCode(email);
      return error ? { email: error } : undefined;
    },
  });
  return (
    <>
      <div className="lgn-m">
        <Heading>Sign in to AgentDNA</Heading>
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
          <SubmitButton form={form} busyLabel="Sending code">
            Continue with email
          </SubmitButton>
        </form>
        <OtherWay icon="key" onClick={() => show("password")}>
          Continue with password
        </OtherWay>
        <p className="lgn-alt">
          New to AgentDNA?{" "}
          <TextButton onClick={() => show("register")}>Create an account</TextButton>
        </p>
      </div>
      <OtherAccount to="admin" />
    </>
  );
}

const passwordErrors = (name: string): Record<SignInError, string> => ({
  invalid: `${name} or password is wrong.`,
  unregistered: "This admin account isn’t registered with this dashboard.",
  unavailable: UNAVAILABLE,
});

export function PasswordView() {
  const { typed, keep, show, enter } = useScreen();
  const [isSending, setIsSending] = useState(false);
  const [codeError, setCodeError] = useState<ReactNode>();
  const sendCode = useSendCode();
  const form = useAuthForm({
    rules: {
      email: useEmailRule(),
      password: (value) => (value ? "" : "Enter your password."),
    },
    onType: (name, value) => {
      setCodeError(undefined);
      keep(name, value);
    },
    submit: async ({ email, password }) => {
      const error = await startSession({ email, password });
      if (error) return { password: passwordErrors("Email")[error] };
      enter("user");
    },
  });

  /** The email is already there: send the code straight away. */
  async function emailCode() {
    if (!isEmail(typed.email)) return show("signin");
    setIsSending(true);
    setCodeError(await sendCode(typed.email).catch(() => UNAVAILABLE));
    setIsSending(false);
  }

  return (
    <>
      <div className="lgn-m">
        <Heading>Sign in with password</Heading>
        <form {...form.formProps}>
          <Field
            name="email"
            label="Email"
            type="email"
            autoComplete="username"
            placeholder="you@company.com"
            defaultValue={typed.email}
            error={form.errors.email || codeError}
          />
          <PasswordField
            name="password"
            label="Password"
            autoComplete="current-password"
            error={form.errors.password}
            link={<TextButton onClick={() => show("forgot")}>Forgot password?</TextButton>}
          />
          <SubmitButton form={form} busyLabel="Signing in">
            Sign in
          </SubmitButton>
        </form>
        <OtherWay icon="mail" disabled={isSending} onClick={emailCode}>
          {isSending ? "Sending code" : "Email me a code"}
        </OtherWay>
      </div>
      <OtherAccount to="admin" />
    </>
  );
}

export function AdminView() {
  const { typed, keep, show, enter } = useScreen();
  const form = useAuthForm({
    rules: {
      username: (value) => (value ? "" : "Enter your username."),
      password: (value) => (value ? "" : "Enter your password."),
    },
    onType: keep,
    submit: async ({ username, password }) => {
      const error = await startSession({ username, password });
      if (error) return { password: passwordErrors("Username")[error] };
      enter("admin");
    },
  });
  return (
    <>
      <div className="lgn-m">
        <Heading>Admin sign in</Heading>
        <form {...form.formProps}>
          <Field
            name="username"
            label="Username"
            autoComplete="username"
            defaultValue={typed.username}
            error={form.errors.username}
          />
          <PasswordField
            name="password"
            label="Password"
            autoComplete="current-password"
            error={form.errors.password}
            link={<TextButton onClick={() => show("forgot")}>Forgot password?</TextButton>}
          />
          <SubmitButton form={form} busyLabel="Signing in">
            Sign in
          </SubmitButton>
        </form>
      </div>
      <OtherAccount to="signin" />
    </>
  );
}

export function CodeView() {
  const { typed, show, enter, codeSent } = useScreen();
  const [sendError, setSendError] = useState<ReactNode>();
  const sendCode = useSendCode();
  const form = useAuthForm({
    rules: { code: (value) => (value.length < 6 ? "Enter all 6 digits." : "") },
    onType: () => setSendError(undefined),
    submit: async ({ code }) => {
      const error = await startSession({ email: typed.email, otp: code });
      if (error)
        return { code: error === "invalid" ? "That code is wrong or has expired." : UNAVAILABLE };
      enter("user");
    },
  });
  return (
    <>
      <Heading>Check your email</Heading>
      <p className="lgn-sub">
        Enter the 6-digit code we sent to <b>{typed.email}</b>
      </p>
      <form {...form.formProps}>
        <CodeField error={form.errors.code || sendError} onComplete={form.submitNow} />
        <SubmitButton form={form} busyLabel="Signing in">
          Sign in
        </SubmitButton>
      </form>
      <OtherWay icon="key" onClick={() => show("password")}>
        Continue with password
      </OtherWay>
      <p className="lgn-alt">
        <SendAgain
          key={codeSent.count}
          wait={codeSent.wait}
          onSend={async () => setSendError(await sendCode(typed.email).catch(() => UNAVAILABLE))}
        />{" "}
        · <TextButton onClick={() => show("signin")}>Use another email</TextButton>
      </p>
    </>
  );
}
