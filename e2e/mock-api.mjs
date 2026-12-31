/**
 * A stand-in for the dashboard API, for the browser tests and for working without a backend:
 *   node e2e/mock-api.mjs            # then AGENTDNA_API_URL=http://localhost:9099 pnpm dev
 * Answers in the shapes of the API reference. All data is made up, and every endpoint is computed from the
 * same interactions, so the numbers agree. Changes are kept until it stops.
 * MOCK_SCALE=8 makes 8 times as many agents, people and intents.
 * Any session is an admin, except the token "member". Sign in with any details.
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_API_PORT ?? 9099);
const SCALE = Number(process.env.MOCK_SCALE ?? 1);
const HOUR = 3_600_000;
const NOW = Date.now();

let seed = 7;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const iso = (time) => new Date(time).toISOString();
const did = (kind, n) => `bafybmi${kind}${String(n).padStart(3, "0")}${"q7x2mk9d4w".repeat(4)}`;

const scaled = (names) =>
  Array.from(
    { length: names.length * SCALE },
    (_, n) =>
      names[n % names.length] + (n < names.length ? "" : ` ${Math.floor(n / names.length) + 1}`),
  );

const users = scaled([
  "Maya Singh",
  "Dana Kim",
  "Tom Becker",
  "Ines Costa",
  "Omar Haddad",
  "Lena Fischer",
  "Raj Patel",
  "Sofia Rossi",
  "Noah Berg",
]).map((name, n) => ({
  userID: n === 8 ? "" : did("usr", n),
  email: `${name.split(" ")[0].toLowerCase()}${n < 9 ? "" : n}@example.com`,
  userName: name,
  createdAt: iso(NOW - (400 - (n % 9) * 37) * 24 * HOUR),
  isActive: true,
}));
const policy = (name) =>
  `# ${name}\n\n${name} handles requests for its team.\n\n## Allowed\n\n- Read records\n- Draft replies\n\n## Restricted\n\n- Do not send payments\n- Do not share personal data\n`;
const agents = scaled([
  "Finance Ops Agent",
  "Invoice Agent",
  "Travel Agent",
  "Mail Agent",
  "Support Agent",
  "Research Agent",
  "Payroll Agent",
  "Legal Review Agent",
  "Data Export Agent",
  "Onboarding Agent",
  "Calendar Agent",
  "Procurement Agent",
]).map((name, n) => ({
  agentID: did("agt", n),
  agentName: name,
  createdAt: iso(NOW - (200 - (n % 12) * 17) * 24 * HOUR),
  deployer: users[n % 5].userID,
  policy: n % 4 === 3 ? "" : policy(name),
  revoked: n === 8,
}));
const tools = [
  "Stripe",
  "Gmail",
  "Salesforce",
  "Slack",
  "Google Drive",
  "Jira",
  "Notion",
  "Zoom",
].map((toolName, n) => ({ toolDID: did("app", n), toolName }));
const codes = [
  [1001, "Whitelist Error", "Critical"],
  [2001, "COCA Verification Failed (Light)", "Low"],
  [2003, "COCA Verification Failed (Boundary)", "Medium"],
  [3101, "Policy Deny Rule (Pattern)", "Critical"],
  [3205, "Task Misaligned", "Critical"],
  [4001, "MCP Tool Exec Error", "High"],
];
const flaggedCodes = [1001, 2001, 2003, 3101, 3205];
const warningTitles = { 5101: "Call to a new host / unknown", 5104: "No auth or weak auth" };
const resources = tools.map(({ toolName }, n) => ({
  resourceID: `https://api.${toolName.toLowerCase().replace(" ", "")}.example`,
  name: toolName,
  trustStatus: ["Trusted", "Trusted", "Unreviewed", "Flagged"][n % 4],
}));
const credentials = tools.map((_, n) => ({
  credentialID: `cred${String(n).padStart(2, "0")}${"9f3ab7c1".repeat(7)}`,
  authMethod: ["oauth2", "api_key", "basic"][n % 3],
  status: { value: "active", reason: "", updatedBy: "", updatedAt: null },
}));
const prompts = [
  "Pay the open invoices from last week",
  "Book a flight to Berlin for Monday",
  "Summarize the support tickets of today",
  "Send the contract to the supplier for review",
  "Export the customer list to a spreadsheet",
  "Find a free slot for the budget meeting",
  "Update the deal status in the CRM",
  "Prepare the payroll report for October",
];

/** One stored interaction per entry. `code` is 0 when all went well. */
const interactions = [];
const intents = [];
for (let n = 0; n < 160 * SCALE; n++) {
  const startedAt = NOW - Math.floor(random() ** 1.6 * 58 * 24 * HOUR) - 10 * 60_000;
  const intentID = `QmMock${String(n).padStart(4, "0")}`;
  const user = users[Math.floor(random() * (users.length - 2))];
  const agent = pick(agents);
  const peer = random() < 0.35 ? pick(agents.filter((other) => other !== agent)) : null;
  const appIndex = Math.floor(random() * tools.length);
  const app = tools[appIndex];
  const caller = peer ?? agent;
  const bad = random() < 0.28 ? pick(codes)[0] : 0;
  const prompt = pick(prompts);
  const chain = [
    [user.userID, user.userName, agent.agentID, agent.agentName, "trigger", prompt, 0],
    peer && [
      agent.agentID,
      agent.agentName,
      peer.agentID,
      peer.agentName,
      "delegate",
      "Take over the next step",
      0,
    ],
    [caller.agentID, caller.agentName, app.toolDID, app.toolName, "delegate", "Call the app", bad],
    [app.toolDID, app.toolName, caller.agentID, caller.agentName, "response", "Done", 0],
    [caller.agentID, caller.agentName, user.userID, user.userName, "response", "All done", 0],
  ].filter(Boolean);
  chain.forEach(([from, fromName, to, toName, type, message, code], step) => {
    const warnings = type === "delegate" && to === app.toolDID && appIndex % 4 > 1 ? [5101] : [];
    interactions.push({
      interactionID: `${intentID}-1.${step + 1}`,
      intentID,
      from,
      fromName,
      to,
      toName,
      type,
      direction: "",
      message,
      code,
      warnings,
      time: startedAt + step * 1300,
      isAppCall: to === app.toolDID,
      appIndex,
    });
  });
  intents.push({ intentID, user, prompt, startedAt, appIndex, reviewStatus: "Unreviewed" });
}
intents.sort((a, b) => b.startedAt - a.startedAt);
interactions.sort((a, b) => b.time - a.time);

