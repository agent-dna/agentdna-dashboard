import { checks } from "@/config/checks";

import { type FlowHop, type IntentFlow, isProblem, runsChecks } from "./flow";

/** `none`: nothing happened yet. `quiet`: a warning that never stops a call. */
export type Dot = "ok" | "fail" | "warn" | "quiet" | "none";

export type CardIcon =
  "time" | "shield" | "incident" | "check" | "key" | "record" | "warning" | "person";

export type CardChip = {
  icon?: CardIcon;
  /** Shown as before, **strong**, after. */
  before?: string;
  strong?: string;
  after?: string;
  /** `red`, or an LHI band. */
  tone?: "red" | LhiBand;
  title?: string;
};

export type CardState = {
  /** Missing: the API doesn't say, or the node runs no checks. */
  check?: Dot;
  credential: Dot;
  chips: readonly CardChip[];
  /** Shown when there are no chips. */
  hint: string;
  banner?: { tone: "red" | "warn" | "quiet"; icon: CardIcon; text: string };
};

export type LhiBand = "lhi-red" | "lhi-orange" | "lhi-yellow" | "lhi-green";
const lhiBand = (score: number): LhiBand =>
  score < 5 ? "lhi-red" : score < 7 ? "lhi-orange" : score < 8 ? "lhi-yellow" : "lhi-green";

const formatSeconds = (seconds: number) =>
  seconds < 1 ? `${Math.max(1, Math.round(seconds * 1000))} ms` : `${seconds.toFixed(1)} s`;

/** Average time from a call to the node until it next sends something. */
function responseTime(key: string, hops: readonly FlowHop[]) {
  const times = hops.flatMap((hop) => {
    if (hop.to !== key || hop.from === key) return [];
    const answer = hops.find((other) => other.n > hop.n && other.from === key);
    return answer ? [answer.seconds - hop.seconds] : [];
  });
  return times.length > 0 ? times.reduce((sum, time) => sum + time, 0) / times.length : undefined;
}

