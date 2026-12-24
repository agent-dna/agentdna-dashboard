import type { Intent, IntentFilter } from "@/lib/api/intents";
import { shortenId } from "@/lib/format";

export type Result = "blocked" | "warning" | "successful";
export type Severity = "c" | "h" | "l";

export const resultLabels: Record<Result, string> = {
  blocked: "Blocked",
  warning: "Warning",
  successful: "Successful",
};

export const severityLabels: Record<Severity, string> = { c: "Critical", h: "High", l: "Low" };

/** Card title for each filter, in the design's words. */
export const filterTitles: Record<IntentFilter, string> = {
  all: "All intents",
  threats: "Blocked",
  safe: "Successful",
};

export function resultOf(intent: Intent): Result {
  if (intent.threatDetected) return "blocked";
  return intent.warnings.length > 0 ? "warning" : "successful";
}

/** The design has three severities; the API also sends Medium and Warning, which show as Low. */
function severityOf(value: string): Severity {
  const severity = value.toLowerCase();
  if (severity === "critical") return "c";
  return severity === "high" ? "h" : "l";
}

const severityOrder: readonly Severity[] = ["c", "h", "l"];

/** The intent's most severe code, or `undefined` when it has none. */
export function mainCodeOf(intent: Intent) {
  return intent.warnings
    .map((warning) => ({ ...warning, level: severityOf(warning.severity) }))
    .toSorted((a, b) => severityOrder.indexOf(a.level) - severityOrder.indexOf(b.level))[0];
}

export type GroupBy = "none" | "result" | "severity" | "creator";

export const groupLabels: Record<GroupBy, string> = {
  none: "None",
  result: "Result",
  severity: "Severity",
  creator: "Created by",
};

/** Splits rows into labelled groups, in the design's order. Rows keep their order inside a group. */
export function groupIntents(intents: readonly Intent[], by: GroupBy) {
  if (by === "none") return [{ rows: intents }];

  const labelOf = (intent: Intent) => {
    if (by === "result") return resultLabels[resultOf(intent)];
    if (by === "creator") return creatorOf(intent);
    const code = mainCodeOf(intent);
    return code ? severityLabels[code.level] : "No code";
  };
  const order =
    by === "result"
      ? Object.values(resultLabels)
      : by === "severity"
        ? [...Object.values(severityLabels), "No code"]
        : [...new Set(intents.map(labelOf))].toSorted((a, b) => a.localeCompare(b, "en"));

  return order
    .map((label) => ({ label, rows: intents.filter((intent) => labelOf(intent) === label) }))
    .filter((group) => group.rows.length > 0);
}

export function creatorOf(intent: Intent) {
  return intent.initiatorName || shortenId(intent.initiatorDID);
}