const requests = agents.slice(0, 7).map(({ agentID, agentName, policy: text }, n) => ({
  requestID: `req-${1000 + n}`,
  requestType: n === 4 ? "agent_access" : "deploy_agent",
  policy: text,
  creatorDID: users[n % 5].userID,
  agentDID: agentID,
  agentName: n < 3 ? `${agentName.replace(" Agent", "")} Assistant` : agentName,
  requestInfo: "Needed by the team",
  status: ["pending", "pending", "approved", "rejected", "pending", "approved", "approved"][n],
  createdAt: iso(NOW - (n * 19 + 3) * HOUR),
}));

const titleOf = (code) => codes.find(([known]) => known === code)?.[1] ?? "Unknown Threat";
const severityOf = (code) => codes.find(([known]) => known === code)?.[2] ?? "Warning";
const toWarning = (code) => ({ code, title: warningTitles[code], severity: "Low" });
const rowsByIntent = new Map(intents.map(({ intentID }) => [intentID, []]));
for (const row of interactions) rowsByIntent.get(row.intentID).push(row);
const rowsOf = (intentID) => rowsByIntent.get(intentID);
const threatId = (row) => (row.code ? `threat-${row.interactionID}` : "");
const countThreats = (rows) => rows.filter((row) => row.code).length;
const scoreOf = (rows) =>
  rows.length ? Math.round((1 - countThreats(rows) / rows.length) * 10_000) / 100 : 100;

const toInteraction = (row) => ({
  interactionID: row.interactionID,
  from: row.from,
  fromName: row.fromName,
  to: row.to,
  toName: row.toName,
  type: row.type,
  direction: row.direction,
  threat: row.code > 0,
  threatID: threatId(row),
  warnings: row.warnings.map(toWarning),
  intentID: row.intentID,
  time: iso(row.time),
  message: row.message,
  signature: `sig-${row.interactionID}`,
});

function toIntent(intent) {
  const rows = rowsOf(intent.intentID);
  const app = tools[intent.appIndex];
  const warned = rows.filter((row) => row.warnings.length).length;
  const last = Math.max(...rows.map((row) => row.time));
  return {
    intentID: intent.intentID,
    title: intent.prompt.split(" ").slice(0, 5).join(" "),
    titleFull: intent.prompt,
    initiatorDID: intent.user.userID,
    initiatorName: intent.user.userName,
    startedAt: iso(intent.startedAt),
    endedAt: iso(last),
    status: "completed",
    reviewStatus: intent.reviewStatus,
    threatDetected: countThreats(rows) > 0,
    threatCount: countThreats(rows),
    warnings: warned ? [{ ...toWarning(5101), count: warned }] : [],
    flowType: "delegated",
    executor: "user",
    chainDepth: rows.length,
    interactionsCount: rows.length,
    agentsCount: new Set(
      rows.map((row) => row.to).filter((id) => agents.some((agent) => agent.agentID === id)),
    ).size,
    toolsCount: 1,
    appDIDs: [app.toolDID],
    apps: [{ did: app.toolDID, name: app.toolName }],
    firstInteractionAt: iso(intent.startedAt),
    lastInteractionAt: iso(last),
    runtimeSeconds: (last - intent.startedAt) / 1000,
  };
}

/** The member is the first user. They only see intents they started; the API also counts their agents'. */
const isMembers = (intent) => intent.user === users[0];

/** Pages like the API: 10 per page, unless the endpoint takes a size. */
function paged(items, query, key = "list", prefix = "", size = 10) {
  const page = Number(query.get(prefix ? `${prefix}Page` : "page")) || 1;
  const list = items.slice((page - 1) * size, page * size);
  return {
    [key]: list,
    total: items.length,
    page,
    pageSize: size,
    totalPages: Math.ceil(items.length / size),
  };
}
const sizeOf = (query, fallback) => Number(query.get("pageSize")) || fallback;

const since = (query) =>
  ({ "7d": NOW - 168 * HOUR, "30d": NOW - 720 * HOUR, all: 0 })[query.get("range")] ??
  NOW - 24 * HOUR;
