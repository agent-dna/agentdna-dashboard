"use client";

import { createContext, type ReactNode, use } from "react";

import { type View } from "../_lib/views";

/** What the views share. Passwords are never in here. */
export type Typed = { email: string; username: string; name: string };

export type Screen = {
  typed: Typed;
  /** Keeps what was typed for the next view. */
  keep: (name: string, value: string) => void;
  /** `notice`: a line above the next form, such as "Password changed". */
  show: (view: View, notice?: string) => void;
  notice: ReactNode;
  /** Seconds until another code can be sent, and a number that goes up with each code. */
  codeSent: { wait: number; count: number };
  onCodeSent: (wait: number) => void;
  /** Where a password is asked for: the member's or the admin's form. */
  passwordView: "password" | "admin";
  /** Signed in: opens the dashboard. */
  enter: (role: "user" | "admin") => void;
};

export const ScreenContext = createContext<Screen | null>(null);

export function useScreen() {
  const screen = use(ScreenContext);
  if (!screen) throw new Error("useScreen needs an <AuthScreen>");
  return screen;
}
