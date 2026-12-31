import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { DetailBar } from "@/components/report/detail-bar";
import { PeriodPicker } from "@/components/report/period-picker";
import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getCombos } from "@/lib/api/combos";
import { getUser } from "@/lib/api/users";
import { parsePeriod } from "@/lib/ranges";
import { homeHref, rangeHref, userHref } from "@/lib/routes";

import { UserView } from "../_components/user-view";

export const metadata: Metadata = { title: "User" };

export default function UserPage({ params, searchParams }: PageProps<"/users/[userId]">) {
  return (
    <Main variant="ag" className="usr-main">
      <Suspense fallback={<TopBar title="User" />}>
        <UserDetails params={params} searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function UserDetails({ params, searchParams }: PageProps<"/users/[userId]">) {
  const range = parsePeriod(await searchParams);
  const id = decodeURIComponent((await params).userId);
  const result = await getUser(id, range);
  if (!result.ok) {
    if (result.error === "unauthorized") redirect("/login");
    if (result.error === "not_found") notFound();
    return (
      <>
        <TopBar title="User">
          <PeriodPicker period={range} />
        </TopBar>
        <div className="ag-page fs-page">
          <LoadError what="this user" error={result.error} />
        </div>
      </>
    );
  }

  const { user, position, canManage } = result.data;
  return (
    <>
      <DetailBar
        // Only admins have the Users list. For everyone else this is their own profile.
        {...(canManage
          ? {
              list: { label: "Users", href: rangeHref("/users", range) },
              position,
              previous: position.previous === null ? null : userHref(position.previous, range),
              next: position.next === null ? null : userHref(position.next, range),
            }
          : { list: { label: "Home", href: homeHref() } })}
        title={user.name}
        noun="user"
        range={range}
      />
      <div className="ag-page ag-d2 fp">
        <UserView detail={result.data} range={range} combos={getCombos(result.data, range)} />
      </div>
    </>
  );
}
