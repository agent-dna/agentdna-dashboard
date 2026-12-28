"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { parseIntentOrigin } from "@/lib/routes";

type SidebarLinkProps = {
  href: Route;
  className: string;
  title: string;
  children: ReactNode;
};

/**
 * `usePathname` suspends while prerendering routes with unknown dynamic params, so the link
 * renders without its active state first. The rest of the sidebar stays in the static shell.
 */
export function SidebarLink(props: SidebarLinkProps) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <ActiveSidebarLink {...props} />
    </Suspense>
  );
}

function ActiveSidebarLink(props: SidebarLinkProps) {
  const path = usePathname();
  const from = useSearchParams().get("from");
  // An intent belongs to the page it was opened from.
  const pathname = (path.startsWith("/intents/") && parseIntentOrigin(from)?.section.href) || path;
  const isActive =
    pathname === props.href || (props.href !== "/" && pathname.startsWith(`${props.href}/`));

  return <Link {...props} aria-current={isActive ? "page" : undefined} />;
}
