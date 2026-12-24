import type { ComponentProps } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type EntityKind = "agents" | "apps";

export type EntityChipProps = Omit<ComponentProps<"button">, "children"> & {
  kind: EntityKind;
  /** The agent's or app's name, shown on the chip. */
  name: string;
};

/**
 * `.chip` from `styles.css`: an agent or app in a drawer, with its icon. Clicking it opens that agent's or
 * app's drawer (the prototype's `data-act="entity"`); pass that as `onClick`.
 */
export function EntityChip({ kind, name, className, type = "button", ...props }: EntityChipProps) {
  return (
    <button type={type} className={cn("chip", className)} {...props}>
      <Icon name={kind === "agents" ? "agent" : "app"} />
      {name}
    </button>
  );
}
