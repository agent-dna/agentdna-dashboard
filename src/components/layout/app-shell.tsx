import type { ReactNode } from "react";

import { Sidebar, type SidebarProps } from "@/components/layout/sidebar";

export type AppShellProps = SidebarProps & { children: ReactNode };

/**
 * Sidebar on the left, page on the right. Each page renders its own `<Main>`, because the
 * prototype scopes each screen's CSS to its `<main>` class.
 */
export function AppShell({ children, ...sidebar }: AppShellProps) {
  return (
    // `flex-none`: <body> is a flex column as tall as the window, and the page is often taller.
    <div className="app flex-none" id="app">
      <Sidebar {...sidebar} />
      {children}
    </div>
  );
}
