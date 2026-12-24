import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/** White bordered box. Compose with `CardHeader` and `CardFooter`; put a `DataTable` straight inside. */
export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("ix-card", className)} {...props} />;
}

/** Title on the left; `children` (filters, search, buttons) on the right. */
export function CardHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="ix-ch">
      <span className="ttl">
        <b>{title}</b>
      </span>
      {children}
    </div>
  );
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("ix-foot", className)} {...props} />;
}

/** Centered message inside a card: nothing found, no access, or a failed request. */
export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  /** An action, e.g. a retry button. */
  children?: ReactNode;
}) {
  return (
    <div className="ix-empty">
      <b>{title}</b>
      <span>{description}</span>
      {children}
    </div>
  );
}
