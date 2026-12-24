/** The AgentDNA checks that can stop a call, with their chart colors. */
export const checkKeys = ["grade", "cbac", "safe"] as const;
export type CheckKey = (typeof checkKeys)[number];

export const checks: Record<CheckKey, { label: string; description: string; color: string }> = {
  grade: { label: "GRADE", description: "Graph of delegation", color: "#4f5bd5" },
  cbac: { label: "CBAC", description: "AI check of the intent", color: "#2a9d8f" },
  safe: { label: "Safe listing", description: "Known agents and hosts", color: "#e0a43a" },
};

/** Severity of an incident and risk of an agent, worst first. */
export const riskKeys = ["C", "H", "M", "L"] as const;
export type RiskKey = (typeof riskKeys)[number];

export const risks: Record<RiskKey, string> = { C: "Critical", H: "High", M: "Medium", L: "Low" };

export const riskRank = (risk: RiskKey) => riskKeys.indexOf(risk);

/** For an error that isn't from one of the checks, e.g. a tool that failed. */
const otherError = { label: "Other", description: "Not from a check", color: "#b3b8c2" };

export const checkOrOther = (check: CheckKey | null) => (check ? checks[check] : otherError);
