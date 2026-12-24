"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { Segmented } from "@/components/ui/segmented";
import {
  agentHref,
  type AgentRangeKey,
  agentRangeKeys,
  type AgentsQuery,
  agentsHref,
  presetRange,
  rangeKeys,
} from "@/lib/routes";

const optionOf = (value: AgentRangeKey) => ({
  value,
  label: value === "all" ? "All time" : value,
});
const listOptions = rangeKeys.map(optionOf);
const agentOptions = agentRangeKeys.map(optionOf);

/** The range in the URL, for the list (no `agent`) and for the page of one agent, which also has all time. */
export function AgentRangeTabs({
  value,
  agent,
  query,
}: {
  value: AgentRangeKey;
  agent?: string;
  /** The rest of the list's URL, kept when the range changes. */
  query?: Omit<AgentsQuery, "range">;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(value);
  const hrefOf = (range: AgentRangeKey): Route =>
    agent === undefined
      ? agentsHref({ ...query, range: presetRange(range) })
      : agentHref(agent, { range });

  return (
    <Segmented
      label="Date range"
      options={agent === undefined ? listOptions : agentOptions}
      value={shown}
      onChange={(range) =>
        startTransition(() => {
          setShown(range);
          router.push(hrefOf(range), { scroll: false });
        })
      }
    />
  );
}
