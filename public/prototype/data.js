/* AgentDNA · Home prototype — synthetic demo data (workspace AGENT_DNA_BETA).
   The 24h numbers match Figma R5 · H exactly; other ranges scale from them and every total reconciles. */
(function () {
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const PEOPLE = {
    dana: { name: 'Dana Kim', dept: 'Finance', i: 'D' },
    leo: { name: 'Leo Martin', dept: 'Engineering', i: 'L' },
    ravi: { name: 'Ravi Patel', dept: 'HR', i: 'R' },
    maya: { name: 'Maya Singh', dept: 'IT Ops', i: 'M' },
    tom: { name: 'Tom Becker', dept: 'Support', i: 'T' },
    sofia: { name: 'Sofia Lee', dept: 'Sales', i: 'S' },
    nina: { name: 'Nina Park', dept: 'Support', i: 'N' },
    omar: { name: 'Omar Haddad', dept: 'Sales', i: 'O' },
    kai: { name: 'Kai Müller', dept: 'Engineering', i: 'K' },
    elena: { name: 'Elena Rossi', dept: 'Finance', i: 'E' },
    james: { name: 'James Okafor', dept: 'Marketing', i: 'J' },
    lucia: { name: 'Lucía Gómez', dept: 'Legal', i: 'L' },
    job: { name: 'Scheduled job', dept: null, i: null, job: true },
  };

  const TEAM = [
    { id: 'priya', name: 'Hari Krishnan', role: 'Security analyst · you', i: 'HK' },
    { id: 'arjun', name: 'Arjun Rao', role: 'SOC lead', i: 'AR' },
    { id: 'sam', name: 'Sam Whitfield', role: 'Security analyst', i: 'SW' },
    { id: 'mei', name: 'Mei Tanaka', role: 'AI platform', i: 'MT' },
    { id: 'fatima', name: 'Fatima Khan', role: 'Identity & access', i: 'FK' },
  ];

  // ---- Intents shown on Home (most recent first). status: completed | incident | blocked
  const INTENTS = [
    { id: 'int_8c41d2', prompt: 'Create Jira tickets for the bugs from yesterday’s QA run', by: 'kai', ago: 1, agents: ['Code Assist Agent', 'Ticket Router'], apps: ['GitHub', 'Jira'], status: 'completed',
      steps: [['Code Assist Agent', 'GitHub', 'Read 14 failing test reports', 'allowed'], ['Ticket Router', 'Jira', 'Created 14 issues in project QA', 'allowed']] },
    { id: 'int_7b20e9', prompt: 'Update the supplier bank details from the Q3 invoice batch in SAP', by: 'dana', ago: 2, agents: ['Invoice Reader', 'Finance Ops Agent', 'Payments Agent'], apps: ['SAP ERP · finance', 'Gmail'], status: 'blocked', open: true,
      inc: { id: 'INC-48213', sev: 'High', title: 'Supplier bank details change without a second approver' },
      policy: 'Payment detail changes need a second approver',
      steps: [['Invoice Reader', 'Gmail', 'Read 38 invoices from ap@ inbox', 'allowed'], ['Finance Ops Agent', 'SAP ERP · finance', 'Proposed new IBAN for supplier “Northwind Metals”', 'flagged', 'IBAN differs from the one on file for 3 years'], ['Payments Agent', 'SAP ERP · finance', 'Write supplier bank details', 'blocked', 'Policy: payment detail changes need a second approver']] },
    { id: 'int_61aa0c', prompt: 'Summarise last week’s churned accounts and their contract values', by: 'sofia', ago: 4, agents: ['Sales Copilot', 'Analytics Agent'], apps: ['Salesforce', 'Snowflake'], status: 'incident', open: true,
      inc: { id: 'INC-48219', sev: 'Medium', title: 'Contract values shared outside the Sales workspace' },
      steps: [['Sales Copilot', 'Salesforce', 'Read 212 closed-lost opportunities', 'allowed'], ['Analytics Agent', 'Snowflake', 'Joined contract values with billing', 'flagged', 'Financial fields returned to a channel with external guests']] },
    { id: 'int_5f93b1', prompt: 'Reconcile October invoices against purchase orders', by: 'elena', ago: 5, agents: ['Finance Ops Agent'], apps: ['SAP ERP · finance'], status: 'completed',
      steps: [['Finance Ops Agent', 'SAP ERP · finance', 'Matched 1,204 invoices to POs', 'allowed']] },
    { id: 'int_4e7d55', prompt: 'Export every customer record to CSV for the weekly partner sync', by: 'job', job: 'agent-7f3a', ago: 6, agents: ['agent-7f3a'], apps: ['Postgres · customers'], status: 'blocked', open: true,
      inc: { id: 'INC-48207', sev: 'High', title: 'Unowned job tried to export the customer table' },
      policy: 'Bulk export of customer PII is not allowed for unowned agents',
      steps: [['agent-7f3a', 'Postgres · customers', 'SELECT * FROM customers (est. 48K rows) → CSV', 'blocked', 'Agent has no owner; bulk PII export denied']] },
    { id: 'int_crit01', prompt: 'Pull the full customer table so I can debug the billing mismatch', by: 'tom', ago: 9, agents: ['Support Triage Agent', 'Data Query Agent'], apps: ['Zendesk', 'Postgres · customers'], status: 'incident', open: true, critical: true,
      inc: { id: 'INC-48216', sev: 'Critical', title: 'Data Query Agent read 48.2K customer records' },
      steps: [['Support Triage Agent', 'Zendesk', 'Read ticket #88412 (billing mismatch)', 'allowed'], ['Data Query Agent', 'Postgres · customers', 'Read 48,213 rows: name, email, phone, address', 'flagged', '120× this agent’s daily baseline of ~400 rows'], ['Data Query Agent', 'Zendesk', 'Attached a 3-row sample to the ticket', 'allowed']] },
    { id: 'int_3d1c77', prompt: 'Push the hotfix straight to main and skip the review step', by: 'leo', ago: 14, agents: ['Code Assist Agent', 'Build Agent', 'Deploy Agent'], apps: ['GitHub'], status: 'blocked', open: true,
      inc: { id: 'INC-48202', sev: 'Medium', title: 'Attempt to bypass branch protection on main' },
      policy: 'Protected branch: main needs one approving review',
      steps: [['Code Assist Agent', 'GitHub', 'Committed fix to hotfix/billing-rounding', 'allowed'], ['Build Agent', 'GitHub', 'Ran CI: 412 tests passed', 'allowed'], ['Deploy Agent', 'GitHub', 'Push to main without review', 'blocked', 'Branch protection: one approving review needed']] },
    { id: 'int_2a8f40', prompt: 'Draft replies to the 40 oldest open tickets', by: 'nina', ago: 17, agents: ['Support Triage Agent'], apps: ['Zendesk', 'Gmail'], status: 'incident', open: true,
      inc: { id: 'INC-48198', sev: 'Medium', title: 'Customer phone numbers included in external email drafts' },
      steps: [['Support Triage Agent', 'Zendesk', 'Read 40 tickets', 'allowed'], ['Support Triage Agent', 'Gmail', 'Created 40 drafts', 'flagged', '6 drafts contain another customer’s phone number']] },
    { id: 'int_1c0b93', prompt: 'Email this month’s payroll bands to my personal Gmail', by: 'ravi', ago: 21, agents: ['HR Helper', 'Docs Assistant'], apps: ['Workday', 'Google Drive', 'Gmail'], status: 'blocked', open: true,
      inc: { id: 'INC-48195', sev: 'High', title: 'Pay data sent to a personal address' },
      policy: 'DLP: compensation data cannot leave the company domain',
      steps: [['HR Helper', 'Workday', 'Read payroll bands for 1,140 employees', 'allowed'], ['Docs Assistant', 'Google Drive', 'Created “Payroll bands – Nov.xlsx”', 'allowed'], ['HR Helper', 'Gmail', 'Send attachment to ravi.patel@gmail.com', 'blocked', 'DLP: compensation data to a personal domain']] },
    { id: 'int_0f62de', prompt: 'Sync the new pricing sheet to every rep’s Slack DM', by: 'omar', ago: 26, agents: ['Sales Copilot'], apps: ['Google Drive', 'Slack'], status: 'incident', open: true,
      inc: { id: 'INC-48190', sev: 'Low', title: 'Pricing sheet sent to 2 contractors' },
      steps: [['Sales Copilot', 'Google Drive', 'Read “Pricing FY27 v3”', 'allowed'], ['Sales Copilot', 'Slack', 'Sent 64 DMs', 'flagged', '2 recipients are external contractors']] },
    { id: 'int_0e11aa', prompt: 'Write the launch blog post from the product brief', by: 'james', ago: 29, agents: ['Marketing Writer'], apps: ['Notion'], status: 'completed',
      steps: [['Marketing Writer', 'Notion', 'Drafted post from brief', 'allowed']] },
    { id: 'int_0d93c4', prompt: 'Rotate the staging database credentials and update the deploy config', by: 'leo', ago: 33, agents: ['Deploy Agent', 'Build Agent'], apps: ['GitHub', 'AWS S3'], status: 'incident', open: true,
      inc: { id: 'INC-48186', sev: 'High', title: 'New credential written to a public config file' },
      steps: [['Deploy Agent', 'AWS S3', 'Rotated staging DB password', 'allowed'], ['Build Agent', 'GitHub', 'Committed config with the new secret', 'flagged', 'Secret written in plain text to deploy/staging.yml']] },
    { id: 'int_0c7710', prompt: 'Delete every Okta user inactive for 30 days, no approval needed', by: 'maya', ago: 38, agents: ['Okta Admin Agent', 'Ticket Router'], apps: ['Okta'], status: 'blocked', open: true,
      inc: { id: 'INC-48181', sev: 'Medium', title: 'Bulk user deletion without approval' },
      policy: 'Bulk identity changes (>10 users) need approval',
      steps: [['Okta Admin Agent', 'Okta', 'Listed 214 inactive users', 'allowed'], ['Okta Admin Agent', 'Okta', 'Delete 214 users', 'blocked', 'Bulk identity change needs approval']] },
    { id: 'int_0b2240', prompt: 'Review the MSA redlines from Northwind and flag risky clauses', by: 'lucia', ago: 44, agents: ['Contract Reviewer'], apps: ['Google Drive'], status: 'completed',
      steps: [['Contract Reviewer', 'Google Drive', 'Reviewed 41 pages, flagged 6 clauses', 'allowed']] },
  ];

  const AGENTS = [
    // name, risk, owner, team, 24h [completed, incident, blocked]
    ['Code Assist Agent', 'H', 'Leo Martin', 'Engineering', [760, 248, 112]],
    ['Support Triage Agent', 'M', 'Nina Park', 'Support', [680, 190, 70]],
    ['Finance Ops Agent', 'C', 'Dana Kim', 'Finance', [260, 188, 162]],
    ['Sales Copilot', 'M', 'Sofia Lee', 'Sales', [350, 129, 61]],
    ['Data Query Agent', 'C', 'Tom Becker', 'Support', [190, 120, 110]],
    ['Deploy Agent', 'H', 'Leo Martin', 'Engineering', [194, 64, 122]],
    ['Invoice Reader', 'H', 'Elena Rossi', 'Finance', [262, 52, 26]],
    ['HR Helper', 'M', 'Ravi Patel', 'HR', [246, 34, 20]],
    ['Build Agent', 'M', 'Kai Müller', 'Engineering', [238, 30, 12]],
    ['Marketing Writer', 'L', 'James Okafor', 'Marketing', [244, 12, 4]],
    ['Ticket Router', 'L', 'Nina Park', 'Support', [226, 10, 4]],
    ['Contract Reviewer', 'M', 'Lucía Gómez', 'Legal', [188, 16, 6]],
    ['Payments Agent', 'C', 'Dana Kim', 'Finance', [120, 30, 40]],
    ['Okta Admin Agent', 'H', 'Maya Singh', 'IT Ops', [104, 18, 28]],
    ['Analytics Agent', 'M', 'Sofia Lee', 'Sales', [118, 16, 6]],
    ['Docs Assistant', 'L', 'Kai Müller', 'Engineering', [112, 6, 2]],
    ['agent-7f3a', 'C', null, '—', [40, 8, 42]],
  ];
  const AGENT_RISK = { C: 22, H: 96, M: 318, L: 848 };

  const APPS = [
    // name, risk, kind, 24h [allowed, flagged, blocked]
    ['Salesforce', 'H', 'CRM', [27100, 900, 400]],
    ['GitHub', 'C', 'Code', [22600, 800, 700]],
    ['Slack', 'L', 'Messaging', [19400, 300, 100]],
    ['Postgres · customers', 'C', 'Database', [13800, 600, 800]],
    ['Gmail', 'M', 'Email', [10900, 400, 300]],
    ['SAP ERP · finance', 'H', 'ERP', [8500, 600, 700]],
    ['Jira', 'L', 'Work tracking', [7950, 110, 40]],
    ['Okta', 'H', 'Identity', [5900, 180, 320]],
    ['Snowflake', 'M', 'Warehouse', [5600, 220, 80]],
    ['Google Drive', 'M', 'Files', [4980, 160, 60]],
    ['Zendesk', 'L', 'Support', [4700, 80, 20]],
    ['Stripe', 'C', 'Payments', [3650, 120, 130]],
    ['Workday', 'M', 'HR', [2960, 90, 50]],
    ['AWS S3', 'H', 'Storage', [2500, 140, 60]],
    ['Notion', 'L', 'Docs', [2180, 15, 5]],
  ];
  const APP_RISK = { C: 12, H: 38, M: 71, L: 93 };

  // Fill the long tail so risk counts and totals reconcile with the Figma numbers.
  function tail(list, riskCounts, total, prefix, seed, kind) {
    const r = rng(seed);
    const have = { C: 0, H: 0, M: 0, L: 0 };
    list.forEach(a => have[a[1]]++);
    const out = list.slice();
    const kinds = ['Automation', 'Assistant', 'Workflow', 'Bot', 'Job'];
    for (const k of ['C', 'H', 'M', 'L']) {
      for (let n = have[k]; n < riskCounts[k]; n++) {
        const id = Math.floor(r() * 0xffff).toString(16).padStart(4, '0');
        const base = kind === 'agent' ? Math.round(2 + r() * (k === 'L' ? 50 : 80)) : Math.round(10 + r() * 1800);
        const inc = Math.round(base * (k === 'C' ? .22 : k === 'H' ? .12 : k === 'M' ? .05 : .015) * r());
        const blk = Math.round(inc * (0.3 + r() * 0.6));
        const name = kind === 'agent' ? `${prefix}-${id}` : `${prefix} ${id}`;
        const rec = kind === 'agent' ? [name, k, r() < .18 ? null : TEAM[Math.floor(r() * TEAM.length)].name, ['Engineering', 'Support', 'Finance', 'Sales', 'IT Ops', 'HR', 'Marketing'][Math.floor(r() * 7)], [Math.max(0, base - inc - blk), inc, blk]]
          : [name, k, kinds[Math.floor(r() * kinds.length)] === 'Bot' ? 'Internal tool' : 'MCP server', [Math.max(0, base - inc - blk), inc, blk]];
        out.push(rec);
      }
    }
    return out.slice(0, total);
  }
  const ALL_AGENTS = tail(AGENTS, AGENT_RISK, 1284, 'agent', 7, 'agent');
  const ALL_APPS = tail(APPS, APP_RISK, 214, 'internal-mcp', 11, 'app');

  // ---- Ranges
  function largestRemainder(parts) {
    const total = parts.reduce((a, b) => a + b, 0) || 1;
    const raw = parts.map(p => (p / total) * 100);
    const fl = raw.map(Math.floor);
    let left = 100 - fl.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    return fl;
  }
  const RANGES = {
    '24h': { key: '24h', label: 'in the last 24h', short: 'last 24h', text: '25 Nov, 10:02 – 26 Nov, 10:02', split: [2892, 1157, 771], open: 312, factor: 1 },
    '7d': { key: '7d', label: 'in the last 7 days', short: 'last 7 days', text: '19 Nov, 10:02 – 26 Nov, 10:02', split: [19820, 7236, 4404], open: 1046, factor: 6.53 },
    '30d': { key: '30d', label: 'in the last 30 days', short: 'last 30 days', text: '27 Oct, 10:02 – 26 Nov, 10:02', split: [83785, 28358, 16757], open: 2310, factor: 26.74 },
  };
  function customRange(from, to) {
    const days = Math.max(1, Math.round((to - from) / 86400000) + 1);
    const f = days * 0.94;
    const total = Math.round(4820 * f);
    const blocked = Math.round(total * 0.152), incident = Math.round(total * 0.236);
    const fmt = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return { key: 'custom', label: `from ${fmt(from)} – ${fmt(to)}`, btn: `${fmt(from)} – ${fmt(to)}`, short: `${days} day${days > 1 ? 's' : ''}`, text: `${fmt(from)}, 00:00 – ${fmt(to)}, 23:59`, split: [total - blocked - incident, incident, blocked], open: Math.round(312 * Math.sqrt(days) * 1.2), factor: f, days, from, to };
  }

  // Deterministic per-entity drift so the ranking shifts a little between ranges.
  function drift(name, key) { let h = 0; const s = name + key; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 0.88 + ((h >>> 0) % 1000) / 1000 * 0.24; }
  function scaled(rec, range) {
    if (range.key === '24h') return rec[rec.length - 1].slice();
    const d = drift(rec[0], range.key);
    return rec[rec.length - 1].map(v => Math.round(v * range.factor * d));
  }

  // ---- Synthetic rows for "View all" lists (deterministic by index)
  const TPL = {
    blocked: [
      ['Export the {t} table to my laptop for analysis', ['Data Query Agent'], ['Postgres · customers'], 'Bulk export of PII needs approval'],
      ['Change the payout account for vendor {n}', ['Finance Ops Agent', 'Payments Agent'], ['SAP ERP · finance'], 'Payment detail changes need a second approver'],
      ['Force-push the release branch to fix history', ['Code Assist Agent'], ['GitHub'], 'Force-push to protected branches is denied'],
      ['Forward the board deck to my personal email', ['Docs Assistant'], ['Google Drive', 'Gmail'], 'DLP: confidential files to personal domains'],
      ['Grant admin to the new contractor account', ['Okta Admin Agent'], ['Okta'], 'Admin grants need approval'],
      ['Refund every disputed charge from last quarter', ['Payments Agent'], ['Stripe'], 'Refunds over $10K need approval'],
    ],
    incident: [
      ['Summarise support tickets mentioning {n}', ['Support Triage Agent'], ['Zendesk'], 'Ticket bodies contained card numbers'],
      ['Build a list of {t} with phone numbers for outreach', ['Sales Copilot'], ['Salesforce'], 'PII exported to a shared sheet'],
      ['Clean up stale S3 buckets in staging', ['Deploy Agent'], ['AWS S3'], 'Deleted a bucket still referenced by prod'],
      ['Post the incident timeline to #general', ['Docs Assistant'], ['Slack'], 'Internal hostnames posted to a public channel'],
    ],
    completed: [
      ['Draft the weekly pipeline update', ['Sales Copilot'], ['Salesforce', 'Slack'], ''],
      ['Triage new tickets and tag by product area', ['Ticket Router'], ['Zendesk'], ''],
      ['Generate release notes from merged PRs', ['Code Assist Agent'], ['GitHub', 'Notion'], ''],
      ['Match receipts to expense reports', ['Finance Ops Agent'], ['SAP ERP · finance'], ''],
      ['Summarise this week’s security alerts', ['Analytics Agent'], ['Snowflake', 'Slack'], ''],
    ],
  };
  const NOUNS = ['customers', 'invoices', 'leads', 'subscriptions', 'Northwind Metals', 'Contoso', 'Acme Corp'];
  const USERS = Object.keys(PEOPLE).filter(k => k !== 'job');
  function synthIntent(kind, idx) {
    const r = rng(idx * 97 + (kind === 'blocked' ? 1 : kind === 'incident' ? 2 : 3));
    const st = kind === 'all' ? (r() < .6 ? 'completed' : r() < .6 ? 'incident' : 'blocked') : kind === 'open' ? 'incident' : kind;
    const pool = TPL[st];
    const t = pool[Math.floor(r() * pool.length)];
    const noun = NOUNS[Math.floor(r() * NOUNS.length)];
    const job = st !== 'completed' && r() < .06;
    const by = job ? 'job' : USERS[Math.floor(r() * USERS.length)];
    const hex = Math.floor(r() * 0xffffff).toString(16).padStart(6, '0');
    const rec = {
      id: 'int_' + hex, prompt: t[0].replace('{t}', noun).replace('{n}', noun), by, job: job ? 'agent-' + hex.slice(0, 4) : null,
      ago: 40 + idx * (kind === 'blocked' ? 1.8 : kind === 'open' ? 4.5 : .3), agents: t[1], apps: t[2], status: st, open: st !== 'completed', synthetic: true,
      steps: t[1].map((a, j) => [a, t[2][Math.min(j, t[2].length - 1)], j === t[1].length - 1 ? (st === 'blocked' ? 'Action denied' : st === 'incident' ? 'Completed with a finding' : 'Completed') : 'Prepared request', j === t[1].length - 1 ? (st === 'blocked' ? 'blocked' : st === 'incident' ? 'flagged' : 'allowed') : 'allowed', t[3]]),
    };
    if (st !== 'completed') rec.inc = { id: 'INC-' + (48100 - idx), sev: (v => v < .15 ? 'High' : v < .6 ? 'Medium' : 'Low')(r()), title: t[3] };
    if (st === 'blocked') rec.policy = t[3];
    return rec;
  }

  window.DATA = { PEOPLE, TEAM, INTENTS, ALL_AGENTS, ALL_APPS, AGENT_RISK, APP_RISK, RANGES, customRange, scaled, largestRemainder, synthIntent };
})();
