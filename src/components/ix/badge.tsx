import type { ReactNode } from "react";

/** Outlined result label. */
export function Badge({
  tone,
  children,
}: {
  tone: "blocked" | "warning" | "successful";
  children: ReactNode;
}) {
  return <span className={`ix-badge ${tone}`}>{children}</span>;
}

/** Error code, colored by severity: critical, high or low. */
export function CodeBadge({
  severity,
  title,
  children,
}: {
  severity: "c" | "h" | "l";
  title?: string;
  children: ReactNode;
}) {
  return (
    <span className={`ix-code sev-${severity}`} title={title}>
      {children}
    </span>
  );
}

/** "+2" after a shortened list. `title` should name what is hidden. */
export function MoreBadge({ count, title }: { count: number; title: string }) {
  return (
    <span className="ix-more" title={title}>
      +{count}
    </span>
  );
}
