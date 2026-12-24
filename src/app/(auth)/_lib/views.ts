"use client";

import { useSyncExternalStore } from "react";

/**
 * The views of the sign-in screen and their addresses. They switch without loading a page, so what was typed
 * stays, and the browser's Back button works.
 */
export const views = {
  signin: { path: "/login#signin", title: "Sign in" },
  password: { path: "/login#password", title: "Sign in with password" },
  admin: { path: "/login#admin", title: "Admin sign in" },
  code: { path: "/login#code", title: "Enter the code" },
  forgot: { path: "/login#forgot", title: "Reset password" },
  reset: { path: "/login#reset", title: "Set a new password" },
  register: { path: "/signup", title: "Create account" },
} as const;

export type View = keyof typeof views;

/** Which form was used last, so an admin lands on theirs. Never what was typed. */
const LAST_KEY = "adna-signin";

export function rememberRole(role: "user" | "admin") {
  try {
    localStorage.setItem(LAST_KEY, role);
  } catch {
    // Storage is blocked: the next visit starts on the member form.
  }
}

function lastView(): View {
  try {
    return localStorage.getItem(LAST_KEY) === "admin" ? "admin" : "signin";
  } catch {
    return "signin";
  }
}

function currentView(): View {
  if (location.pathname === "/signup") return "register";
  const name = location.hash.slice(1);
  return Object.hasOwn(views, name) && name !== "register" ? (name as View) : lastView();
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

export function showView(view: View) {
  window.history.pushState(null, "", views[view].path);
  listeners.forEach((listener) => listener());
}

/** The view in the address bar. `initial` is what the server renders. */
export function useView(initial: View) {
  return useSyncExternalStore(subscribe, currentView, () => initial);
}
