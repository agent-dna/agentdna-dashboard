import { checks as knownChecks } from "@/config/checks";
import { checkOfCode } from "@/config/error-codes";

import type { Check, HopChecks } from "./flow";
import { toHopChecks } from "./gateway";
import type { IntentPage } from "./model";

type Hop = IntentPage["hops"][number];

const grade = knownChecks.grade.label;

/** The check that raised a hop's incident. An error that isn't from a check goes by its title. */
function failedCheck({ code, issue, desc }: Hop): Check {
  const key = code === undefined ? null : checkOfCode(code);
  return {
    name: key ? knownChecks[key].label : issue,
    detail: key ? [issue, desc].filter(Boolean).join(" · ") : desc || "Failed",
    short: "Failed",
    result: "fail",
  };
}

/** The hop, among those its receiver adds right after a call, where GRADE failed. */
function gradeFailureAfter(hop: Hop, hops: readonly Hop[]) {
  const receiver = hop.on.at(-1);
  if (hop.on.length < 2) return undefined;
  for (const next of hops) {
    if (next.n <= hop.n || next.branch !== hop.branch) continue;
    if (next.on.length > 1 || next.on[0] !== receiver) return undefined;
    if (hopChecks(next, hops).items.some(({ name, result }) => name === grade && result === "fail"))
      return next.n;
  }
  return undefined;
}

/**
 * The checks of a hop. The API only lists those of the ADNA Gateway. GRADE runs on every hop and
 * raises an incident when it fails, so without one it passed.
 */
export function hopChecks(hop: Hop, hops: readonly Hop[]): HopChecks {
  const reported = toHopChecks(hop.checks);

  if (hop.status === "incident") {
    const failed = failedCheck(hop);
    const others = reported?.items ?? [gradeItem()];
    const items = others.some(({ name }) => name === failed.name)
      ? others.map((item) => (item.name === failed.name ? failed : item))
      : [...others, failed];
    return { kind: reported?.kind ?? "incident", summary: `${failed.name} failed`, items };
  }
  if (reported) return reported;

  const failedAt = gradeFailureAfter(hop, hops);
  return {
    kind: "grade",
    summary: `${grade} ${failedAt === undefined ? "passed" : "failed"}`,
    items: [gradeItem(failedAt)],
  };
}

const gradeItem = (failedAt?: number): Check =>
  failedAt === undefined
    ? { name: grade, detail: "Passed", short: "Passed", result: "ok" }
    : { name: grade, detail: `Failed · see hop ${failedAt}`, short: "Failed", result: "fail" };