/** `?range=`, or `?from=&to=`: two UTC days, both included. */
const isIn = (query, time) =>
  query.get("from")
    ? time >= Date.parse(query.get("from")) && time < Date.parse(query.get("to")) + 24 * HOUR
    : time >= since(query);
function hop(rows) {
  const flagged = rows.filter((row) => flaggedCodes.includes(row.code)).length;
  return {
    count: rows.length,
    allowed: rows.length - flagged,
    elevated: 0,
    flagged,
    outcome: flagged ? "flagged" : "allowed",
    lastAt: rows.length ? iso(Math.max(...rows.map((row) => row.time))) : "0001-01-01T00:00:00Z",
    policies: [...new Set(rows.filter((r) => r.code).map((r) => `${r.code} · ${titleOf(r.code)}`))],
  };
}
const groupBy = (rows, keyOf) => {
  const groups = new Map();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  return groups;
};
const edges = (rows) =>
  [...groupBy(rows, (row) => `${row.from}|${row.to}`)].map(([key, group]) => {
    const [from, to] = key.split("|");
    return { from, to, ...hop(group) };
  });
const isAgent = (id) => agents.some((agent) => agent.agentID === id);
const appCredentials = (match) =>
  [
    ...groupBy(
      interactions.filter((row) => row.isAppCall && match(row)),
      (row) => row.appIndex,
    ),
  ].map(([index, rows]) => ({
    index,
    rows,
    intents: [...new Set(rows.map((row) => row.intentID))],
  }));
const presented = (match) =>
  appCredentials(match).map(({ index, rows, intents: ids }) => ({
    credentialID: credentials[index].credentialID,
    authMethod: credentials[index].authMethod,
    sources: ["server_out"],
    requestCount: rows.length,
    intentCount: ids.length,
    firstUsedAt: iso(Math.min(...rows.map((row) => row.time))),
    lastUsedAt: iso(Math.max(...rows.map((row) => row.time))),
    status: credentials[index].status,
  }));
const applicationAccess = (match) =>
  appCredentials(match).map(({ index, rows, intents: ids }) => ({
    applicationName: tools[index].toolName,
    intentCount: ids.length,
    intentIDs: ids,
    credentials: [
      {
        credentialID: credentials[index].credentialID,
        authMethods: [credentials[index].authMethod],
        status: credentials[index].status.value,
        requestCount: rows.length,
        intentCount: ids.length,
        firstUsedAt: iso(Math.min(...rows.map((row) => row.time))),
        lastUsedAt: iso(Math.max(...rows.map((row) => row.time))),
      },
    ],
  }));
const intentsWith = (match) => {
  const ids = new Set(interactions.filter(match).map((row) => row.intentID));
  return intents.filter((intent) => ids.has(intent.intentID)).map(toIntent);
};
const agentRow = (agent) => {
  const rows = interactions.filter((row) => row.from === agent.agentID);
  return {
    agentID: agent.agentID,
    agentName: agent.agentName,
    createdAt: agent.createdAt,
    deployer: agent.deployer,
    policy: agent.policy,
    totalInteractions: rows.length,
    totalThreats: countThreats(rows),
    score: scoreOf(rows),
  };
};
const toolRow = ({ toolDID, toolName }) => {
  const rows = interactions.filter((row) => row.from === toolDID || row.to === toolDID);
  return {
    toolDID,
    toolName,
    totalInteractions: rows.length,
    totalThreats: countThreats(rows),
    totalIntents: new Set(rows.map((row) => row.intentID)).size,
    score: scoreOf(rows),
  };
};
const resourceRow = (resource, index) => ({
  ...resource,
  url: resource.resourceID,
  intentCount: intents.filter((intent) => intent.appIndex === index).length,
  credentialCount: 1,
});
const credentialRow = (credential, index) => {
  const rows = interactions.filter((row) => row.isAppCall && row.appIndex === index);
  const ids = new Set(rows.map((row) => row.intentID));
  return {
    ...presented((row) => row.appIndex === index)[0],
    identityID: null,
    identityName: null,
    userCount: new Set(intents.filter((i) => ids.has(i.intentID)).map((i) => i.user.userID)).size,
    agentCount: new Set(rows.map((row) => row.from)).size,
    toolCount: 1,
    status: credential.status,
  };
};
const actors = (rows, idOf, nameOf) =>
  [...groupBy(rows, idOf)].map(([id, group]) => ({
    did: id,
    name: nameOf(group[0]),
    requestCount: group.length,
    intentCount: new Set(group.map((row) => row.intentID)).size,
    lastUsedAt: iso(Math.max(...group.map((row) => row.time))),
  }));

/** Agents that `agentDID` worked with in these interactions. */
const peersOf = (agentDID, rows) => {
  const direct = rows.filter(
    (row) => isAgent(row.from) && isAgent(row.to) && [row.from, row.to].includes(agentDID),
  );
  const groups = groupBy(direct, (row) => (row.from === agentDID ? row.to : row.from));
  return [...groups].map(([id, group]) => {
    const agent = agents.find((other) => other.agentID === id);
    return {
      agentDID: id,
      agentName: agent.agentName,
      handle: agent.agentName,
      revoked: agent.revoked,
      ...hop(group),
      direct: {
        sent: group.filter((row) => row.from === agentDID).length,
        received: group.filter((row) => row.to === agentDID).length,
      },
      intentsCount: new Set(group.map((row) => row.intentID)).size,
    };
  });
};

