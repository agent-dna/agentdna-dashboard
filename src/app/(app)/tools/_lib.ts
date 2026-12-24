import { type CheckKey, checks } from "@/config/checks";
import type { AgentScores, CountByCheck, Tool } from "@/lib/api/tools";
import { wholePercents } from "@/lib/share";

/** Longer explanations of the checks than `checks` has. */
export const checkTips: Record<CheckKey, string> = {
  grade: "Opens every signed envelope in the chain, from the person to the last agent.",
  safe: "Checks that the agent and the app are on your safe list.",
  cbac: "Compares the call with the prompt and the policy, and looks for drift.",
};

/** The order of the "Incidents by check" split, which also sets its colors. `other` has the gray one. */
export const splitKeys = ["grade", "cbac", "safe", "other"] as const;
export type SplitKey = (typeof splitKeys)[number];

export const splitLabels: Record<SplitKey, string> = {
  grade: checks.grade.label,
  cbac: checks.cbac.label,
  safe: checks.safe.label,
  other: "Other",
};

/** Share of the incidents in each of `splitKeys`, as text: "33%", or "<1%" for a few. */
export function checkShares(counts: CountByCheck) {
  const values = splitKeys.map((key) => counts[key]);
  return wholePercents(values).map((share, index) =>
    values[index] && !share ? "<1%" : `${share}%`,
  );
}

export const totalOf = (counts: CountByCheck) =>
  splitKeys.reduce((sum, key) => sum + counts[key], 0);

export type ToolAgent = {
  id: string;
  name: string;
  /** In the range. */
  calls: number;
  /** From the CBAC service. `null` when it has none for this agent and tool. */
  scores: { trust: number; intent: number; policy: number; hallucination: number } | null;
};

/** The agents that called a tool in the range, and those with a score that called it before. */
export function toToolAgents(callers: Tool["agents"], scored: readonly AgentScores[]): ToolAgent[] {
  const calls = new Map(callers.map((agent) => [agent.id, agent.calls]));
  const known = new Set(scored.map((agent) => agent.agentDID));
  return [
    ...scored.map((agent) => {
      const scores = {
        trust: agent.trust,
        intent: agent.intentScore,
        policy: agent.policyScore,
        hallucination: agent.hallucinationScore,
      };
      return {
        id: agent.agentDID,
        name: agent.agentName || agent.agentDID,
        calls: calls.get(agent.agentDID) ?? 0,
        // The API sends zeros when there are no scores.
        scores: Object.values(scores).some((score) => score !== 0) ? scores : null,
      };
    }),
    ...callers.filter((agent) => !known.has(agent.id)).map((agent) => ({ ...agent, scores: null })),
  ];
}
