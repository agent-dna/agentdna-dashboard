"use client";

import {
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const secrets = ["password", "new", "again"];

export type Errors<Name extends string> = Partial<Record<Name, ReactNode>>;
export type Values<Name extends string> = Record<Name, string>;

/** What is wrong with each field, or `""`. */
type Rules<Name extends string> = Record<Name, (value: string, values: Values<Name>) => ReactNode>;

function isFilled(input: HTMLInputElement) {
  if (input.value.trim()) return true;
  try {
    // Chrome keeps a filled-in password to itself until the person touches the page.
    return input.matches(":autofill");
  } catch {
    return false;
  }
}

/**
 * State of one form. The inputs keep their own values, so what a password manager fills in counts too.
 *
 * - `submit` runs once every rule passes. It returns the errors to show, or nothing when it moved on.
 * - `onType` hears of each change, to keep an email for the next view. Passwords are never passed on.
 */
export function useAuthForm<Name extends string>({
  rules,
  submit,
  onType,
  needsAll = true,
}: {
  rules: Rules<Name>;
  submit: (values: Values<Name>) => Promise<Errors<Name> | undefined>;
  onType?: (name: string, value: string) => void;
  /** The main button is off until every field has something in it, or with `false`, until one has. */
  needsAll?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors<Name>>({});
  const [isReady, setIsReady] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const names = Object.keys(rules) as Name[];

  const inputOf = (name: Name) =>
    ref.current?.elements.namedItem(name) as HTMLInputElement | null | undefined;
  const readValues = () =>
    Object.fromEntries(
      names.map((name) => {
        const value = inputOf(name)?.value ?? "";
        return [name, secrets.includes(name) ? value : value.trim()];
      }),
    ) as Values<Name>;

  const checkReady = useCallback(() => {
    const inputs = [...(ref.current?.querySelectorAll("input") ?? [])];
    setIsReady(needsAll ? inputs.every(isFilled) : inputs.some(isFilled));
  }, [needsAll]);

  useEffect(() => {
    const inputs = [...(ref.current?.querySelectorAll("input") ?? [])];
    const first = inputs.find((input) => !input.value) ?? inputs[0];
    first?.focus({ preventScroll: true });
    first?.select();
  }, []);

  // Again with new errors, because a refused code is cleared.
  useEffect(() => {
    // A password manager may fill the boxes a moment later.
    const timers = [0, 120, 600, 1500].map((delay) => setTimeout(checkReady, delay));
    return () => timers.forEach(clearTimeout);
  }, [checkReady, errors]);

  function showErrors(found: Errors<Name>) {
    setErrors(found);
    const first = names.find((name) => found[name]);
    if (!first) return;
    inputOf(first)?.focus();
    return first;
  }

  async function onSubmit(event?: SyntheticEvent) {
    event?.preventDefault();
    if (isPending) return;
    const values = readValues();
    const found: Errors<Name> = {};
    for (const name of names) found[name] = rules[name](values[name], values);
    showErrors(found);
    if (names.some((name) => found[name])) return;

    setIsPending(true);
    let refused: Errors<Name> | undefined;
    try {
      refused = await submit(values);
    } catch (error) {
      console.error("The form could not be sent:", error);
      refused = { [names.at(-1)!]: "Couldn’t reach the server. Try again." } as Errors<Name>;
    }
    // Without errors the button stays busy: the next view or the dashboard is on its way.
    if (!refused) return;
    setIsPending(false);
    const name = showErrors(refused);
    // Ready to be typed over.
    if (name) inputOf(name)?.select();
  }

  function onInput(event: React.InputEvent<HTMLFormElement>) {
    checkReady();
    const { name, value } = event.target as HTMLInputElement;
    if (!secrets.includes(name)) onType?.(name, value.trim());
    // An error goes as soon as it is fixed, and a refused code with the first new digit.
    const values = readValues();
    setErrors((shown) => {
      if (!names.some((key) => shown[key])) return shown;
      const next = { ...shown };
      for (const key of names)
        if (shown[key] && (key === name || key === "again"))
          next[key] = key === "code" ? "" : rules[key](values[key], values);
      return next;
    });
  }

  /** Checks one field when the person leaves it. */
  function check(name: Name) {
    const values = readValues();
    if (values[name])
      setErrors((shown) => ({ ...shown, [name]: rules[name](values[name], values) }));
  }

  return {
    errors,
    isReady,
    isPending,
    check,
    submitNow: () => void onSubmit(),
    formProps: { ref, onSubmit, onInput, noValidate: true },
  };
}
