import type { Route } from "next";
import { Fragment, type ReactNode, Suspense } from "react";

import { SidebarLink } from "@/components/layout/sidebar-link";
import { Icon, type IconName } from "@/components/ui/icon";

type SidebarPage = {
  href: Route;
  /** Number on the right. May wait for data. */
  count?: ReactNode;
} & ({ icon: IconName; dot?: never } | { dot: string; icon?: never });

/** A link to a page, or a component of its own, e.g. one that opens a menu. */
export type SidebarItem = { label: string } & (
  | (SidebarPage & { render?: never })
  /** `isOptional`: may turn out empty, so it takes no space while its data loads. */
  | { render: ReactNode; isOptional?: boolean }
);

export type SidebarSection = {
  label?: string;
  items: readonly SidebarItem[];
};

export type SidebarProps = {
  /** Workspace name and menu, at the top. */
  workspace: ReactNode;
  /** Signed-in person, at the bottom. */
  account?: ReactNode;
  sections: readonly SidebarSection[];
};

/** Side navigation. Narrows to icons only on small screens. */
export function Sidebar({ workspace, account, sections }: SidebarProps) {
  return (
    <nav className="sidebar" aria-label="Primary">
      {workspace}
      <div className="nav-gap" />
      {sections.map((section, index) => (
        <Fragment key={section.label ?? index}>
          {section.label ? <div className="nav-label">{section.label}</div> : null}
          {section.items.map((item) => (
            <SidebarEntry key={item.label} item={item} />
          ))}
        </Fragment>
      ))}
      <Suspense fallback={null}>{account}</Suspense>
    </nav>
  );
}

function SidebarEntry({ item }: { item: SidebarItem }) {
  if ("render" in item && item.render) {
    // Keeps its row while its data loads, unless the row may not come.
    const fallback = item.isOptional ? null : <div className="nav">{item.label}</div>;
    return <Suspense fallback={fallback}>{item.render}</Suspense>;
  }
  if (!("href" in item)) return null;
  return (
    <SidebarLink href={item.href} className="nav" title={item.label}>
      {item.icon ? (
        <Icon name={item.icon} />
      ) : (
        <span className="dot" style={{ background: item.dot }} />
      )}
      {item.label} {item.count ? <Suspense fallback={null}>{item.count}</Suspense> : null}
    </SidebarLink>
  );
}
