import type { ComponentProps } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

/** Row of chips under a card's header. */
export function ChipBar({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("nx-bar", className)} {...props} />;
}

export function ChipDivider() {
  return <i className="nx-div" />;
}

export type ChipProps = ComponentProps<"button"> & {
  icon: IconName;
  /** Has a value set. */
  active?: boolean;
};

/** Pill that shows a filter or sort and opens its menu. */
export function Chip({ icon, active = false, className, children, ...props }: ChipProps) {
  return (
    <button type="button" className={cn("nx-chip", active && "on", className)} {...props}>
      <Icon family="ix-i" name={icon} />
      <b>{children}</b>
      <Icon family="ix-i" name="chevron-down" className="cv" />
    </button>
  );
}

/** Quiet "+ Filter" button at the end of a chip row. */
export function AddChip({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" className={cn("nx-add", className)} {...props}>
      <Icon family="ix-i" name="plus" />
      {children}
    </button>
  );
}
