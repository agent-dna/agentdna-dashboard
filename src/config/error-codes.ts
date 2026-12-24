import type { CheckKey, RiskKey } from "./checks";

/** The check that answers with this code, or `null` for errors of the tools themselves. */
export function checkOfCode(code: number): CheckKey | null {
  if (code === 1001) return "safe";
  if (code >= 2000 && code < 3000) return "grade";
  // 91xx: the CBAC service didn't give a verdict.
  if ((code >= 3000 && code < 4000) || (code >= 9100 && code < 9200)) return "cbac";
  return null;
}

/** The API's severities. "Warning" is its lowest one. */
export function riskOfSeverity(severity: string): RiskKey {
  const risks: Record<string, RiskKey> = { critical: "C", high: "H", medium: "M" };
  return risks[severity.toLowerCase()] ?? "L";
}

/** Color of a code's badge. */
export const levelOfRisk = (risk: RiskKey) =>
  risk === "C" ? ("c" as const) : risk === "H" ? ("h" as const) : ("l" as const);
