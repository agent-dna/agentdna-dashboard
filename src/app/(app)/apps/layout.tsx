import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getApps } from "@/lib/api/apps";

import { AppList } from "./_components/app-list";

/** The list of apps stays in place, with its search and scroll, while the chosen app on the right changes. */
export default function AppsLayout({ children }: LayoutProps<"/apps">) {
  return (
    <Main variant="ag" className="apx-main">
      <TopBar title="Apps" />
      <Suspense>
        <Apps>{children}</Apps>
      </Suspense>
    </Main>
  );
}

async function Apps({ children }: { children: ReactNode }) {
  const result = await getApps();
  if (!result.ok && result.error === "unauthorized") redirect("/login");
  if (!result.ok)
    return (
      <div className="ag-page fs-page">
        <LoadError what="apps" error={result.error} />
      </div>
    );
  return (
    <div className="apx-split">
      <AppList apps={result.data} />
      {children}
    </div>
  );
}
