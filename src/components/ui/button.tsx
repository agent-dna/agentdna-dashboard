import Link from "next/link";
import type { ComponentProps } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "danger" | "destructive" | "ghost" | "dark";

export type ButtonProps = ComponentProps<"button"> & {
  /**
   * `primary` (blue), `danger` (red text), `destructive` (red fill, confirm dialogs), `ghost` (no border),
   * `dark` (Ask ADNA). Leave out for the plain white button.
   */
  variant?: ButtonVariant;
  /** Icon before the label, as the prototype's `${icon(…)}Label`. */
  icon?: IconName;
  /** Icon after the label, e.g. `ext` on "Open in Agents". */
  iconEnd?: IconName;
  /** Highlighted (`.on`), e.g. a toggled icon button. */
  on?: boolean;
  /** `"sm"`: the smaller icon button (`.sm`). */
  size?: "sm";
};

/** `.btn` from `styles.css`. Defaults to `type="button"` so it never submits a form by accident. */
export function Button({
  variant,
  icon,
  iconEnd,
  on = false,
  size,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={cn("btn", variant, on && "on", size, className)} {...props}>
      {icon ? <Icon name={icon} /> : null}
      {children}
      {iconEnd ? <Icon name={iconEnd} /> : null}
    </button>
  );
}

export type ButtonLinkProps = ComponentProps<typeof Link> & Pick<ButtonProps, "variant" | "icon">;

/** A link that looks like a `Button`: use it when a button would only go to another page. */
export function ButtonLink({ variant, icon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={cn("btn", variant, className)} {...props}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </Link>
  );
}

export type IconButtonProps = Omit<ButtonProps, "children" | "icon" | "iconEnd" | "aria-label"> & {
  icon: IconName;
  /** Icon-only buttons have no visible text, so a name is required. */
  label: string;
};

/** Icon-only `.btn.icon`. The label is its accessible name. */
export function IconButton({ icon, label, className, ...props }: IconButtonProps) {
  return <Button icon={icon} aria-label={label} className={cn("icon", className)} {...props} />;
}
