import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { RangeTabs } from "@/components/report/range-tabs";
import { getUsers } from "@/lib/api/users";
import { rangeSearchSchema } from "@/lib/ranges";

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
  const { range } = rangeSearchSchema.parse(await searchParams);
  const result = await getUsers(range);
  if (!result.ok && result.error === "unauthorized") redirect("/login");

  return (
    <>
      <TopBar title="Users">
        <RangeTabs page="/users" value={range} />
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
