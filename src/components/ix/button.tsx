import type { ComponentProps } from "react";

import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

export type ButtonProps = ComponentProps<"button"> & {
  variant?: "outline" | "dark";
  /** Highlighted, e.g. a filter button while filters are on. */
  active?: boolean;
};

export function Button({
  className,
  variant = "outline",
  active = false,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn("ix-btn", variant === "dark" && "dark", active && "on", className)}
      {...props}
    />
  );
}

export type IconButtonProps = Omit<ButtonProps, "children" | "aria-label"> & {
  icon: IconName;
  /** Icon-only buttons have no visible text, so a name is required. */
  label: string;
};

export function IconButton({ icon, label, className, ...props }: IconButtonProps) {
  return (
    <Button aria-label={label} title={label} className={cn("icon", className)} {...props}>
      <Icon family="ix-i" name={icon} />
    </Button>
  );
}

/** Underlined text that acts as a button, e.g. "Show 10 more". */
export function LinkButton({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} className={cn("ix-link", className)} {...props} />;
}

/** Small dark count inside a button, e.g. the number of active filters. */
export function ButtonCount({ children }: { children: number }) {
  return <span className="ix-n">{children}</span>;
}
