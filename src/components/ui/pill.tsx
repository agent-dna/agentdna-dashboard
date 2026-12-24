import type { ComponentProps } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type PillProps = ComponentProps<"span"> & {
  /** Colour of the dot before the text (`.d`), e.g. a status or severity colour, or a CSS variable. */
  dot?: string;
  /** Icon before the text instead of a dot. */
  icon?: IconName;
};

/** `.pill` from `styles.css`: a small bordered label, e.g. "● High risk" in a drawer header. */
export function Pill({ dot, icon, className, children, ...props }: PillProps) {
  return (
    <span className={cn("pill", className)} {...props}>
      {dot ? <span className="d" style={{ background: dot }} /> : null}
      {icon ? <Icon name={icon} /> : null}
      {children}
    </span>
  );
}
