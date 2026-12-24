"use client";

import { type ReactNode, useState } from "react";

import { newPasswordError, PASSWORD_MIN } from "../_lib/rules";
import { PasswordField } from "./fields";
import { AuthIcon } from "./icon";

export const newPasswordRules = {
  new: newPasswordError,
  again: (value: string, values: Record<string, string>) =>
    !value ? "Enter it again." : value !== values.new ? "The passwords don’t match." : "",
};

/** A new password, typed twice, with the rule under it. */
export function NewPassword({
  errors,
  onLeaveAgain,
}: {
  errors: { new?: ReactNode; again?: ReactNode };
  onLeaveAgain: () => void;
}) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const isLongEnough = password.length >= PASSWORD_MIN;
  return (
    <div className="lgn-in">
      <div className="lgn-2">
        <PasswordField
          name="new"
          label="Password"
          autoComplete="new-password"
          error={errors.new}
          onChange={(event) => setPassword(event.target.value)}
        />
        <PasswordField
          name="again"
          label="Confirm password"
          autoComplete="new-password"
          error={errors.again}
          onChange={(event) => setAgain(event.target.value)}
          onBlur={onLeaveAgain}
        />
      </div>
      <p className={isLongEnough ? "lgn-ht ok" : "lgn-ht"} id="rule">
        {isLongEnough ? <AuthIcon name="check" /> : null}
        {isLongEnough && password === again
          ? "Passwords match"
          : `At least ${PASSWORD_MIN} characters`}
      </p>
    </div>
  );
}
