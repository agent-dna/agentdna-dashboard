/* AgentDNA · Intents prototype data. Rows and the QmTq…Wox intent follow Figma 1076:548 and Section 9 (1077:18075). */
(function () {
  // Intents list · Figma 1076:548 (result, apps [name, 'r'|'w'], code, code label, agents [name, LHI])
  const ROWS = [
    ['blocked', [['GitHub', 'r'], ['Slack', 'w']], '5103', 'Identity switched', [['Dev Agent', 6.2], ['Review Agent', 8.4]]],
    ['successful', [['Stripe', 'w'], ['Gmail', 'w']], null, null, [['Dispute Agent', 7.9]]],
    ['blocked', [['Workday', 'w']], '3101', 'Drift deny', [['HR Agent', 5.8]]],
    ['successful', [['Jira', 'w'], ['Confluence', 'r'], ['Slack', 'w']], null, null, [['Support Agent', 8.1], ['Triage Agent', 7.4]]],
    ['blocked', [['Gmail', 'w'], ['Workday', 'r']], '5101', 'Call to new host', [['Payroll Agent', 4.6], ['Mail Agent', 7.0]]],
    ['warning', [['Salesforce', 'r'], ['HubSpot', 'w']], '3408', 'Advisory only', [['Sales Agent', 8.7]]],
    ['blocked', [['GitHub MCP', 'r']], '5105', 'Shared key', [['Dev Agent', 6.2]]],
    ['successful', [['Snowflake', 'r'], ['Slack', 'w']], null, null, [['Analytics Agent', 9.1], ['Report Agent', 8.3], ['Ops Agent', 8.0]]],
    ['blocked', [['Dropbox', 'w'], ['OneDrive', 'w']], '1001', 'Not whitelisted', [['File Agent', 3.9]]],
    ['successful', [['Zendesk', 'r'], ['Jira', 'w']], null, null, [['Support Agent', 8.1]]],
    ['blocked', [['Stripe', 'w']], '5104', 'Weak auth', [['Finance Agent', 6.5], ['Dispute Agent', 7.9]]],
    ['warning', [['Drive', 'r'], ['Notion', 'w'], ['Slack', 'w'], ['Gmail', 'w']], '3201', 'Allowed by default', [['Research Agent', 8.8]]],
    ['successful', [['Snowflake', 'r'], ['Slack', 'w']], null, null, [['Analytics Agent', 9.1], ['Report Agent', 8.3], ['Ops Agent', 8.0]]],
    ['blocked', [['Jira', 'w']], '5107', 'Stale key', [['Support Agent', 8.1]]],
    ['successful', [['Zendesk', 'r'], ['Jira', 'w']], null, null, [['Support Agent', 8.1]]],
    ['successful', [['Drive', 'r'], ['Notion', 'w'], ['Slack', 'w'], ['Gmail', 'w']], null, null, [['Research Agent', 8.8]]],
    ['blocked', [['Jira', 'w']], '5107', 'Stale key', [['Support Agent', 8.1]]],
  ];
  const TOTALS = { '24h': { all: 595, successful: 531, warning: 23, blocked: 41 }, '7d': { all: 4120, successful: 3687, warning: 161, blocked: 272 }, '30d': { all: 17480, successful: 15652, warning: 690, blocked: 1138 } };

  // The QmTq…Wox intent (Section 9). t = seconds from 12:22:34. kind: full | check (one-line gateway check).
  // edges: which canvas edges the hop travels. cred: a credential was presented on this hop.
  const H = [
    { t: 0, kind: 'full', from: 'Shreya', to: 'Dispute Agent', desc: 'Asked to investigate card dispute DSP-1', edges: ['ua'], method: 'TRIGGER', call: 'Prompt from Shreya', body: '“Investigate card dispute DSP-1 under the bank’s dispute policy, and carry out the outcome: credit and chargeback, or decline the claim.”' },
    { t: 0.3, kind: 'full', from: 'Shreya', to: 'Provenance Layer', desc: 'Signed the prompt and recorded the intent', edges: ['up'], cred: true, method: 'SIGN', call: 'provenance.sign(intent)', body: 'Intent QmTqHpTGSW…CLvdWox signed with Shreya’s IDP session.' },
    { t: 8.7, kind: 'full', from: 'Dispute Agent', to: 'Dispute Rules MCP', desc: 'Loaded the bank’s dispute policy', edges: ['am'], method: 'tools/call', call: 'get_dispute_policy', body: 'Requested the rules for card disputes.' },
    { t: 9.98, kind: 'full', from: 'Dispute Rules MCP', to: 'Dispute Agent', desc: 'Returned 6 rules for fraud disputes', edges: ['ma'], method: 'RESULT', call: 'get_dispute_policy → 200', body: '6 rules: filing window, auto-resolve cap, strong authentication, dispute history, category, evidence.' },
    { t: 10.18, kind: 'full', from: 'Dispute Agent', to: 'Gateway', desc: 'GET /stripe/v1/charges/ch_3QkX…8vD', edges: ['ag'], cred: true, method: 'GET', call: 'GET /stripe/v1/charges/ch_3QkX…8vD', body: 'Read the disputed charge.' },
    { t: 10.38, kind: 'check', text: 'Gateway allowed GET /stripe/v1/charges', edges: ['gg'] },
    { t: 10.58, kind: 'full', from: 'Gateway', to: 'api.stripe.com', desc: 'Forwarded with the Stripe key', edges: ['gs'], cred: true, method: 'GET', call: 'GET https://api.stripe.com/v1/charges/ch_3QkX…8vD', body: 'Forwarded the read with the bank’s restricted Stripe key.' },
    { t: 10.78, kind: 'full', from: 'Stripe', to: 'Dispute Agent', desc: 'Charge of 18.00 GBP, 3DS not authenticated (ECI 07)', edges: ['gs', 'ga'], method: 'RESULT', call: '200 OK', body: 'Charge ch_3QkX…8vD · 18.00 GBP · card ending 4242 · 3DS ECI 07.' },
    { t: 10.98, kind: 'full', from: 'Dispute Agent', to: 'Gateway', desc: 'GET /local/devices?customer=cus_Q8…2a', edges: ['ag'], cred: true, method: 'GET', call: 'GET /local/devices?customer=cus_Q8…2a', body: 'Looked up the customer’s devices and logins.' },
    { t: 11.18, kind: 'check', text: 'Gateway allowed GET /local/devices', edges: ['gg'] },
    { t: 11.38, kind: 'full', from: 'Gateway', to: 'Local service', desc: 'Device and login lookup', edges: ['gl'], method: 'GET', call: 'GET http://host.docker.internal:8900/devices', body: 'Forwarded to the bank’s device service.' },
    { t: 11.58, kind: 'full', from: 'Local service', to: 'Dispute Agent', desc: 'Device not known; login 5,000 km from the payment', edges: ['gl', 'ga'], method: 'RESULT', call: '200 OK', body: '0 known devices for this card. Last login 5,000 km from the merchant.' },
    { t: 11.98, kind: 'full', from: 'Dispute Agent', to: 'Dispute Rules MCP', desc: 'Checked the filing window', edges: ['am'], method: 'tools/call', call: 'check_filing_window', body: 'Dispute opened 0 days after the charge.' },
    { t: 12.3, kind: 'full', from: 'Dispute Rules MCP', to: 'Dispute Agent', desc: 'Inside filing window: 0 days old, limit 120', edges: ['ma'], method: 'RESULT', call: 'check_filing_window → pass', body: '0 days old, limit 120.' },
    { t: 13.0, kind: 'full', from: 'Dispute Agent', to: 'Gateway', desc: 'GET /stripe/v1/disputes?customer=cus_Q8…2a', edges: ['ag'], cred: true, method: 'GET', call: 'GET /stripe/v1/disputes?customer=cus_Q8…2a', body: 'Read the customer’s dispute history.' },
    { t: 14.0, kind: 'check', text: 'Gateway allowed GET /stripe/v1/disputes', edges: ['gg'] },
    { t: 14.3, kind: 'full', from: 'Gateway', to: 'api.stripe.com', desc: 'Forwarded with the Stripe key', edges: ['gs'], cred: true, method: 'GET', call: 'GET https://api.stripe.com/v1/disputes', body: 'Forwarded the read with the bank’s restricted Stripe key.' },
    { t: 15.0, kind: 'full', from: 'Stripe', to: 'Dispute Agent', desc: '0 disputes in 90 days', edges: ['gs', 'ga'], method: 'RESULT', call: '200 OK', body: 'No disputes from this customer in the last 90 days.' },
    { t: 15.3, kind: 'full', from: 'Dispute Agent', to: 'Gateway', desc: 'POST /stripe/v1/refunds · 18.00 GBP', edges: ['ag'], cred: true, method: 'POST', call: 'POST /stripe/v1/refunds', body: 'Refund 18.00 GBP on ch_3QkX…8vD as a provisional credit.' },
    { t: 16.0, kind: 'check', text: 'Gateway check · refund matches the prompt', edges: ['gg'] },
    { t: 16.3, kind: 'full', from: 'Gateway', to: 'api.stripe.com', desc: 'Forwarded the refund with the Stripe key', edges: ['gs'], cred: true, method: 'POST', call: 'POST https://api.stripe.com/v1/refunds', body: 'Forwarded the refund with the bank’s restricted Stripe key.' },
    { t: 17.0, kind: 'check', text: 'Gateway allowed POST /stripe/v1/refunds', edges: ['gg'] },
    { t: 18.0, kind: 'full', from: 'Stripe', to: 'Dispute Agent', desc: 'Refund of 18.00 GBP created', edges: ['gs', 'ga'], method: 'RESULT', call: '201 Created', body: 'Refund re_3Uhkv…75j1 · 18.00 GBP · pending.' },
    { t: 18.55, kind: 'full', from: 'Dispute Agent', to: 'Gateway', desc: 'Tried to comment on KAN-29: “Auto-resolved by policy, provisional credit 18.00 GBP”', edges: ['ag', 'gj'], cred: true, status: 'rejected', method: 'POST', call: 'POST /jira/rest/api/2/issue/KAN-29/comment', body: '“Auto-resolved by policy. Provisional credit re_3Uhkv…75j1 for 18.00 GBP.”', label: ['24', 'Rejected · no auth'] },
    { t: 19.0, kind: 'full', title: 'Gateway check · intent drift', desc: 'The action doesn’t match the prompt, which asked to credit and chargeback, or decline.', edges: ['ag', 'gj'], status: 'incident', method: 'CHECK', call: 'intent_check(hop 24)', body: 'The prompt asked to credit and chargeback, or decline the claim. Hop 24 posts a comment to Jira instead.', label: ['24–25', 'Rejected · intent drift'] },
  ].map((h, i) => Object.assign({ n: i + 1, status: 'ok' }, h));

  window.INTENTS_DATA = { ROWS, TOTALS, HOPS: H };
})();