/** What a node's card says after the first `upTo` hops. */
export function cardStateOf(flow: IntentFlow, key: string, upTo: number): CardState {
  const node = flow.nodes[key];
  const hops = flow.hops.slice(0, upTo).filter((hop) => hop.nodes.includes(key));
  const isReached = hops.length > 0;
  const nothing: CardState = {
    credential: "none",
    chips: [],
    hint: isReached ? "—" : "Not reached yet",
  };
  if (!node) return nothing;

  const sent = hops.filter((hop) => hop.from === key);
  const withCredential = sent.filter((hop) => hop.credential);
  const isRejected = sent.some((hop) => hop.status === "rejected");
  const sentCredential: Dot = withCredential.some((hop) => hop.credential === "bad")
    ? "fail"
    : withCredential.length > 0
      ? "ok"
      : "none";

  switch (node.kind) {
    case "person":
    case "sign-in": {
      if (!flow.signIn) return { ...nothing, credential: sentCredential };
      const { isVerified } = flow.signIn;
      const isIdp = node.kind === "sign-in";
      const isChecked = hops.some((hop) => hop.kind === "sign-in");
      const hasHandedOver = sent.some((hop) => hop.kind === "call");
      const check: Dot = !isChecked ? "none" : isVerified ? "ok" : "quiet";
      const text = isVerified ? (isIdp ? "SSO + MFA" : "Okta") : isIdp ? "Not used" : "Password";
      return {
        ...nothing,
        check,
        credential: isIdp ? check : hasHandedOver ? "ok" : "none",
        chips: [{ after: isChecked ? text : "—" }],
        banner:
          isChecked && !isVerified && !isIdp
            ? { tone: "quiet", icon: "person", text: "No Okta sign-in" }
            : undefined,
      };
    }

    case "record": {
      const isRecorded = hops.some((hop) => hop.kind === "record");
      return {
        ...nothing,
        check: isRecorded ? "ok" : "none",
        credential: isRecorded && flow.signIn?.isVerified ? "ok" : "none",
        chips: [
          isRecorded
            ? { icon: "record", strong: String(flow.hops.length), after: "\u00a0hops kept" }
            : { icon: "record", after: "Waiting" },
        ],
      };
    }

    case "agent": {
      const last = withCredential.findLast((hop) => hop.credentialChip);
      const problem = problemAt(key, hops);
      return {
        ...nothing,
        check: !isReached ? "none" : isRejected || problem?.tone === "red" ? "fail" : "ok",
        credential: sentCredential,
        chips: [
          ...gradeChip(key, hops),
          ...(last?.credentialChip
            ? [
                {
                  icon: "key" as const,
                  after: last.credentialChip.text,
                  title: last.credentialChip.title,
                  tone: last.credential === "bad" ? ("red" as const) : undefined,
                },
              ]
            : []),
        ],
        hint: isReached ? "No app calls" : nothing.hint,
        banner: problem,
      };
    }

    case "gateway": {
      const checked = hops.filter(
        (hop) =>
          hop.host === key &&
          (hop.kind === "check" ||
            hop.status === "incident" ||
            (hop.checks && hop.checks.kind !== "grade")),
      );
      const incidents = checked.filter((hop) => hop.status === "incident").length;
      const failed = checked.filter(
        (hop) =>
          hop.status === "incident" || hop.checks?.items.some(({ result }) => result === "fail"),
      ).length;
      const problem = problemAt(key, hops);
      const isDone = flow.signIn ? checked.length > 0 : isReached;
      const chips = gradeChip(key, hops);
      if (checked.length > 0)
        chips.push({
          icon: "shield",
          strong: String(checked.length - failed),
          after: `/${checked.length}`,
          title: "Gateway checks that passed",
        });
      if (incidents > 0)
        chips.push({ icon: "incident", strong: String(incidents), tone: "red", title: "Incident" });
      return {
        ...nothing,
        check: !isDone
          ? "none"
          : failed > 0
            ? "fail"
            : problem
              ? "warn"
              : flow.signIn?.isVerified === false
                ? "quiet"
                : "ok",
        credential: hops.some((hop) => hop.isForwarded) ? "ok" : "none",
        chips,
        banner: problem,
      };
    }

    case "app": {
      const isStopped = flow.stopped?.node === key && flow.stopped.hop <= upTo;
      const problem = problemAt(key, hops);
      const time = responseTime(key, hops);
      const hasChecks = runsChecks(flow, key);
      const chips = hasChecks ? gradeChip(key, hops) : [];
      if (node.lhi && isReached)
        chips.push({
          before: "LHI ",
          strong: node.lhi.score.toFixed(1),
          tone: lhiBand(node.lhi.score),
          title: `LHI for ${node.lhi.agent} → ${node.name}, out of 10`,
        });
      if (isStopped) chips.push({ after: "Not sent", tone: "red" });
      else if (time !== undefined) chips.push({ icon: "time", after: formatSeconds(time) });
      return {
        ...nothing,
        check: !hasChecks
          ? undefined
          : !isReached
            ? "none"
            : isStopped || problem?.tone === "red"
              ? "fail"
              : problem
                ? "warn"
                : "ok",
        credential: node.hasKey && isReached && !isStopped ? "ok" : "none",
        chips,
        banner: problem,
      };
    }
  }
}

/** GRADE on the hops a node took part in. A failure counts only for the node that ran the check. */
function gradeChip(key: string, hops: readonly FlowHop[]): CardChip[] {
  const { label, description } = checks.grade;
  const results = hops.flatMap((hop) =>
    (hop.checks?.items ?? [])
      .filter(({ name }) => name === label)
      .map(({ result }) => (hop.host === key ? result : "ok")),
  );
  if (results.length === 0) return [];
  const isFailed = results.includes("fail");
  return [
    {
      icon: isFailed ? "incident" : "check",
      before: `${label} `,
      strong: isFailed ? "Failed" : "Passed",
      tone: isFailed ? "red" : undefined,
      title: `${label}: ${description}`,
    },
  ];
}

/** The worst thing that happened on a node's own checks so far. */
function problemAt(key: string, hops: readonly FlowHop[]): CardState["banner"] {
  const own = hops.filter((hop) => hop.host === key);
  const incident = own.find((hop) => hop.status === "incident");
  if (incident) return { tone: "red", icon: "incident", text: `Incident · ${incident.issue}` };
  const warning = own.find((hop) => hop.status === "warning");
  if (warning) return { tone: "warn", icon: "warning", text: `Warning · ${warning.issue}` };
  return undefined;
}

/** The nodes ringed while a hop is the current one. A stopped call rings none: its line is red instead. */
export function ringedNodes(hop: FlowHop): readonly string[] {
  if (isProblem(hop)) return [];
  if (hop.kind === "check") return [hop.host];
  return [hop.from, hop.via, hop.to].filter((key) => key !== undefined);
}
