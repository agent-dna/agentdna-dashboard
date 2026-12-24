import type { ReactNode } from "react";

/** Page body under the `TopBar`: standard padding and spacing. */
export function PageContent({ children }: { children: ReactNode }) {
  return <div className="ix">{children}</div>;
}