const tookPart = (intentID, dids) =>
  dids.every((id) => !id || rowsOf(intentID).some((row) => [row.from, row.to].includes(id)));
/** The apps called in the intents all `dids` took part in, and by whom. */
const appsOf = (rows, dids) => {
  const calls = rows.filter((row) => row.isAppCall && tookPart(row.intentID, dids));
  return [...groupBy(calls, (row) => row.to)].map(([appDID, group]) => ({
    appDID,
    appName: group[0].toName,
    calledBy: [...groupBy(group, (row) => row.from)].map(([agentDID, own]) => ({
      agentDID,
      count: own.length,
    })),
  }));
};

const missing = (what) => ({ status: 404, message: `${what} not found` });
const ok = (data, message = "") => ({ status: 200, data, message });

/** The admin who is signed in. Not one of the users, and never started an intent. */
const admin = {
  userID: did("adm", 0),
  email: "admin@example.com",
  userName: "Alex Admin",
  createdAt: users[0].createdAt,
  isActive: true,
};

/** What `/user-info` and `/admins/:id` answer with. */
function accountInfo(user, query) {
  const own = new Set(
    intents.filter((i) => user.userID && i.user.userID === user.userID).map((i) => i.intentID),
  );
  const mine = (row) => own.has(row.intentID);
  const rows = interactions.filter(mine);
  const deployed = agents.filter((agent) => user.userID && agent.deployer === user.userID);
  return ok({
    user: {
      userID: user.userID,
      dids: user.userID ? [user.userID] : [],
      email: user.email,
      userName: user.email,
      displayName: user.userName,
      createdAt: user.createdAt,
      lastActive: rows[0] ? iso(rows[0].time) : null,
      isActive: rows.length > 0,
      status: user.isActive,
      accessAgentCount: 2,
      totalInteractions: rows.length,
      totalThreats: countThreats(rows),
      totalIntents: own.size,
      totalAgentsDeployed: deployed.length,
    },
    intents: paged(intentsWith(mine), query, "list", "intents"),
    threats: paged(rows.filter((row) => row.code).map(toInteraction), query, "list", "threats"),
    agents: paged(
      deployed.map((agent) => {
        const row = agentRow(agent);
        return {
          agentDID: agent.agentID,
          agentName: agent.agentName,
          status: "active",
          created: Date.parse(agent.createdAt) / 1000,
          totalInteractions: row.totalInteractions,
          totalThreats: row.totalThreats,
        };
      }),
      query,
      "list",
      "agents",
    ),
    apps: paged(
      appCredentials(mine).map(({ index, rows: calls, intents: ids }) => ({
        appDID: tools[index].toolDID,
        appName: tools[index].toolName,
        totalInteractions: calls.length,
        totalThreats: countThreats(calls),
        intentsCount: ids.length,
        lastUsed: iso(calls[0].time),
      })),
      query,
      "list",
      "apps",
    ),
    applicationsInteracted: applicationAccess(mine),
    credentials: paged(
      presented(mine),
      query,
      "list",
      "credentials",
      Number(query.get("credentialsPageSize")) || 10,
    ),
  });
}

