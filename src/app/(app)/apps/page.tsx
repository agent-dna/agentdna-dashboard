import type { Metadata } from "next";
import { Suspense } from "react";

import { getApps } from "@/lib/api/apps";

import { ChosenApp } from "./_components/chosen-app";
import { defaultSort, listApps } from "./_lib/app-list";

export const metadata: Metadata = { title: "Apps" };

/** Without an app in the URL, the first app of the list is open. */
export default function AppsPage() {
  return (
    <Suspense>
      <FirstApp />
    </Suspense>
  );
}

async function FirstApp() {
  const apps = await getApps();
  // The layout already shows the error when the list can't be loaded.
  const [first] = apps.ok ? listApps(apps.data, "", defaultSort) : [];
  return first ? <ChosenApp id={first.id} /> : null;
}
