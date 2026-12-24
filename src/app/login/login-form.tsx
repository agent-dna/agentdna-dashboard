"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ix/button";
import { Segmented } from "@/components/ui/segmented";

import { login } from "./actions";

export function LoginForm() {
  const [state, action, isPending] = useActionState(login, {});

  const [account, setAccount] = useState<"user" | "admin">("user");
  const isAdmin = account === "admin";

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="account" value={account} />
      <Segmented
        label="Account"
        options={[
          { value: "user", label: "Member" },
          { value: "admin", label: "Admin" },
        ]}
        value={account}
        onChange={setAccount}
      />
      <label className="grid gap-1.5 text-[13px] font-medium">
        {isAdmin ? "Username" : "Email"}
        <input
          className="nx-in"
          name="name"
          type={isAdmin ? "text" : "email"}
          autoComplete="username"
          defaultValue={state.name}
          required
        />
      </label>
      <label className="grid gap-1.5 text-[13px] font-medium">
        Password
        <input
          className="nx-in"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-[13px] text-danger-strong">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="dark" className="justify-center" disabled={isPending}>
        {isPending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
