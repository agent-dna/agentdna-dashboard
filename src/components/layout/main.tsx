import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export type MainProps = ComponentProps<"main"> & {
  /** The screen whose CSS applies: `"in"` → `.in-main` (Intents), `"ag"` → Agents, `"ask"` → Ask. Home has none. */
  variant?: "in" | "ag" | "ask";
};

/** The page's white panel next to the sidebar. Every page renders exactly one. */
export function Main({ variant, className, ...props }: MainProps) {
  return <main className={cn("main", variant && `${variant}-main`, className)} {...props} />;
}