const get = {
  "/session": (_, isAdmin) =>
    ok({
      email: isAdmin ? admin.email : users[0].email,
      name: isAdmin ? admin.userName : users[0].userName,
      did: isAdmin ? admin.userID : users[0].userID,
      org_id: "MOCK",
      is_admin: isAdmin,
      has_api_key: true,
      expiresAt: iso(NOW + 100 * HOUR),
    }),
  "/users-list": (query) =>
    ok(
      paged(
        users.map(({ isActive: _, ...user }) => {
          const own = intents.filter((intent) => user.userID && intent.user.userID === user.userID);
          return {
            ...user,
            totalIntents: own.length,
            totalThreats: own.reduce((sum, i) => sum + countThreats(rowsOf(i.intentID)), 0),
            accessAgentCount: 2,
          };
        }),
        query,
        "usersList",
      ),
    ),
  "/user-info": (query) => {
    const user = users.find(
      (u) => u.email === query.get("email") || (u.userID && u.userID === query.get("userID")),
    );
    if (!user) return missing("user");
    return accountInfo(user, query);
  },
  "/agents-list": (query) => ok(paged(agents.map(agentRow), query, "agentsList")),
  "/agent-info": (query) => {
    const agent = agents.find((a) => a.agentID === query.get("agentDID"));
    if (!agent) return { status: 403, message: "not authorized" };
    const { agentID, ...row } = agentRow(agent);
    const own = (r) => r.from === agentID;
    const access = applicationAccess(own);
    const warned = interactions.filter((r) => own(r) && r.warnings.length).length;
    return ok({
      agentDID: agentID,
      ...row,
      deployerDID: agent.deployer,
      deployerName: users.find((user) => user.userID === agent.deployer).userName,
      orgID: "MOCK",
      revoked: agent.revoked,
      warnings: {
        total: warned,
        list: warned ? [{ ...toWarning(5101), count: warned }] : [],
      },
      appsInteracted: access.length,
      appsList: access.map((app) => app.applicationName),
      applicationsInteracted: access,
      credentials: paged(
        presented(own),
        query,
        "list",
        "credentials",
        Number(query.get("credentialsPageSize")) || 10,
      ),
    });
  },
  "/agent-interactions": (query) =>
    ok(
      paged(
        interactions
          .filter((r) => [r.from, r.to].includes(query.get("agentDID")))
          .map(toInteraction),
        query,
        "interactionsList",
      ),
    ),
  "/agent-intents": (query) =>
    ok(
      paged(
        intentsWith((row) => [row.from, row.to].includes(query.get("agentDID"))),
        query,
        "intentsList",
      ),
    ),
  "/agent-lhi-scores": (query) =>
    ok({
      agentDID: query.get("agentDID"),
      scores: applicationAccess((row) => row.from === query.get("agentDID")).map((app, n) => ({
        callee_name: app.applicationName,
        callee_type: "mcp",
        mcp_did: tools.find((tool) => tool.toolName === app.applicationName).toolDID,
        intent_score: 0.92 - n * 0.04,
        policy_score: 0.88,
        hallucination_score: 0.05,
        trust: 0.9 - n * 0.03,
        created_at: iso(NOW),
      })),
    }),
  "/agent-policy": (query) => {
    const agent = agents.find((a) => a.agentID === query.get("agentDID"));
    return agent
      ? ok({ agentDID: agent.agentID, policy: agent.policy })
      : { status: 403, message: "not authorized" };
  },
  "/agent-policy-history": (query) => {
    const agent = agents.find((a) => a.agentID === query.get("agentDID"));
    if (!agent) return { status: 403, message: "not authorized" };
    const time = Math.floor(Date.parse(agent.createdAt) / 1000);
    return ok({
      agentDID: agent.agentID,
      nftID: "nft",
      history: agent.policy
        ? [
            { updateID: `${agent.agentID}-v2`, time: time + 864_000 },
            { updateID: `${agent.agentID}-v1`, time },
          ]
        : null,
    });
  },
  "/agent-policy-update": (query) => {
    const agent = agents.find((a) => a.agentID === query.get("agentDID"));
    if (!agent) return { status: 403, message: "not authorized" };
    const isFirst = String(query.get("updateID")).endsWith("v1");
    return ok({
      updateID: query.get("updateID"),
      time: Math.floor(Date.parse(agent.createdAt) / 1000),
      policy: isFirst ? agent.policy.replace("- Do not share personal data\n", "") : agent.policy,
    });
  },
  "/tools-list": (query) => ok(paged(tools.map(toolRow), query, "toolsList")),
  "/tool-info": (query) => {
    const tool = tools.find(
      (t) => t.toolDID === query.get("toolDID") || t.toolName === query.get("name"),
    );
    if (!tool) return missing("tool");
    const own = (row) => [row.from, row.to].includes(tool.toolDID);
    const rows = interactions.filter(own);
    return ok({
      ...toolRow(tool),
      totalAgents: new Set(rows.filter((r) => r.isAppCall).map((r) => r.from)).size,
      lastInteractedAt: rows[0] ? iso(rows[0].time) : null,
      interactions: paged(rows.map(toInteraction), query, "list", "interactions"),
      intents: paged(intentsWith(own), query, "list", "intents"),
    });
  },
  "/tool-agent-scores": (query) => {
    const tool = tools.find((t) => t.toolDID === query.get("toolDID"));
    if (!tool) return missing("tool");
    const callers = groupBy(
      interactions.filter((row) => row.to === tool.toolDID),
      (row) => row.from,
    );
    return ok({
      toolDID: tool.toolDID,
      toolName: tool.toolName,
      agents: [...callers].map(([agentDID, rows]) => ({
        agentDID,
        agentName: rows[0].fromName,
        intentScore: 0.9,
        policyScore: 0.86,
        hallucinationScore: 0.04,
        trust: 0.88,
      })),
    });
  },
  "/intent-list": (query, isAdmin) => {
    const filter = query.get("filter") ?? "all";
    const all = intents.filter((intent) => isAdmin || isMembers(intent)).map(toIntent);
    const threats = all.filter((intent) => intent.threatDetected);
    const safe = all.filter((intent) => !intent.threatDetected);
    return ok({
      ...paged({ all, threats, safe }[filter], query, "intentsList"),
      filter,
      counts: {
        all: all.length,
        threats: threats.length,
        safe: safe.length,
        incidents: countThreats(interactions),
      },
    });
  },
  "/intent-info": (query) => {
    const intent = intents.find((i) => i.intentID === query.get("intentID"));
    if (!intent) return missing("intent");
    const rows = rowsOf(intent.intentID).toSorted((a, b) => a.time - b.time);
    const resource = resources[intent.appIndex];
    const credential = credentials[intent.appIndex];
    return ok({
      ...toIntent(intent),
      continuity: {},
      resources: [
        { ...resource, url: resource.resourceID, urls: [`${resource.resourceID}/v1/records`] },
      ],
      interactions: rows.map((row) => ({
        ...toInteraction(row),
        rawData: { status_code: row.code || 1000, run_id: "run-1", hash: "abc", from: row.from },
        authEvidence: row.isAppCall
          ? [
              {
                requestID: `sig-${row.interactionID}`,
                source: "server_out",
                runID: "run-1",
                destination: `${resource.resourceID}/v1/records`,
                authMethod: credential.authMethod,
                credentialID: credential.credentialID,
                identityID: null,
                identityName: null,
                authStatus: row.code ? "rejected" : "accepted",
                keyVersion: "1",
                observedAt: iso(row.time),
                intentID: intent.intentID,
                checks: [],
                resInfo: { name: "", keyHash: "" },
              },
            ]
          : [],
      })),
    });
  },
  "/threats-list": (query, isAdmin) =>
    ok(
      paged(
        interactions
          .filter((row) => row.code)
          .filter((row) => isAdmin || isMembers(intents.find((i) => i.intentID === row.intentID)))
          .map((row) => ({
            ...toInteraction(row),
            threatCode: row.code,
            threatTitle: titleOf(row.code),
            reviewStatus: intents.find((i) => i.intentID === row.intentID).reviewStatus,
          })),
        query,
        "threatsList",
      ),
    ),
  "/top-threats": () =>
    ok(
      [
        ...groupBy(
          interactions.filter((row) => row.code),
          (row) => row.code,
        ),
      ].map(([code, rows]) => ({
        threat_code: String(code),
        title: titleOf(code),
        severity: severityOf(code),
        count: rows.length,
      })),
    ),
  "/search": (query) => {
    const text = query.get("q").toLowerCase();
    return ok({
      agents: agents
        .filter((agent) => agent.agentName.toLowerCase().includes(text))
        .map((agent) => ({ did: agent.agentID, name: agent.agentName, orgID: "MOCK" })),
      apps: tools
        .filter((tool) => tool.toolName.toLowerCase().includes(text))
        .map((tool) => ({ did: tool.toolDID, name: tool.toolName })),
      intents: intents.filter((i) => i.intentID.toLowerCase() === text).map(toIntent),
    });
  },
  "/observability-graph": (query) => {
    const rows = interactions.filter((row) => isIn(query, row.time));
    const active = new Set(rows.flatMap((row) => [row.from, row.to]).filter(isAgent));
    const called = new Set(rows.filter((row) => row.isAppCall).map((row) => row.to));
    return ok({
      agents: agents
        .filter((agent) => active.has(agent.agentID))
        .map((agent) => ({
          agentDID: agent.agentID,
          agentName: agent.agentName,
          handle: agent.agentName,
          usersCount: 1,
          revoked: agent.revoked,
        })),
      apps: tools
        .filter((tool) => called.has(tool.toolDID))
        .map((tool) => ({
          appDID: tool.toolDID,
          appName: tool.toolName,
          operation: tool.toolName,
        })),
      agentAppEdges: edges(rows.filter((row) => row.isAppCall)),
    });
  },
  "/observability-users": (query) => {
    const rows = interactions.filter((r) => isIn(query, r.time) && r.type === "trigger");
    const list = [...groupBy(rows, (row) => row.from)].map(([userDID, group]) => {
      const user = users.find((u) => u.userID === userDID);
      return {
        userDID,
        userName: user.userName,
        email: user.email,
        subtitle: user.email,
        kind: "human",
        signed: true,
        lastActiveAt: iso(Math.max(...group.map((row) => row.time))),
        agentEdges: edges(group),
      };
    });
    return ok(paged(list, query, "usersList", "", sizeOf(query, 30)));
  },
  "/observability-summary": () => ok({}),
  "/observability-paths": (query) => {
    const rows = interactions.filter((row) => isIn(query, row.time));
    const triggers = rows.filter((row) => row.type === "trigger");
    const keyed = groupBy(triggers, (row) => `${row.from}|${row.to}|${row.appIndex}`);
    const list = [...keyed].map(([, group]) => {
      const [row] = group;
      return {
        user: { did: row.from, name: row.fromName },
        agent: { did: row.to, name: row.toName },
        peer: null,
        app: { did: tools[row.appIndex].toolDID, name: tools[row.appIndex].toolName },
        intent: null,
        gate1: { result: "pass", count: group.length },
        gate2: null,
        interactionsCount: group.length * 2,
        outcome: "allowed",
        policy: null,
      };
    });
    return ok(paged(list, query, "pathsList", "", sizeOf(query, 50)));
  },
  "/observability-agent-flow": (query) => {
    const user = users.find(
      (u) => u.email === query.get("email") || u.userID === query.get("userDID"),
    );
    if (!user) return missing("user");
    const rows = interactions.filter(
      (row) =>
        isIn(query, row.time) &&
        intents.find((intent) => intent.intentID === row.intentID).user === user,
    );
    return ok({
      userDID: user.userID,
      agentDID: query.get("agentDID"),
      peerDID: query.get("peerDID"),
      peers: peersOf(query.get("agentDID"), rows),
      apps: appsOf(
        rows,
        ["agentDID", "peerDID"].map((name) => query.get(name)),
      ),
    });
  },
  "/observability-app-flow": (query) => {
    const calls = interactions.filter(
      (row) => isIn(query, row.time) && row.to === query.get("appDID"),
    );
    const ids = new Set(calls.map((row) => row.intentID));
    return ok({
      appDID: query.get("appDID"),
      agentDID: query.get("agentDID"),
      peerDID: query.get("peerDID"),
      peers: peersOf(
        query.get("agentDID"),
        interactions.filter((row) => ids.has(row.intentID)),
      ),
      users: query.get("peerDID")
        ? users
            .filter((user) =>
              intents.some(
                (intent) =>
                  intent.user === user &&
                  ids.has(intent.intentID) &&
                  tookPart(intent.intentID, [query.get("agentDID"), query.get("peerDID")]),
              ),
            )
            .map(({ userID, email }) => ({ userDID: userID, email }))
        : [],
      usersTotal: 0,
    });
  },
  "/observability-intents": (query) => {
    const user = users.find(
      (u) => u.email === query.get("email") || u.userID === query.get("userDID"),
    );
    if (!user) return missing("user");
    const list = intents
      .filter((intent) => intent.user === user && isIn(query, intent.startedAt))
      .filter((intent) => rowsOf(intent.intentID).some((r) => r.to === query.get("agentDID")))
      .filter((intent) => tookPart(intent.intentID, [query.get("peerDID")]))
      .filter(
        (intent) => !query.get("appDID") || tools[intent.appIndex].toolDID === query.get("appDID"),
      )
      .map((intent) => {
        const full = toIntent(intent);
        const rows = rowsOf(intent.intentID);
        return {
          intentID: intent.intentID,
          intentTitle: intent.prompt,
          warnings: full.warnings,
          outcome: hop(rows).outcome,
          policy: hop(rows).policies[0] ?? null,
          flags: hop(rows).flagged,
          interactionsCount: rows.length,
          appDIDs: full.appDIDs,
          agents: [...new Set(rows.map((row) => row.to).filter(isAgent))].map((id) => ({
            did: id,
            name: agents.find((agent) => agent.agentID === id).agentName,
          })),
          appCalls: rows
            .filter((row) => row.isAppCall)
            .map((row) => ({ agentDID: row.from, appDID: row.to, count: 1 })),
          startedAt: full.startedAt,
          lastAt: full.lastInteractionAt,
          reviewStatus: full.reviewStatus,
        };
      });
    return ok(paged(list, query, "intentsList", "", sizeOf(query, 50)));
  },
  "/resources-list": (query) =>
    ok({
      ...paged(resources.map(resourceRow), query, "resourcesList", "", sizeOf(query, 10)),
      trustStatus: "",
    }),
  "/resource-info": (query) => {
    const index = resources.findIndex((r) => r.resourceID === query.get("resourceID"));
    if (index < 0) return missing("resource");
    const credential = credentials[index];
    return ok({
      ...resourceRow(resources[index], index),
      intents: paged(
        intents
          .filter((intent) => intent.appIndex === index)
          .map((intent) => ({
            ...toIntent(intent),
            credentialIDs: [credential.credentialID],
            urls: [`${resources[index].resourceID}/v1/records`],
          })),
        query,
        "list",
        "intents",
        Number(query.get("intentsPageSize")) || 10,
      ),
      credentials: paged(
        [
          {
            credentialID: credential.credentialID,
            authMethod: credential.authMethod,
            intentCount: intents.filter((intent) => intent.appIndex === index).length,
            status: credential.status.value,
          },
        ],
        query,
        "list",
        "credentials",
        Number(query.get("credentialsPageSize")) || 10,
      ),
    });
  },
  "/credentials-list": (query) =>
    ok(paged(credentials.map(credentialRow), query, "credentialsList", "", sizeOf(query, 10))),
  "/credential-info": (query) => {
    const index = credentials.findIndex((c) => c.credentialID === query.get("credentialID"));
    if (index < 0) return missing("credential");
    const rows = interactions.filter((row) => row.isAppCall && row.appIndex === index);
    const starterOf = (row) => intents.find((i) => i.intentID === row.intentID).user;
    return ok({
      ...credentialRow(credentials[index], index),
      intents: paged(
        intents.filter((i) => i.appIndex === index).map(toIntent),
        query,
        "list",
        "intents",
      ),
      users: actors(
        rows,
        (row) => starterOf(row).userID,
        (row) => starterOf(row).userName,
      ),
      agents: actors(
        rows,
        (row) => row.from,
        (row) => row.fromName,
      ),
      tools: [],
      unknown: [],
      resources: [],
      destinations: [],
    });
  },
  "/agents-creation-requests-list": (query) => ok(paged(requests, query, "requestsList")),
};

