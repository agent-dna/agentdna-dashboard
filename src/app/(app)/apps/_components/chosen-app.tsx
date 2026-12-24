import { notFound, redirect } from "next/navigation";

import { LoadError } from "@/components/layout/load-error";
import { getAccount } from "@/lib/api/account";
import { getApp } from "@/lib/api/apps";

import { AppView } from "./app-view";

/** Loads one app and shows it on the right. */
export async function ChosenApp({ id }: { id: string }) {
  const [result, account] = await Promise.all([getApp(id), getAccount()]);
  if (result.ok)
    return (
      <AppView
        key={id}
        app={result.data}
        canChange={account.ok && account.data.is_admin}
        now={result.receivedAt}
      />
    );
  if (result.error === "not_found") notFound();
  if (result.error === "unauthorized") redirect("/login");
  return (
    <section className="apx-side" aria-label="Credentials">
      <div className="ag-page">
        <LoadError what="this app" error={result.error} />
      </div>
    </section>
  );
}
