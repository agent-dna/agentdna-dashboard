/**
 * Titles for incident codes, from the backend's `handler/error_code.json`. `intent-info` sends the
 * code (in `rawData.status_code`) but not its title. Delete this once the API sends the title.
 */
const titles: Record<number, string> = {
  1001: "Whitelist Error",
  1002: "Testing Error",
  2001: "COCA Verification Failed (Light)",
  2003: "COCA Verification Failed (Boundary)",
  2999: "Unknown CoCA Error",
  3001: "Intended Action Empty",
  3002: "Policy Lookup Failed",
  3003: "No Policy Available",
  3004: "Policy Index Failed",
  3005: "Policy No Content",
  3101: "Drift Deny",
  3201: "Gap Allow",
  3202: "Gap Deny",
  3301: "No Allowed Chunks",
  3302: "Entailment Allow",
  3303: "Contradiction Deny",
  3401: "No Backend Advise",
  3402: "LLM Error Advise",
  3403: "LLM Keyword Deny",
  3404: "LLM Keyword Allow",
  3405: "LLM Inconclusive Advise",
  3406: "LLM Allow",
  3407: "LLM Deny",
  3408: "LLM Advise",
  3409: "LLM Malformed Advise",
  4001: "MCP Tool Exec Error",
  4002: "MCP Tool Exec Error-2",
  9101: "No Service Configured",
  9102: "Unrecognized Response",
  9103: "Transport Failed",
  9104: "Verdict Without Code",
};

export function incidentTitle(code: unknown) {
  if (typeof code !== "number") return "Incident";
  return titles[code] ?? `Code ${code}`;
}