const post = {
  "/logout": () => ok(undefined, "logged out"),
  "/update-intent-status": (body) => {
    const intent = intents.find((i) => i.intentID === body.intentID);
    if (!intent) return missing("intent");
    intent.reviewStatus = body.status;
    return ok({ intentID: body.intentID, reviewStatus: body.status });
  },
  "/update-credential-status": (body) => {
    const credential = credentials.find((c) => c.credentialID === body.credentialID);
    if (!credential) return missing("credential");
    credential.status = {
      value: body.status,
      reason: "",
      updatedBy: "Alex Admin",
      updatedAt: iso(Date.now()),
    };
    return ok(credential);
  },
  "/update-resource-trust-status": (body) => {
    const resource = resources.find((r) => r.resourceID === body.resourceID);
    if (!resource) return missing("resource");
    resource.trustStatus = body.trustStatus;
    return ok(resource);
  },
  "/revoke-agent": (body) => setRevoked(body.agent_did, true),
  "/unrevoke-agent": (body) => setRevoked(body.agent_did, false),
  "/update-user-status": (body) => {
    const user = users.find((u) => u.email === body.email);
    if (!user) return missing("user");
    user.isActive = body.is_active;
    return ok(body);
  },
  "/upload-agent-policy": (form) => {
    const agent = agents.find((a) => a.agentID === form.agentDID);
    if (!agent) return { status: 403, message: "not authorized" };
    agent.policy = form.file;
    return ok({ message: "agent policy updated", agentDID: agent.agentID });
  },
  "/agent-creation-request-result-submit": decide,
  "/agent-access-request-submit": decide,
  "/agents-creation-requests-edit": (body) => {
    const request = requests.find((r) => r.requestID === body.requestID);
    if (!request) return missing("request");
    Object.assign(request, {
      agentName: body.agentName,
      policy: body.policy,
      requestInfo: body.requestInfo,
    });
    return ok({ requestID: body.requestID });
  },
};

