import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PeriodPicker } from "@/components/report/period-picker";
import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { getHomeReport } from "@/lib/api/home";
import { parsePeriod } from "@/lib/ranges";

import { HomeView } from "./_components/home-view";

export const metadata: Metadata = { title: "Home" };

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Main>
      <Suspense fallback={<TopBar title="Home" />}>
        <Home searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function Home({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const period = parsePeriod(await searchParams);
  const result = await getHomeReport(period);
  if (!result.ok && result.error === "unauthorized") redirect("/login");

  return (
    <>
      <TopBar title="Home">
        <PeriodPicker period={period} now={result.ok ? result.receivedAt : undefined} hasKeys />
      </TopBar>
      <div className="content">
        {result.ok ? (
          <HomeView report={result.data} period={period} />
        ) : (
          <LoadError what="Home" error={result.error} />
        )}
      </div>
    </>
  );
}
