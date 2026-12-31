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
  // CBAC: intent and mapping
  3001: "Intent Missing",
  3002: "Intent Mismatch",
  3003: "Intent Expired",
  3004: "Intent Parse Failed",
  3005: "Unknown Tool",
  3006: "Unknown Argument",
  3007: "Resource Normalization Failed",
  3008: "No Resource",
  3009: "No Active Policy",
  3010: "Interaction ID Reused",
  3011: "Interaction ID Missing",
  3012: "Resource Omitted",
  // CBAC: authorization
  3101: "Policy Deny Rule (Pattern)",
  3102: "Policy Deny Rule (Exact)",
  3103: "Not Granted by Intent",
  3105: "Out of Policy Scope",
  // CBAC: semantic checks
  3204: "Semantic Check Error",
  3205: "Task Misaligned",
  // CBAC: allowed
  3301: "Allowed: No Free Text",
  3302: "Allowed: Free Text Passed",
  // CBAC: audit
  3401: "Audit Failed",
  // CBAC no longer sends these. Older incidents still have them.
  3201: "Gap Allow",
  3202: "Gap Deny",
  3303: "Contradiction Deny",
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
  // The CBAC service failed, or gave no usable verdict
  9001: "CBAC Internal Error",
  9101: "No Service Configured",
  9102: "Unrecognized Response",
  9103: "Transport Failed",
  9104: "Verdict Without Code",
};

export function incidentTitle(code: unknown) {
  if (typeof code !== "number") return "Incident";
  return titles[code] ?? `Code ${code}`;
}
