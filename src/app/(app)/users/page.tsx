import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { PeriodPicker } from "@/components/report/period-picker";
import { getAccount, ownId } from "@/lib/api/account";
import { getUsers } from "@/lib/api/users";
import { parsePeriod } from "@/lib/ranges";
import { userHref } from "@/lib/routes";

import { UsersView } from "./_components/users-view";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage({ searchParams }: PageProps<"/users">) {
  return (
    <Main variant="ag" className="usr-main">
      <Suspense fallback={<TopBar title="Users" />}>
        <Users searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function Users({ searchParams }: Pick<PageProps<"/users">, "searchParams">) {
  const range = parsePeriod(await searchParams);
  const account = await getAccount();
  // Only admins see other people. Everyone else gets their own page.
  if (account.ok && !account.data.is_admin) redirect(userHref(ownId(account.data), range));
  const result = await getUsers(range);
  if (!result.ok && result.error === "unauthorized") redirect("/login");

  return (
    <>
      <TopBar title="Users">
        <PeriodPicker period={range} />
      </TopBar>
      <div className="ag-page fs-page">
        {result.ok ? (
          <UsersView list={result.data} range={range} />
        ) : (
          <LoadError what="users" error={result.error} />
        )}
      </div>
    </>
  );
}
