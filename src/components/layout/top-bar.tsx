import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type TopBarProps = {
  title: string;
  /** The screen's extra header class, e.g. `"in-h"` (Intents). */
  className?: string;
  children?: ReactNode;
};

/** Bar at the top of every page: the page's `<h1>`, with its actions on the right. Render one per page. */
export function TopBar({ title, className, children }: TopBarProps) {
  return (
    <header className={cn("header", className)}>
      <h1>{title}</h1>
      {children ? <div className="right">{children}</div> : null}
    </header>
  );
}
