/** What one interaction's message says, in the words the intent page shows. */
export type MessageSummary = {
  /** Short label, e.g. "POST", "tools/call", "RESULT". */
  method: string;
  call: string;
  /** One line for the list of hops. */
  description: string;
  body: string;
  /** The whole message, indented. */
  json: string;
  /** Set when a gateway reports that it let a call through, e.g. "POST /stripe/v1/refunds". */
  allowed?: string;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown) => (typeof value === "string" ? value : "");

export const shorten = (value: string, length: number) =>
  value.length > length ? `${value.slice(0, length - 1).trimEnd()}…` : value;

const withoutQuery = (path: string) => path.split("?")[0] ?? path;

function parse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/** Messages are plain text or JSON in a few known shapes; anything else is shown as it is. */
export function readMessage(message: string): MessageSummary {
  const parsed = parse(message);
  if (!isObject(parsed)) {
    return {
      method: "MESSAGE",
      call: "Message",
      description: shorten(message, 240),
      body: message,
      json: JSON.stringify({ message: parsed }, null, 2),
    };
  }

  // `body` is often JSON inside a string.
  const body = typeof parsed.body === "string" ? parse(parsed.body) : parsed.body;
  const json = JSON.stringify("body" in parsed ? { ...parsed, body } : parsed, null, 2);
  const bodyText = typeof body === "string" ? body : body === undefined ? "" : JSON.stringify(body);
  const summary = (
    method: string,
    call: string,
    description: string,
    content: string,
  ): MessageSummary => ({ method, call, description, body: shorten(content, 1000), json });

  if (text(parsed.allowed)) {
    const allowed = withoutQuery(text(parsed.allowed));
    return {
      ...summary("CHECK", text(parsed.allowed), `Allowed ${allowed}`, "The call was allowed."),
      allowed,
    };
  }

  if (parsed.method === "tools/call") {
    const params = isObject(parsed.params) ? parsed.params : undefined;
    if (params) {
      const name = text(params.name) || "a service";
      return summary("tools/call", name, `Called ${name}`, JSON.stringify(params.arguments ?? {}));
    }
    const status = text(parsed.status) || "a result";
    return summary("RESULT", `tools/call → ${status}`, `Returned ${status}`, `Status: ${status}`);
  }

  if (text(parsed.path)) {
    const method = text(parsed.method) || "CALL";
    return summary(
      method,
      `${method} ${text(parsed.path)}`,
      `${method} ${withoutQuery(text(parsed.path))}`,
      bodyText || "No body.",
    );
  }

  if (typeof parsed.status === "number") {
    return summary(
      "RESULT",
      `Status ${parsed.status}`,
      `Returned ${parsed.status}`,
      bodyText || "No body.",
    );
  }

  const fields = Object.entries(parsed)
    .filter(([, value]) => value !== "" && value !== null)
    .map(([key, value]) => `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`)
    .join(" · ");
  return summary("MESSAGE", "Message", shorten(fields, 240), fields);
}