function setRevoked(agentDID, isRevoked) {
  const agent = agents.find((a) => a.agentID === agentDID);
  if (!agent) return { status: 403, message: "not authorized" };
  agent.revoked = isRevoked;
  return ok(undefined, "done");
}

function decide(body) {
  const request = requests.find((r) => r.requestID === body.requestID);
  if (!request) return missing("request");
  request.status = body.status;
  return ok(body);
}

/** The fields of a multipart form, with files as text. */
async function formFields(request, text) {
  const headers = { "Content-Type": request.headers["content-type"] };
  const form = await new Response(text, { headers }).formData();
  const fields = [...form].map(async ([key, value]) => [
    key,
    typeof value === "string" ? value : await value.text(),
  ]);
  return Object.fromEntries(await Promise.all(fields));
}

const session = (name) => `agentdna_session=${name}; Path=/; Max-Age=604800; HttpOnly`;
const checkOtp = ({ otp }) =>
  otp === "000000" ? { status: 400, message: "invalid or expired OTP" } : ok({});
/** An email that starts with "new" has no account yet. */
const isNew = ({ email }) => email.startsWith("new");

/** The endpoints that need no session. The ones with `signsIn` answer with one. */
const publicPosts = {
  "/login": {
    signsIn: "member",
    answer: ({ password }) =>
      password === "wrong" ? { status: 400, message: "invalid credentials" } : ok({}),
  },
  "/admin-login": {
    signsIn: "admin",
    answer: ({ password }) => (password === "wrong" ? { status: 400, message: "invalid" } : ok({})),
  },
  "/login/send-otp": {
    answer: (body) =>
      isNew(body)
        ? { status: 404, message: "this email is not registered", data: { registered: false } }
        : ok(),
  },
  "/login/verify-otp": { signsIn: "member", answer: checkOtp },
  "/register-user": {
    answer: (body) =>
      isNew(body)
        ? ok({ email: body.email, orgID: body.orgID })
        : {
            status: 500,
            message: `failed to register user: pq: duplicate key value violates unique constraint "new_org_users_pkey"`,
          },
  },
  "/forgot-password": {
    answer: (body) =>
      isNew(body) ? { status: 404, message: "no account found with that email" } : ok(),
  },
  "/reset-password": { answer: checkOtp },
};
const memberPosts = ["/logout", "/update-intent-status", "/agents-creation-requests-edit"];

