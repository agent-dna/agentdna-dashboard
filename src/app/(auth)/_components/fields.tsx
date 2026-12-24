"use client";

import { type ComponentProps, type ReactNode, useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { AuthIcon } from "./icon";

const CODE_LENGTH = 6;

function ErrorLine({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p className="lgn-er" id={id} role="alert">
      {children ? (
        <>
          <AuthIcon name="alert" />
          <span>{children}</span>
        </>
      ) : null}
    </p>
  );
}

type FieldProps = Omit<ComponentProps<"input">, "name"> & {
  name: string;
  label: string;
  error?: ReactNode;
  /** Inside the box, after the input. */
  end?: ReactNode;
  hint?: ReactNode;
  /** Shown next to the label. Comes last, so Tab goes from the email straight to the password. */
  link?: ReactNode;
};

/** One field: label, box, and one line under it for the hint or the error. */
export function Field({ name, label, error, end, hint, link, ...props }: FieldProps) {
  const id = `f-${name}`;
  return (
    <div className="lgn-in">
      <label className="lgn-lb" htmlFor={id}>
        <span>{label}</span>
      </label>
      <div className={cn("lgn-bx", error && "bad")}>
        <input
          id={id}
          name={name}
          aria-describedby={`e-${name}`}
          aria-invalid={error ? true : undefined}
          spellCheck={false}
          autoCapitalize="off"
          {...props}
        />
        {end}
      </div>
      {hint}
      <ErrorLine id={`e-${name}`}>{error}</ErrorLine>
      {link}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, "type" | "end" | "hint">) {
  const [isShown, setIsShown] = useState(false);
  const [hasCapsLock, setHasCapsLock] = useState(false);
  const readCapsLock = (event: React.KeyboardEvent) =>
    setHasCapsLock(event.getModifierState("CapsLock"));
  return (
    <Field
      {...props}
      type={isShown ? "text" : "password"}
      onKeyDown={readCapsLock}
      onKeyUp={readCapsLock}
      end={
        <button
          type="button"
          className="lgn-eye"
          aria-label={isShown ? "Hide password" : "Show password"}
          aria-pressed={isShown}
          onClick={() => setIsShown(!isShown)}
        >
          <AuthIcon name={isShown ? "eyeOff" : "eye"} />
        </button>
      }
      hint={
        <p className="lgn-ht" role="status" hidden={!hasCapsLock}>
          Caps Lock is on
        </p>
      }
    />
  );
}

/** Six boxes with one real input on top, so typing, pasting and autofill all work. */
export function CodeField({
  error,
  onComplete,
}: {
  error?: ReactNode;
  /** All six digits are there. */
  onComplete?: () => void;
}) {
  const [code, setCode] = useState("");
  const [shownError, setShownError] = useState(error);
  // A refused code is cleared, to type the next one.
  if (error !== shownError) {
    setShownError(error);
    if (error) setCode("");
  }

  const isComplete = code.length === CODE_LENGTH;
  useEffect(() => {
    if (isComplete) onComplete?.();
    // Only when the last digit arrives, not when the callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isComplete]);

  return (
    <div className="lgn-in">
      <div className={cn("lgn-cd", error && "bad")}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={cn(i === Math.min(CODE_LENGTH - 1, code.length) && "at")}>
            {code[i]}
          </span>
        ))}
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="6-digit code"
          aria-describedby="e-code"
          aria-invalid={error ? true : undefined}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        />
      </div>
      <ErrorLine id="e-code">{error}</ErrorLine>
    </div>
  );
}

/** The one main button of a form. `busyLabel` shows next to a spinner while it works. */
export function SubmitButton({
  form,
  busyLabel,
  children,
}: {
  form: { isReady: boolean; isPending: boolean };
  busyLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="lgn-go">
      <button
        type="submit"
        className={cn("btn primary", form.isPending && "busy")}
        disabled={!form.isReady && !form.isPending}
        aria-disabled={form.isPending || undefined}
      >
        {form.isPending ? (
          <>
            <i className="lgn-sp" />
            {busyLabel}
          </>
        ) : (
          children
        )}
      </button>
    </div>
  );
}

export function TextButton(props: ComponentProps<"button">) {
  return <button type="button" className="lgn-a" {...props} />;
}

/** The member's other way in, under an "or". */
export function OtherWay({
  icon,
  ...props
}: ComponentProps<"button"> & { icon: ComponentProps<typeof AuthIcon>["name"] }) {
  const { children, ...rest } = props;
  return (
    <>
      <div className="lgn-or">or</div>
      <button type="button" className="btn" {...rest}>
        <AuthIcon name={icon} />
        {children}
      </button>
    </>
  );
}

/**
 * "Send again in 42s", then a button. `wait` is the time to wait from now; give it a new `key` after each code
 * to start over.
 */
export function SendAgain({ wait, onSend }: { wait: number; onSend: () => void }) {
  const [left, setLeft] = useState(wait);
  useEffect(() => {
    const end = Date.now() + wait * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [wait]);
  return left > 0 ? (
    <span>Send again in {left}s</span>
  ) : (
    <TextButton onClick={onSend}>Send again</TextButton>
  );
}
