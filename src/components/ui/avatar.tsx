import type { ComponentProps } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type AvatarProps = Omit<ComponentProps<"span">, "children"> &
  (
    | {
        /** Up to two letters, e.g. "HK". */
        initials: string;
        job?: never;
      }
    | {
        /** A scheduled job, which has no person: dashed circle with a clock (`.avatar.job`). */
        job: true;
        initials?: never;
      }
  );

/**
 * `.avatar` from `styles.css`: a person's or team's initials in a circle. Show the name next to it, or give
 * the parent the accessible name.
 */
export function Avatar({ initials, job, className, ...props }: AvatarProps) {
  return (
    <span className={cn("avatar", job && "job", className)} {...props}>
      {job ? <Icon name="clock" /> : initials}
    </span>
  );
}
