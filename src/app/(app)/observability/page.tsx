import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { LoadError } from "@/components/layout/load-error";
import { Main } from "@/components/layout/main";
import { TopBar } from "@/components/layout/top-bar";
import { PeriodPicker } from "@/components/report/period-picker";
import { getObservability } from "@/lib/api/observability";
import { parsePeriod, periodId } from "@/lib/ranges";

import { ObservabilityView } from "./_components/observability-view";

export const metadata: Metadata = { title: "Observability" };

/** `?agent=` opens the page with that agent picked: its DID. */
const agentSchema = z.string().optional().catch(undefined);

type Props = PageProps<"/observability">;

export default function ObservabilityPage({ searchParams }: Props) {
  return (
    <Main className="obs-main">
      <Suspense fallback={<TopBar title="Observability" />}>
        <Plane searchParams={searchParams} />
      </Suspense>
    </Main>
  );
}

async function Plane({ searchParams }: Pick<Props, "searchParams">) {
  const search = await searchParams;
  const range = parsePeriod(search);
  const agent = agentSchema.parse(search.agent);
  const result = await getObservability(range);
  if (result.ok)
    return (
      <ObservabilityView
        key={`${periodId(range)}|${agent}`}
        data={result.data}
        range={range}
        now={result.receivedAt}
        agent={agent}
      />
    );
  if (result.error === "unauthorized") redirect("/login");
  return (
    <>
      <TopBar title="Observability">
        <PeriodPicker period={range} />
      </TopBar>
      <div className="obs">
        <LoadError what="the interaction plane" error={result.error} />
      </div>
    </>
  );
}