createServer(async (request, response) => {
  const url = new URL(request.url, "http://mock");
  const token = /agentdna_session=([^;]+)/.exec(request.headers.cookie ?? "")?.[1];
  const isAdmin = token !== "member";
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString();
  const headers = { "Content-Type": "application/json; charset=utf-8" };

  let result;
  const publicPost = request.method === "POST" && publicPosts[url.pathname];
  if (publicPost) {
    result = publicPost.answer(JSON.parse(text));
    if (publicPost.signsIn && result.status === 200)
      headers["Set-Cookie"] = session(publicPost.signsIn);
  } else if (!token) result = { status: 401, message: "not logged in" };
  else if (request.method === "GET" && url.pathname.startsWith("/admins/"))
    result =
      decodeURIComponent(url.pathname.slice("/admins/".length)) === admin.userID
        ? accountInfo(admin, url.searchParams)
        : missing("admin");
  else if (request.method === "GET") {
    result = get[url.pathname]?.(url.searchParams, isAdmin) ?? missing("endpoint");
    const from = url.searchParams.get("from");
    // The dashboard takes this as the sign that the dates were used.
    if (from && result.data && url.pathname.startsWith("/observability-"))
      Object.assign(result.data, { from, to: url.searchParams.get("to") });
  } else if (!isAdmin && !memberPosts.includes(url.pathname))
    result = { status: 403, message: "admin access required" };
  else {
    const isJson = request.headers["content-type"]?.includes("json");
    const body = isJson ? JSON.parse(text) : text ? await formFields(request, text) : {};
    result = post[url.pathname]?.(body) ?? missing("endpoint");
  }

  const { status, data, message = "" } = result;
  response.writeHead(status, headers);
  response.end(JSON.stringify({ status: status < 400, data, message }));
}).listen(PORT, () => console.warn(`Mock API on http://localhost:${PORT}`));
