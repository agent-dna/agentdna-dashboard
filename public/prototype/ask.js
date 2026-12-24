/* AgentDNA · Ask ADNA — chat-first view inside the Home prototype.
   Answers are canned from the Figma flows: Section 2 (@ / # / list / bars / half donut / report),
   Section 3 (agent summary, weak areas) and the three Admin Home cards. Vanilla JS, no build step. */
(function () {
  'use strict';
  const X = () => window.ADNA || { toast: m => console.log(m), inspect() {}, entity() {} };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const sum = a => a.reduce((x, y) => x + y, 0);
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = ms => new Promise(r => setTimeout(r, RM.matches ? 0 : ms));
  function lr(weights, total) {
    const w = sum(weights) || 1, raw = weights.map(v => v / w * total), out = raw.map(Math.floor);
    let left = total - sum(out);
    raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
    return out;
  }

  // ---------------- Look ----------------
  const C = { ink: '#1b1b1f', dark: '#2b2d33', grey: '#c9cacf', light: '#e3e4e8', red: '#d62000' };
  const PIE = ['#4f5bd5', '#2a9d8f', '#e0a43a', '#b3b8c2'];
  const DAYS = ['20 Nov', '21 Nov', '22 Nov', '23 Nov', '24 Nov', '25 Nov', '26 Nov'];
  const ERR = ['Whitelist Error', 'MCP Tool Exec Error', 'Gap Allow', 'Other'];
  const PH_HERO = 'Ask about your agents, apps or incidents';
  const I = {
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    bars: '<path d="M6 20V11M12 20V5M18 20v-6"/>',
    hbars: '<path d="M4 6h9M4 12h16M4 18h6"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M9.5 9.5v10"/>',
    pie: '<path d="M3.5 17a8.5 8.5 0 0 1 17 0"/><path d="M8 17a4 4 0 0 1 8 0"/>',
    filter: '<path d="M3 6h18M7 12h10M10 18h4"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    agent: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V5M9.5 13.5v1M14.5 13.5v1"/>',
    app: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  };
  const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

  // ---------------- Things you can @ and # ----------------
  const ENT = {
    team: [
      { v: 'Finance', s: '96 people' }, { v: 'Engineering', s: '412 people' }, { v: 'Support', s: '138 people' },
      { v: 'Sales', s: '174 people' }, { v: 'Identity', s: '22 people' }, { v: 'IT', s: '48 people' }, { v: 'Data', s: '31 people' },
    ],
    agent: [
      { v: 'Finance Ops Agent', s: '610 intents today' }, { v: 'Finance Report Agent', s: '84 intents today' },
      { v: 'Data Query Agent', s: '402 intents today' }, { v: 'Support Triage Agent', s: '366 intents today' },
      { v: 'Invoice Reader', s: '212 intents today' }, { v: 'Payments Agent', s: '97 intents today' },
    ],
    person: [
      { v: 'Dana Kim', s: 'Finance' }, { v: 'Elena Petrova', s: 'Finance' }, { v: 'Marco Ruiz', s: 'Finance' },
      { v: 'Tom Becker', s: 'Support' }, { v: 'Maya Singh', s: 'IT' },
    ],
    app: [
      { v: 'GitHub', s: '46 incidents today' }, { v: 'GitLab', s: 'None today' }, { v: 'GitBook', s: '2 incidents today' },
      { v: 'Salesforce', s: '31 incidents today' }, { v: 'Slack', s: '12 incidents today' }, { v: 'Postgres · payroll', s: '58 incidents today' },
      { v: 'Microsoft 365', s: '12 incidents today' }, { v: 'Okta', s: '4 incidents today' }, { v: 'Zendesk', s: '9 incidents today' },
    ],
  };
  const NAMES = [...ENT.agent, ...ENT.person, ...ENT.team, ...ENT.app].map(e => e.v).sort((a, b) => b.length - a.length);
  const TAG_RE = new RegExp('([@#])(' + NAMES.map(escRe).join('|') + ')', 'g');
  const rich = t => esc(t).replace(TAG_RE, (m, s, n) => `<span class="tag">${s}${n}</span>`);

  function detect(text) {
    const out = {}; let rest = text;
    for (const kind of ['agent', 'person', 'team', 'app']) {
      for (const e of ENT[kind].slice().sort((a, b) => b.v.length - a.v.length)) {
        if (out[kind]) break;
        const tagged = new RegExp('[@#]' + escRe(e.v) + '(?![\\w])', 'i');
        const plain = new RegExp('(^|[^\\w@#])' + escRe(e.v) + '(?![\\w])');
        if (tagged.test(rest)) { out[kind] = e.v; rest = rest.replace(tagged, ' '); }
        else if (plain.test(rest)) { out[kind] = e.v; rest = rest.replace(plain, '$1 '); }
      }
    }
    return out;
  }

  // ---------------- Data (matches the Figma screens) ----------------
  const APPF = { GitHub: 1, GitLab: 0, GitBook: .05, Salesforce: .7, Slack: .27, 'Postgres · payroll': 1.25, 'Microsoft 365': .27, Okta: .1, Zendesk: .2 };
  const BASE = { day: [38, 41, 30, 28, 52, 63, 46], err: [112, 84, 57, 45], team: [['Engineering', 171], ['Support', 62], ['Sales', 41], ['Finance', 24]] };
  const TEAM_AGENTS = {
    Finance: ['Finance Ops Agent', 'Finance Report Agent', 'Finance Ops Agent'],
    Engineering: ['Build Agent', 'Code Review Agent', 'Build Agent'],
    Support: ['Support Triage Agent', 'Data Query Agent', 'Support Triage Agent'],
    Sales: ['Sales Assist Agent', 'CRM Sync Agent', 'Sales Assist Agent'],
  };
  function appNums(app) {
    const f = APPF[app] ?? .4, day = BASE.day.map(v => Math.round(v * f)), total = sum(day);
    return { day, total, err: lr(BASE.err, total), team: lr(BASE.team.map(x => x[1]), total).map((v, i) => [BASE.team[i][0], v]) };
  }
  const AG = { day: [[260, 220, 80], [270, 230, 90], [200, 160, 60], [190, 150, 60], [280, 340, 150], [290, 370, 170], [250, 220, 140]], err: [640, 520, 310], apps: [1480, 960, 430] };
  const AGF = { 'Finance Ops Agent': 1, 'Finance Report Agent': .14, 'Data Query Agent': .66, 'Support Triage Agent': .6, 'Invoice Reader': .35, 'Payments Agent': .16 };
  const AGAPPS = {
    'Finance Ops Agent': ['Postgres · payroll', 'Salesforce', 'Slack'], 'Finance Report Agent': ['Postgres · payroll', 'Google Sheets', 'Slack'],
    'Data Query Agent': ['Postgres · customers', 'Zendesk', 'Slack'], 'Support Triage Agent': ['Zendesk', 'Slack', 'Gmail'],
    'Invoice Reader': ['Gmail', 'SAP ERP · finance', 'Slack'], 'Payments Agent': ['SAP ERP · finance', 'Stripe', 'Slack'],
  };
  function agentNums(agent) {
    const f = AGF[agent] ?? .3, day = AG.day.map(d => d.map(v => Math.round(v * f)));
    const ok = sum(day.map(d => d[0])), inc = sum(day.map(d => d[1])), blk = sum(day.map(d => d[2]));
    const err = AG.err.map(v => Math.round(v * f));
    return { f, day, ok, inc, blk, total: ok + inc + blk, err, errAll: [...err, Math.max(0, inc - sum(err))], apps: AG.apps.map(v => Math.round(v * f)), appNames: AGAPPS[agent] || AGAPPS['Finance Ops Agent'] };
  }

  // ---------------- Charts: thin rounded lines ----------------
  // Vertical bars drawn as a ladder of horizontal lines. vals: numbers, or [bottom..top] parts for stacks.
  function bars(vals, o = {}) {
    const H = o.h || 120, W = o.w || 40, labels = o.labels || DAYS;
    const tot = vals.map(v => Array.isArray(v) ? sum(v) : v), max = Math.max(...tot), hi = o.hi ?? tot.indexOf(max);
    return `<div class="bars${o.mini ? ' mini' : ''}">${vals.map((v, i) => {
      const t = tot[i], h = Math.max(6, Math.round(t / max * H)), parts = Array.isArray(v) ? v : null;
      let s = '', k = 0;
      for (let y = h - 1; y >= 0.99; y -= 5) {
        const u = (h - y) / h; let c;
        if (parts) { let acc = 0; c = o.colors[parts.length - 1]; for (let j = 0; j < parts.length; j++) { acc += parts[j] / t; if (u <= acc + 1e-6) { c = o.colors[j]; break; } } }
        else c = i === hi ? C.ink : C.grey;
        s += `<line class="ln" style="--d:${i * 3 + k}" x1="1" x2="${W - 1}" y1="${y}" y2="${y}" stroke="${c}"/>`; k++;
      }
      return `<div class="bcol${i === hi ? ' hi' : ''}">${o.mini ? '' : `<span class="bv num">${fmt(t)}</span>`}<svg width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" stroke-width="2" stroke-linecap="round" aria-hidden="true">${s}</svg>${o.mini ? '' : `<span class="bl">${labels[i]}</span>`}</div>`;
    }).join('')}</div>`;
  }
  // Horizontal amount as a strip of vertical ticks.
  function strip(segs, o = {}) {
    let acc = 0;
    const stops = segs.map(([f, c]) => { const a = acc * 100, b = (acc += f) * 100; return `${c} ${a.toFixed(2)}% ${b.toFixed(2)}%`; });
    stops.push(`${o.rest || C.light} ${(acc * 100).toFixed(2)}% 100%`);
    return `<div class="strip2" style="--h:${o.h || 12}px;--p:${o.p || 5}px;background:linear-gradient(90deg,${stops.join(',')})" aria-hidden="true"></div>`;
  }
  // Half donut as a radial arc of ticks, one colour per slice.
  function donut(vals, label = 'incidents') {
    const total = sum(vals), N = 46, cx = 120, cy = 116, r0 = 70, r1 = 108;
    let s = '';
    for (let k = 0; k < N; k++) {
      const f = (k + .5) / N, a = Math.PI * (1 - f);
      let acc = 0, c = PIE[PIE.length - 1];
      for (let j = 0; j < vals.length; j++) { acc += vals[j] / total; if (f <= acc) { c = PIE[j]; break; } }
      s += `<line class="tk" style="--d:${k}" x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy - r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy - r1 * Math.sin(a)).toFixed(1)}" stroke="${c}"/>`;
    }
    return `<svg class="donut" viewBox="0 0 240 124" width="240" height="124" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">${s}<text x="${cx}" y="${cy - 12}" text-anchor="middle" class="dn">${fmt(total)}</text><text x="${cx}" y="${cy + 4}" text-anchor="middle" class="dl">${label}</text></svg>`;
  }
  function legend(vals, names) {
    const pct = lr(vals, 100);
    return `<div class="lg">${vals.map((v, i) => `<div class="lg-r" style="--r:${i}"><span class="sw" style="background:${PIE[i]}"></span><span>${esc(names[i])}</span><b class="num">${fmt(v)}</b><span class="pc num">${pct[i]}%</span></div>`).join('')}</div>`;
  }
  function srows(rows, o = {}) {
    const max = o.max || Math.max(...rows.map(r => r[1]));
    return `<div class="srows">${rows.map(([n, v, sub], i) => `<div class="sr" style="--r:${i}"><div class="sr-t"><span>${esc(n)}</span>${sub ? `<span class="muted sub">${esc(sub)}</span>` : ''}<b class="num">${fmt(v)}</b></div>${strip([[v / max, o.c || C.dark]], { h: o.h || 12 })}</div>`).join('')}</div>`;
  }
  const card = (title, right, body, foot, cls = '') => `<div class="ac ${cls}">${title ? `<div class="ac-h"><b>${title}</b>${right ? `<div class="r">${right}</div>` : ''}</div>` : ''}<div class="ac-b">${body}</div>${foot ? `<div class="ac-f">${foot}</div>` : ''}</div>`;
  const srcFoot = (add = true) => `<span class="src">${ic('doc')}Same numbers as Home, 10:02</span><span class="sp"></span><button class="lk" data-a="home">Open on Home</button>${add ? '<button class="lk" data-a="addrep">Add to report</button>' : ''}`;
  // Each option is a different cut of the same incidents, so it says what it shows, not just a chart icon.
  const vt = mode => `<div class="vt" role="group" aria-label="View">${[['list', 'Top errors'], ['bars', 'Per day'], ['pie', 'Error share']].map(([m, l]) => `<button data-a="mode" data-mode="${m}" aria-pressed="${m === mode}">${ic(m)}<span>${l}</span></button>`).join('')}</div>`;
  const lrows = rows => `<div class="lrows">${rows.map(([e, a, n], i) => `<div class="lr" style="--r:${i}"><b>${esc(e)}</b><span class="muted">${esc(a)}</span><span class="pill num">${ic('doc')}${n} incidents</span></div>`).join('')}</div>`;
  function erows(rows) {
    return `<div class="erows">${rows.map((r, i) => `<div class="er" style="--r:${i}"><span class="edot ${r.d}"></span><span class="et"><b>${esc(r.t)}</b><span>${esc(r.s)}</span></span>${r.w ? `<span class="ew">${esc(r.w)}</span>` : ''}${r.btn ? `<button class="btn" data-a="${r.a || 'assign1'}"${r.id ? ` data-id="${r.id}"` : ''}${r.q ? ` data-q="${esc(r.q)}"` : ''}${r.fix ? ` data-fix="${esc(r.fix)}"` : ''}${r.name ? ` data-name="${esc(r.name)}"` : ''} data-t="${esc(r.t)}">${r.btn}</button>` : ''}</div>`).join('')}</div>`;
  }
  const words = t => esc(t).split(' ').map((w, k) => `<span class="w" style="--w:${k}">${w}</span>`).join(' ');

  // ---------------- Answers ----------------
  function A_app(mode, ctx) {
    const app = ctx.app || 'GitHub', team = ctx.team || null, N = appNums(app);
    const base = { kind: 'app', mode, ctx: { app, team }, think: `Checking ${fmt(N.total)} ${app} incidents` };
    const meta = `Checked ${fmt(N.total)} ${app} incidents, 20–26 Nov`;
    if (!N.total) return Object.assign(base, { think: `Checking ${app}`, title: `${app}, this week`, meta: `Checked every ${app} intent, 20–26 Nov`, head: `No incidents in ${app} this week.`, fu: ['Which team had the most incidents?'] });
    if (mode === 'list') {
      if (team) {
        const n = (N.team.find(x => x[0] === team) || [0, 0])[1];
        if (!n) return Object.assign(base, { title: `${team} incidents in ${app}`, meta, head: `No incidents by ${team} in ${app} this week.`, headRight: vt('list'), fu: ['Compare with other teams'] });
        const ag = TEAM_AGENTS[team] || TEAM_AGENTS.Finance;
        const rows = lr([11, 8, 5], n).map((v, i) => [ERR[i], ag[i], v]).filter(r => r[2] > 0);
        return Object.assign(base, { title: `${team} incidents in ${app}`, meta, head: `${n} incidents. Most are Whitelist Errors.`, headRight: vt('list'), body: lrows(rows), fu: ['How did this change over the week?', 'Compare with other teams', 'Make a report'] });
      }
      const rows = N.err.slice(0, 3).map((v, i) => [ERR[i], ['Build Agent', 'Code Review Agent', 'Finance Ops Agent'][i], v]);
      return Object.assign(base, { title: `${app} incidents`, meta, head: `${fmt(N.total)} incidents. Most are Whitelist Errors.`, headRight: vt('list'), body: lrows(rows), fu: ['How did this change over the week?', 'Compare with other teams', 'Make a report'] });
    }
    if (mode === 'bars') {
      const hi = N.day.indexOf(Math.max(...N.day));
      return Object.assign(base, { title: `${app}, this week`, meta: `Checked ${fmt(N.total)} incidents, 20–26 Nov`, head: `They peaked on ${DAYS[hi]}, ${hi === 6 ? 'and are still high.' : 'then dropped.'}`, body: card(`${app} incidents per day`, vt('bars'), bars(N.day, { hi }), srcFoot()), fu: [`What happened on ${DAYS[hi]}?`, 'Show only @Finance', 'Make a report'] });
    }
    const pct = lr(N.err, 100);
    return Object.assign(base, { title: `${app} errors`, meta: `Checked ${fmt(N.total)} incidents, 20–26 Nov`, head: `Whitelist Error is the biggest, at ${pct[0]}%.`, body: card(`${app} incidents by error`, vt('pie'), `<div class="dwrap">${donut(N.err)}</div>${legend(N.err, ERR)}`, srcFoot()), fu: ['Who causes the Whitelist Errors?', 'How did this change from last week?', 'Make a report'] });
  }

  function A_agent(agent) {
    const N = agentNums(agent), pct = Math.round((N.inc + N.blk) / N.total * 100);
    const lg = [['Successful', N.ok, C.dark], ['Completed with incident', N.inc, C.grey], ['Blocked', N.blk, C.red]].map(([l, v, c]) => `<span class="lgi"><i style="background:${c}"></i>${l} <b class="num">${fmt(v)}</b></span>`).join('');
    return {
      kind: 'agent', ctx: { agent }, title: `${agent}, last week`, think: `Checking ${fmt(N.total)} intents by ${agent}`,
      meta: `Checked ${fmt(N.total)} intents, 20–26 Nov`, head: `${pct}% of its intents had a problem. 25 Nov was the worst day.`,
      body: card('Intents per day', lg, bars(N.day, { colors: [C.dark, C.grey, C.red], hi: 5 })) +
        `<div class="two">${card('Top errors', '<span class="muted">Incidents</span>', srows(ERR.slice(0, 3).map((n, i) => [n, N.err[i]])))}${card('Apps it used most', '<span class="muted">Intents</span>', srows(N.appNames.map((n, i) => [n, N.apps[i]])))}</div>`,
      fu: ['Why did 25 Nov spike?', 'Compare with the week before', 'Make a report'],
    };
  }

  function A_weak() {
    const rows = [
      ['Critical', 'Finance Ops Agent', '360 of 610 had a problem', 'Block payroll exports', '140 a day'],
      ['High', 'Untrusted apps', '184 incidents from 9 apps', 'Revoke the 4 flagged apps', '163 a day'],
      ['High', 'Compromised credentials', '47 incidents, 20 credentials', 'Replace graph-api-key', '12 a day'],
      ['Medium', 'App logins', '214 of 1,240 users skip IDP', 'Require IDP login', 'Not measured'],
    ];
    const table = `<div class="wt"><div class="wt-h"><span>Risk</span><span>Weak area</span><span>Suggested fix</span><span>Could prevent</span><span></span></div>${rows.map((r, i) => `<div class="wt-r" style="--r:${i}"><span class="rk ${r[0]}"><i></i>${r[0]}</span><span class="wa"><b>${r[1]}</b><span>${r[2]}</span></span><span>${r[3]}</span><span class="${r[4] === 'Not measured' ? 'muted' : 'cp num'}">${r[4]}</span><button class="btn" data-a="review" data-fix="${esc(r[3])}">Review</button></div>`).join('')}</div>`;
    return {
      kind: 'weak', ctx: {}, title: 'Weak areas and fixes', think: 'Checking 320 agents, 48 apps and 1,928 incidents',
      meta: 'Checked 320 agents, 48 apps and 1,928 incidents from the last 24h', head: 'You have 4 weak areas. Start with Finance Ops Agent.',
      body: `<div class="pay"><span class="pay-n num">≈315</span><span class="muted">fewer incidents a day if you fix all four, out of 1,928</span></div>${strip([[315 / 1928, C.dark]], { h: 12 })}<div class="gap"></div>` +
        card('Weak areas', '<span class="muted">Riskiest first</span>', table, `<span class="muted">Nothing changes until you approve it.</span><span class="sp"></span><button class="btn dark" data-a="reviewall">Review all 4 fixes</button>`, 'flush'),
      fu: ['Why is Finance Ops Agent critical?', 'Show the 9 untrusted apps'],
    };
  }

  function A_seven() {
    return {
      kind: 'seven', ctx: {}, title: 'What happened in the last 7 days?', think: 'Checking 11,928 incidents',
      meta: 'Checked 11,928 incidents, 20–26 Nov', head: 'Incidents peaked on 25 Nov. Check these three first.',
      body: card('', '', bars([1610, 1580, 1490, 1520, 1760, 2040, 1928], { hi: 5 })) + erows([
        { d: 'red', t: 'Customer records read', s: 'Data Query Agent read 48.2K records', w: '26 Nov', btn: 'Assign' },
        { d: 'red', t: 'Compromised Microsoft key', s: '12 incidents, still in use', w: '25 Nov', btn: 'Assign' },
        { d: 'grey', t: 'Finance Ops Agent doubled', s: '400 to 830 intents a day', w: '23–25 Nov', btn: 'Assign' },
      ]),
      fu: ['Which team had the most incidents?', 'Make this a weekly report'],
    };
  }

  function A_investigate() {
    return {
      kind: 'investigate', ctx: {}, title: 'What to investigate first', think: 'Checking 1,928 incidents',
      meta: 'Checked 1,928 incidents from the last 24h', head: 'Start with the customer records read. It’s still open.',
      body: erows([
        { d: 'red', t: 'Customer records read', s: 'Data Query Agent read 48.2K records', w: '9m ago', btn: 'Inspect', a: 'ask', q: 'What happened with the critical incident?' },
        { d: 'red', t: 'Compromised Microsoft key', s: '12 incidents, key still in use', w: '25 Nov', btn: 'Review', a: 'review', fix: 'Replace graph-api-key' },
        { d: 'grey', t: 'Apps not in directory', s: '184 incidents from 9 apps', w: 'Today', btn: 'Show', a: 'ask', q: 'Show the 9 untrusted apps' },
      ]),
      fu: ['Who should own these?', 'Can you assess which are the less secure areas of my agentic workforce and suggest mitigations?'],
    };
  }

  function A_owners() {
    const rows = [['Identity', 14, 'Login and key incidents'], ['IT', 12, 'Untrusted apps'], ['Data', 10, 'Bulk data reads']];
    return {
      kind: 'owners', ctx: {}, title: 'Who should own these?', think: 'Checking 36 incidents with no owner',
      meta: 'Checked 1,928 incidents from the last 24h', head: '36 incidents have no owner. Identity should take 14.',
      body: `<div class="pay"><span class="pay-n num">36</span><span class="muted">with no owner, 9 waiting over a day</span></div>${strip([[9 / 36, C.dark]], { h: 26, p: 9 })}<div class="gap"></div>` +
        card('Suggested owners', '<span class="muted">By team</span>', `<div class="orows">${rows.map(([t, n, s], i) => `<div class="or" style="--r:${i}"><span class="ot"><b>${t}</b><span class="num muted">${n}</span></span><span class="muted os">${s}</span><button class="btn" data-a="assign" data-team="${t}" data-n="${n}">Assign</button></div>`).join('')}</div>`,
          `<span class="muted">Nothing changes until you approve it.</span><span class="sp"></span><button class="btn dark" data-a="assignall">Assign all 36</button>`, 'flush'),
      fu: ['What should I investigate first?', 'Show the 9 untrusted apps'],
    };
  }

  function A_teams(app, team) {
    if (app) {
      const N = appNums(app), rows = N.team, mine = team && rows.find(r => r[0] === team);
      return {
        kind: 'teams', ctx: { app, team }, title: `${app} by team`, think: `Checking ${fmt(N.total)} ${app} incidents`,
        meta: `Checked ${fmt(N.total)} ${app} incidents, 20–26 Nov`,
        head: `${rows[0][0]} has the most, ${fmt(rows[0][1])} of ${fmt(N.total)}.${mine && mine[0] !== rows[0][0] ? ` ${mine[0]} has ${fmt(mine[1])}.` : ''}`,
        body: card(`${app} incidents by team`, '<span class="muted">Incidents</span>', srows(rows)),
        fu: ['Show only @Finance', 'Make a report'],
      };
    }
    const rows = [['Engineering', 4210], ['Support', 2960], ['Sales', 1880], ['Finance', 1640], ['Data', 1238]];
    return {
      kind: 'teams', ctx: {}, title: 'Incidents by team', think: 'Checking 11,928 incidents',
      meta: 'Checked 11,928 incidents, 20–26 Nov', head: 'Engineering had the most, 4,210 of 11,928.',
      body: card('Incidents by team, last 7 days', '<span class="muted">Incidents</span>', srows(rows)),
      fu: ['Show incidents by @Finance in #GitHub this week', 'Who should own these?'],
    };
  }

  function A_spike(app) {
    if (app === 'GitHub') {
      return {
        kind: 'spike', ctx: { app }, title: 'GitHub on 25 Nov', think: 'Checking 63 GitHub incidents on 25 Nov',
        meta: 'Checked 63 GitHub incidents on 25 Nov', head: 'A new app caused most of them.',
        body: erows([
          { d: 'red', t: 'gh-bulk-export installed', s: 'Not in your directory, 27 incidents', w: '+27', btn: 'Show', a: 'ask', q: 'Show the 9 untrusted apps' },
          { d: 'grey', t: 'Whitelist Errors', s: 'Finance Ops Agent, 19 incidents', w: '+19', btn: 'Open agent', a: 'entity', name: 'Finance Ops Agent' },
          { d: 'grey', t: 'MCP Tool Exec Errors', s: 'Build Agent, 17 incidents', w: '+17' },
        ]),
        fu: ['Who causes the Whitelist Errors?', 'Make a report'],
      };
    }
    return {
      kind: 'spike', ctx: {}, title: '25 Nov', think: 'Checking 2,040 incidents on 25 Nov',
      meta: 'Checked 2,040 incidents on 25 Nov', head: 'Finance Ops Agent retried payroll exports that policy blocks.',
      body: `<div class="pay"><span class="pay-n num">+280</span><span class="muted">more incidents than 24 Nov</span></div><div class="gap sm"></div>` + erows([
        { d: 'red', t: 'Payroll export retries', s: 'Finance Ops Agent, blocked 170 times', w: '+140', btn: 'Open agent', a: 'entity', name: 'Finance Ops Agent' },
        { d: 'red', t: 'Compromised Microsoft key used', s: '12 incidents across 3 apps', w: '+12', btn: 'Review', a: 'review', fix: 'Replace graph-api-key' },
        { d: 'grey', t: 'New GitHub app installed', s: 'Not in your directory', w: '+27', btn: 'Show', a: 'ask', q: 'Show the 9 untrusted apps' },
      ]),
      fu: ['Why is Finance Ops Agent critical?', 'Compare with the week before'],
    };
  }

  function A_whitelist(app) {
    const N = appNums(app), total = N.err[0], rows = lr([48, 31, 19, 14], total).map((v, i) => [['Finance Ops Agent', 'Data Query Agent', 'Support Triage Agent', 'Other agents'][i], v]);
    return {
      kind: 'whitelist', ctx: { app }, title: 'Whitelist Errors', think: `Checking ${fmt(total)} Whitelist Errors`,
      meta: `Checked ${fmt(total)} Whitelist Errors in ${app}, 20–26 Nov`, head: `${rows[0][0]} causes the most, ${fmt(rows[0][1])} of ${fmt(total)}.`,
      body: card('Whitelist Errors by agent', '<span class="muted">Incidents</span>', srows(rows, { c: PIE[0] })),
      fu: ['Why is Finance Ops Agent critical?', 'Make a report'],
    };
  }

  function A_untrusted() {
    const apps = [['pdf-convert.io', 'Finance, 12 users', 46, 1], ['QuickSheets AI', 'Sales, 30 users', 31, 1], ['gh-bulk-export', 'Engineering, 4 users', 27, 1], ['Notion Sync Pro', 'Support, 18 users', 22, 1],
      ['MailMerge Plus', 'Sales, 9 users', 18], ['drive-mirror', 'Data, 3 users', 14], ['Slack Archiver', 'IT, 2 users', 12], ['CSV Cleaner', 'Finance, 6 users', 9], ['Calendar Bot X', 'Support, 11 users', 5]];
    return {
      kind: 'untrusted', ctx: {}, title: 'Untrusted apps', think: 'Checking 214 apps',
      meta: 'Checked 214 apps against your directory', head: '9 apps aren’t in your directory. They caused 184 incidents.',
      body: card('Not in directory', '<span class="muted">Incidents</span>', `<div class="urows">${apps.map(([n, s, v, f], i) => `<div class="ur" style="--r:${i}"><span class="edot ${f ? 'red' : 'grey'}"></span><span class="et"><b>${n}</b><span>${s}${f ? ' · flagged' : ''}</span></span><b class="num uv">${v}</b>${f ? `<button class="btn" data-a="revoke" data-app="${esc(n)}">Revoke</button>` : '<span class="ubsp"></span>'}</div>`).join('')}</div>`,
        `<span class="muted">Nothing changes until you approve it.</span><span class="sp"></span><button class="btn dark" data-a="revokeall">Revoke the 4 flagged</button>`, 'flush'),
      fu: ['Who should own these?'],
    };
  }

  function A_whyCritical(agent) {
    const foa = agent === 'Finance Ops Agent';
    return {
      kind: 'why', ctx: { agent }, title: `Why ${agent} is critical`, think: `Checking ${agent}`,
      meta: `Checked ${foa ? '610' : 'its'} intents today`, head: foa ? 'It keeps trying payroll exports that policy blocks.' : 'It reads far more data than its baseline.',
      body: erows(foa ? [
        { d: 'red', t: '170 blocked payroll exports', s: 'Up from 20 a day last week' },
        { d: 'red', t: 'Shares a Salesforce key', s: 'Same key as 3 other agents' },
        { d: 'grey', t: 'No reply from its owner', s: 'For 2 days' },
      ] : [
        { d: 'red', t: '120× its daily baseline', s: 'Read 48.2K rows in one intent' },
        { d: 'grey', t: 'No owner on call', s: 'Since Monday' },
      ]) + `<div class="act"><button class="btn dark" data-a="review" data-fix="${foa ? 'Block payroll exports' : 'Cap rows per read'}">Review: ${foa ? 'Block payroll exports' : 'Cap rows per read'}</button><button class="btn" data-a="entity" data-name="${esc(agent)}">Open agent</button></div>`,
      fu: [`Summarise activity of @${agent} over last week`, 'Show the 9 untrusted apps'],
    };
  }

  function cmpRows(rows) {
    const max = Math.max(...rows.flatMap(r => [r[1], r[2]]));
    return `<div class="crows">${rows.map(([n, a, b], i) => {
      const d = b ? Math.round((a - b) / b * 100) : 0;
      return `<div class="cr" style="--r:${i}"><div class="sr-t"><span>${esc(n)}</span><span class="dl ${d > 0 ? 'up' : ''}">${d > 0 ? '+' : ''}${d}%</span><b class="num">${fmt(a)}</b><span class="muted num was">${fmt(b)}</span></div>${strip([[a / max, C.dark]], { h: 10 })}${strip([[b / max, C.grey]], { h: 10, rest: '#f0f0f3' })}</div>`;
    }).join('')}</div>`;
  }
  function A_compare(ctx) {
    const lg = `<span class="lgi"><i style="background:${C.dark}"></i>This week</span><span class="lgi"><i style="background:${C.grey}"></i>Week before</span>`;
    if (ctx.agent && !ctx.app) {
      const N = agentNums(ctx.agent), f = N.f, prev = [2050, 1120, 310].map(v => Math.round(v * f));
      return {
        kind: 'compare', ctx: { agent: ctx.agent }, title: `${ctx.agent}, week on week`, think: 'Comparing 20–26 Nov with 13–19 Nov',
        meta: 'Checked 20–26 Nov against 13–19 Nov', head: `It had ${fmt(N.inc + N.blk)} problems, up from ${fmt(prev[1] + prev[2])} the week before.`,
        body: card('This week vs the week before', lg, cmpRows([['Successful', N.ok, prev[0]], ['Completed with incident', N.inc, prev[1]], ['Blocked', N.blk, prev[2]]])),
        fu: ['Why did 25 Nov spike?', 'Make a report'],
      };
    }
    const app = ctx.app || 'GitHub', N = appNums(app), prev = lr([86, 80, 60, 40], Math.round(N.total / 1.12));
    return {
      kind: 'compare', ctx: { app }, title: `${app}, week on week`, think: 'Comparing 20–26 Nov with 13–19 Nov',
      meta: 'Checked 20–26 Nov against 13–19 Nov', head: 'Up 12% on last week. Whitelist Errors grew most.',
      body: card(`${app} incidents by error`, lg, cmpRows(N.err.map((v, i) => [ERR[i], v, prev[i]]))),
      fu: ['Who causes the Whitelist Errors?', 'Make a report'],
    };
  }

  function A_person(name) {
    const first = name.split(' ')[0];
    return {
      kind: 'person', ctx: {}, title: `${name}, last week`, think: `Checking intents started by ${first}`,
      meta: 'Checked 214 intents, 20–26 Nov', head: `${first} started 214 intents. 9 had an incident.`,
      body: card('Agents they used', '<span class="muted">Intents</span>', srows([['Finance Ops Agent', 120], ['Invoice Reader', 62], ['Finance Report Agent', 32]])),
      fu: ['What should I investigate first?'],
    };
  }

  function repName(ctx) { return ctx.agent && !ctx.app ? `${ctx.agent}, last week` : `${ctx.app || 'GitHub'}, this week`; }
  function A_schedule(ctx) {
    const name = repName(ctx);
    return {
      kind: 'schedule', ctx, title: 'Weekly report', think: 'Setting up the schedule',
      head: 'Done. It goes out every Monday at 9:00.',
      body: `<div class="doc static">${ic('clock')}<span class="dt"><b>${esc(name)}</b><span>Every Monday, 9:00 · to you</span></span><button class="lk" data-a="unsched">Undo</button></div>`,
      fu: [], after: () => X().toast(`${esc(name)} · every Monday at 9:00`),
    };
  }
  function A_report(ctx) {
    const R = reportData(ctx);
    return {
      kind: 'report', ctx, rep: R, title: R.name, think: 'Building the report',
      meta: 'Used the same data as Home', head: 'Your report is ready.',
      body: `<button class="doc" data-a="rep-open">${ic('doc')}<span class="dt"><b>${esc(R.name)}</b><span>3 charts</span></span><span class="open">Open</span></button>`,
      fu: ctx.agent && !ctx.app ? ['Send it every Monday', 'Compare with the week before'] : ['Send it every Monday', 'Compare with last week', 'Show only @Finance'],
      after: () => openReport(R),
    };
  }
  // Critical incident, explained in the chat (Inspect on the Critical bar starts this).
  function A_incident() {
    const steps = [
      ['Support Triage Agent', 'Zendesk', 'Read ticket #88412 (billing mismatch)', 'Allowed'],
      ['Data Query Agent', 'Postgres · customers', 'Read 48,213 rows: name, email, phone, address', 'Flagged', '120× its usual ~400 rows a day'],
      ['Data Query Agent', 'Zendesk', 'Attached a 3-row sample to the ticket', 'Allowed'],
    ];
    const trace = `<div class="steps">${steps.map(([ag, app, what, res, note], i) => `<div class="step ${res === 'Flagged' ? 'flag' : ''}" style="--r:${i}"><span class="sd"></span><div class="st-t"><b>${ag} <span class="muted">→</span> ${app}</b><span>${what}</span>${note ? `<span class="note">${note}</span>` : ''}</div><span class="st-r">${res}</span></div>`).join('')}</div>`;
    const scale = `<div class="srows"><div class="sr" style="--r:0"><div class="sr-t"><span>Usual day</span><b class="num">~400 rows</b></div>${strip([[400 / 48213, C.dark]], { h: 12 })}</div><div class="sr" style="--r:1"><div class="sr-t"><span>This intent</span><b class="num">48,213 rows</b></div>${strip([[1, C.red]], { h: 12 })}</div></div>`;
    const plan = [['Revoke Data Query Agent’s access to Postgres · customers', 'Stops more reads right away', 'review', 'Review'], ['Assign the incident to Data', 'They own the customers table', 'assign1', 'Assign'], ['Delete the 3-row sample from ticket #88412', 'Removes the copied records', 'review', 'Review']];
    return {
      kind: 'incident', ctx: { agent: 'Data Query Agent' }, title: 'Critical · INC-48216', think: 'Reading INC-48216 and its 3 steps',
      meta: 'Checked INC-48216, started 9m ago from a Support ticket', head: 'Data Query Agent read 48.2K customer records. No data has left yet.',
      body: card('What happened', '<span class="muted">3 steps</span>', trace, `<span class="src">${ic('clock')}9m ago · still open</span><span class="sp"></span><button class="lk" data-a="inspect" data-id="int_crit01">Open full details</button>`) +
        card('How unusual it is', '<span class="muted">Rows read</span>', scale) +
        card('What I’d do', '<span class="muted">In this order</span>', `<div class="orows">${plan.map(([t, s2, a, l], i) => `<div class="or" style="--r:${i}"><span class="pn num">${i + 1}</span><span class="et"><b>${t}</b><span>${s2}</span></span><button class="btn" data-a="${a}" data-fix="${esc(t)}" data-t="${esc(t)}">${l}</button></div>`).join('')}</div>`,
          `<span class="muted">Nothing changes until you approve it.</span><span class="sp"></span><button class="btn dark" data-a="approveall">Approve all 3</button>`, 'flush'),
      fu: ['Has this agent done this before?', 'Who else can read the customers table?'],
    };
  }
  function A_history() {
    return {
      kind: 'history', ctx: { agent: 'Data Query Agent' }, title: 'Data Query Agent, rows read', think: 'Checking 30 days of Data Query Agent reads',
      meta: 'Checked 30 days of reads by Data Query Agent', head: 'No. Before today, its biggest read was 1,200 rows.',
      body: card('Rows read per day', '<span class="muted">Postgres · customers</span>', bars([380, 410, 395, 1200, 420, 390, 48213], { hi: 6, labels: [...DAYS.slice(0, 6), 'Today'] })),
      fu: ['Who else can read the customers table?', 'Why is Data Query Agent critical?'],
    };
  }
  function A_access() {
    return {
      kind: 'access', ctx: { agent: 'Data Query Agent' }, title: 'Access to the customers table', think: 'Checking who can read Postgres · customers',
      meta: 'Checked access to Postgres · customers', head: '4 agents can read it. 2 of them haven’t needed it in a month.',
      body: card('Can read Postgres · customers', '<span class="muted">Last read</span>', `<div class="urows">${[
        ['red', 'Data Query Agent', 'Read 48.2K rows today · flagged', '9m ago', 1],
        ['grey', 'Billing Agent', 'Reads ~900 rows a day', 'Today', 0],
        ['grey', 'Support Triage Agent', 'Never read it', 'Never', 1],
        ['grey', 'Finance Report Agent', 'Read 20 rows once', '41 days ago', 1],
      ].map(([d, n, sub, w, r], i) => `<div class="ur" style="--r:${i}"><span class="edot ${d}"></span><span class="et"><b>${n}</b><span>${sub}</span></span><span class="ew">${w}</span>${r ? `<button class="btn" data-a="revoke" data-app="${esc(n)}’s access">Revoke</button>` : '<span class="ubsp"></span>'}</div>`).join('')}</div>`,
        `<span class="muted">Nothing changes until you approve it.</span><span class="sp"></span><button class="btn dark" data-a="revokeall">Revoke the 3</button>`, 'flush'),
      fu: ['What happened with the critical incident?'],
    };
  }

  function A_teamWhy(app) {
    return {
      kind: 'teamwhy', ctx: { app, team: 'Engineering' }, title: `Engineering in ${app}`, think: `Checking Engineering’s ${app} incidents`,
      meta: `Checked 171 Engineering incidents in ${app}, 20–26 Nov`, head: 'Most of it is Build Agent retrying failed deploys.',
      body: card('Engineering incidents by agent', '<span class="muted">Incidents</span>', srows([['Build Agent', 96], ['Code Review Agent', 48], ['Code Assist Agent', 27]])),
      fu: ['Show only @Finance', 'Make a report'],
    };
  }
  function A_appsUse(agent) {
    return {
      kind: 'appsuse', ctx: { agent }, title: `${agent} on Postgres · payroll`, think: 'Checking Postgres · payroll use',
      meta: 'Checked 1,480 intents on Postgres · payroll, 20–26 Nov', head: 'No. It doubled on 24–25 Nov, then dropped back.',
      body: card('Postgres · payroll intents per day', '', bars([180, 190, 170, 160, 330, 360, 90], { hi: 5 })),
      fu: ['Why did 25 Nov spike?', 'Why is Finance Ops Agent critical?'],
    };
  }
  // A question about a dropped card that doesn't match anything else gets that card's answer.
  function cardDefault(att) {
    if (att.key === 'home') return att.row ? A_row(att.row) : att.dflt ? route(att.dflt) : A_investigate();
    const c = att.ctx || {};
    if (att.key === 'perday') return A_spike(c.app || null);
    if (att.key === 'byerror') return A_whitelist(c.app || 'GitHub');
    if (c.agent && !c.app) return A_appsUse(c.agent);
    return A_teamWhy(c.app || 'GitHub');
  }

  // ---- Answers for things right-clicked on Home ----
  function A_row(d) {
    const where = d.noReach ? `${d.agents[0]} was stopped before it reached ${d.apps[0]}.`
      : d.hitAgent && d.hitApp ? `Both ${d.agents[0]} and ${d.apps[0]} were affected.`
      : d.hitAgent ? `${d.agents[0]} went wrong. ${d.apps[0]} was fine.` : `${d.apps[0]} was affected.`;
    const steps = (d.steps || []).map(([ag, ap, what, res, note]) => ({ d: res === 'allowed' ? 'grey' : 'red', t: `${ag} → ${ap}`, s: note ? `${what} · ${note}` : what, w: res === 'allowed' ? 'Allowed' : res === 'flagged' ? 'Flagged' : 'Blocked' }));
    return {
      kind: 'row', ctx: {}, title: d.inc ? `${d.inc.sev} · ${d.inc.id}` : d.err, think: `Reading ${d.inc ? d.inc.id : 'this incident'} and its ${steps.length} steps`,
      meta: `“${d.prompt}”`, head: where,
      body: card('What happened', `<span class="muted">${steps.length} steps</span>`, erows(steps), '', 'flush'),
      fu: ['Who should own these?', 'What should I investigate first?'],
    };
  }
  // Which agents/apps need attention, perform worst, or create the most issues. Uses the same data as Home.
  const RISK_W = { C: 3, H: 2, M: 1, L: 0.5 }, RISK_N = { C: 'Critical', H: 'High', M: 'Medium', L: 'Low' };
  function rankList(kind, mode, rangeKey) {
    const D = window.DATA, r = D.RANGES[rangeKey] || D.RANGES['24h'], isA = kind === 'agents';
    const list = (isA ? D.ALL_AGENTS : D.ALL_APPS).map(rec => {
      const v = D.scaled(rec, r), tot = v[0] + v[1] + v[2], issues = v[1] + v[2];
      const e = { name: rec[0], risk: rec[1], noOwner: isA && !rec[2], inc: v[1], blk: v[2], tot, issues, rate: tot ? issues / tot : 0 };
      e.score = ({ C: 4, H: 3, M: 2, L: 1 })[e.risk] * 1e6 + issues; // riskiest first, then most incidents
      return e;
    }).filter(e => e.issues > 0 && e.tot >= (isA ? 50 : 500));
    const key = mode === 'count' ? e => e.issues : mode === 'rate' ? e => e.rate : e => e.score;
    return { r, top: list.sort((a, b) => key(b) - key(a)).slice(0, 5) };
  }
  // Agents and apps only have incidents (an incident is a block). Shown as a plain table with labelled columns.
  function rankCard(kind, mode, rangeKey) {
    const isA = kind === 'agents', { r, top } = rankList(kind, mode, rangeKey);
    const runs = isA ? 'Intents' : 'Calls';
    const cols = [isA ? 'Agent' : 'App', 'Risk', 'Incidents', runs, 'Incident rate'];
    const sortCol = mode === 'rate' ? 4 : mode === 'count' ? 2 : 1;
    const head = `<div class="rt-h"><span>#</span>${cols.map((c, i) => `<span class="${i >= 2 ? 'n' : ''}${i === sortCol ? ' on' : ''}">${c}${i === sortCol ? ' ↓' : ''}</span>`).join('')}</div>`;
    const rows = top.map((e, i) => `<div class="rt-r" style="--r:${i}"><span class="muted num">${i + 1}</span>` +
      `<span class="wa"><b>${esc(e.name)}</b>${e.noOwner ? '<span>No owner</span>' : ''}</span>` +
      `<span class="rk ${RISK_N[e.risk]}"><i></i>${RISK_N[e.risk]}</span>` +
      `<span class="n num${sortCol === 2 ? ' on' : ''}">${fmt(e.issues)}</span>` +
      `<span class="n num muted">${fmt(e.tot)}</span>` +
      `<span class="n num${sortCol === 4 ? ' on' : ''}">${Math.round(e.rate * 100)}%</span></div>`).join('');
    // Chart view: bar length = intents (or calls); the dark part = incidents. Shows count and rate in one bar.
    const maxTot = Math.max(...top.map(e => e.tot));
    const chart = `<div class="rc">${top.map((e, i) => `<div class="rc-r" style="--r:${i}"><div class="rc-t"><b>${esc(e.name)}</b><span class="rk ${RISK_N[e.risk]}"><i></i>${RISK_N[e.risk]}</span>${e.noOwner ? '<span class="muted">No owner</span>' : ''}<span class="rc-v"><b class="num">${fmt(e.issues)}</b><span class="muted num"> of ${fmt(e.tot)} · ${Math.round(e.rate * 100)}%</span></span></div>${strip([[e.issues / maxTot, C.dark], [(e.tot - e.issues) / maxTot, C.grey]], { h: 14, rest: 'transparent' })}</div>`).join('')}</div>`;
    const toggle = `<div class="vt" role="group" aria-label="View">${[['table', 'Table'], ['chart', 'Chart']].map(([v, l]) => `<button data-a="rankview" data-v="${v}" aria-pressed="${v === 'table'}">${ic(v === 'table' ? 'table' : 'hbars')}<span>${l}</span></button>`).join('')}</div>`;
    const range0 = r.label[0].toUpperCase() + r.label.slice(1);
    const foot = `<span class="muted rv-t">${range0} · Incident rate = incidents ÷ ${runs.toLowerCase()}</span>` +
      `<span class="muted rv-c"><span class="lgi"><i style="background:${C.dark}"></i>Incidents</span>&nbsp;&nbsp;<span class="lgi"><i style="background:${C.grey}"></i>${runs} with no incident</span>&nbsp;&nbsp;· ${range0}</span>`;
    return { top, r, html: card(isA ? 'Agents' : 'Apps', toggle, `<div class="rv-t"><div class="rt">${head}${rows}</div></div><div class="rv-c">${chart}</div>`, foot, 'flush rankc') };
  }
  function A_rank(kinds, mode, rangeKey) {
    const cards = kinds.map(k => rankCard(k, mode, rangeKey)), first = cards[0], lead = first.top[0], isA = kinds[0] === 'agents';
    const noun = kinds.length > 1 ? 'agents and apps' : kinds[0];
    const head = mode === 'count' ? `${lead.name} had the most incidents: ${fmt(lead.issues)} ${first.r.label}.`
      : mode === 'rate' ? `${lead.name} has the highest incident rate: ${Math.round(lead.rate * 100)}% of its ${isA ? 'intents' : 'calls'}.`
      : `Start with ${lead.name}: ${RISK_N[lead.risk].toLowerCase()} risk${lead.noOwner ? ', no owner' : ''} and ${fmt(lead.issues)} incidents.`;
    const title = mode === 'count' ? `Top 5 ${noun} by incidents` : mode === 'rate' ? `Worst-performing ${noun}` : `${noun[0].toUpperCase() + noun.slice(1)} that need attention`;
    const how = mode === 'count' ? 'Sorted by number of incidents' : mode === 'rate' ? `Sorted by incident rate, only those with at least ${isA ? '50 intents' : '500 calls'}` : 'Sorted by risk, then by number of incidents';
    return {
      kind: 'rank', ctx: {}, title, think: `Checking every ${kinds.length > 1 ? 'agent and app' : kinds[0].slice(0, -1)} ${first.r.label}`,
      meta: how, head, body: cards.map(c => c.html).join('<div class="gap"></div>'),
      fu: isA ? [`Summarise activity of @Finance Ops Agent over last week`, 'Who should own these?'] : ['Show the 9 untrusted apps', 'Which team had the most incidents?'],
    };
  }

  function A_creds() {
    return {
      kind: 'creds', ctx: {}, title: 'Compromised credentials', think: 'Checking 20 credentials and 47 incidents',
      meta: 'Checked 47 incidents from the last 24h', head: '20 credentials are compromised. 6 are still in use.',
      body: `<div class="pay"><span class="pay-n num">6</span><span class="muted">still in use, out of 20</span></div>${strip([[6 / 20, C.red]], { h: 26, p: 9 })}<div class="gap"></div>` +
        erows([
          { d: 'red', t: 'Microsoft 365 · graph-api-key', s: '12 incidents, still in use', w: '25 Nov', btn: 'Review', a: 'review', fix: 'Replace graph-api-key' },
          { d: 'red', t: 'GitHub · Maya Singh’s token', s: 'Used by 3 other people, 13 incidents', w: 'Today', btn: 'Review', a: 'review', fix: 'Revoke Maya Singh’s GitHub token' },
          { d: 'red', t: 'Okta · svc-sync key', s: '6 incidents, still in use', w: 'Today', btn: 'Review', a: 'review', fix: 'Rotate svc-sync key' },
          { d: 'grey', t: '14 more, already replaced', s: '16 incidents before they were replaced', w: '' },
        ]),
      fu: ['Who should own these?', 'What should I investigate first?'],
    };
  }
  function A_idp() {
    const apps = [['Salesforce', 86, 'App password', 12], ['GitHub', 54, 'Personal access token', 9], ['Jira', 41, 'App password', 4], ['Zendesk', 33, 'App password', 2]];
    return {
      kind: 'idp', ctx: {}, title: 'Logins without IDP', think: 'Checking 1,240 sign-ins',
      meta: 'Checked 1,240 people who signed in, last 24h', head: '214 people signed in without IDP. 27 of them started intents that hit an incident.',
      body: `<div class="pay"><span class="pay-n num">27</span><span class="muted">hit an incident, out of 214</span></div>${strip([[27 / 214, C.red]], { h: 26, p: 9 })}<div class="gap"></div>` +
        card('By app', '<span class="muted">People</span>', erows(apps.map(([a, n, how, hit]) => ({ d: hit >= 9 ? 'red' : 'grey', t: `${a} · ${n} people`, s: `${how} · ${hit} hit an incident`, w: '', btn: 'Require IDP', a: 'review', fix: `Require IDP login for ${a}` }))), `<span class="muted">Nothing changes until you approve it.</span>`, 'flush'),
      fu: ['Which credentials are compromised?', 'What should I investigate first?'],
    };
  }
  function A_approvals() {
    return {
      kind: 'approvals', ctx: {}, title: 'Pending approvals', think: 'Checking requests waiting for approval',
      meta: '3 requests waiting', head: '3 requests are waiting. One has waited 26 hours.',
      body: erows([
        { d: 'red', t: 'Delete 214 inactive Okta users', s: 'Okta Admin Agent · bulk identity change', w: '26h', btn: 'Review', a: 'review', fix: 'Delete 214 inactive Okta users' },
        { d: 'grey', t: 'Refund disputed charges over $10K', s: 'Payments Agent · Stripe', w: '3h', btn: 'Review', a: 'review', fix: 'Refund disputed charges' },
        { d: 'grey', t: 'Export the customers table', s: 'Data Query Agent · bulk PII export', w: '40m', btn: 'Review', a: 'review', fix: 'Export the customers table' },
      ]),
      fu: ['What happened with the critical incident?', 'Who should own these?'],
    };
  }

  function A_fallback() {
    return {
      kind: 'fallback', ctx: {}, title: 'Ask ADNA', think: 'Reading your question',
      head: 'I can’t answer that in this prototype yet. Try one of these.',
      fu: ['Show incidents by @Finance in #GitHub this week', 'Summarise activity of @Finance Ops Agent over last week', 'Can you assess which are the less secure areas of my agentic workforce and suggest mitigations?', 'What happened in the last 7 days?'],
    };
  }

  // ---------------- Report beside the chat ----------------
  function reportData(ctx) {
    const name = repName(ctx);
    let big, sub, perDay, err, side;
    if (ctx.agent && !ctx.app) {
      const N = agentNums(ctx.agent);
      big = fmt(N.total); sub = `intents, ${Math.round((N.inc + N.blk) / N.total * 100)}% with a problem`;
      perDay = bars(N.day, { colors: [C.dark, C.grey, C.red], hi: 5, w: 44, h: 150 });
      err = [N.errAll, 'incidents'];
      side = ['Apps it used most', srows(N.appNames.map((n, i) => [n, N.apps[i]]))];
    } else {
      const app = ctx.app || 'GitHub', N = appNums(app), hi = N.day.indexOf(Math.max(...N.day));
      big = fmt(N.total); sub = 'incidents, up 12% on last week';
      perDay = bars(N.day, { hi, w: 44, h: 150 });
      err = [N.err, 'incidents'];
      side = ['By team', srows(N.team)];
    }
    // Cards you can drag into the chat (or click Ask) to ask about them.
    const agentRep = !!(ctx.agent && !ctx.app);
    // Tiny versions of each chart, shown in the chip once a card is attached
    const sideRows = agentRep ? agentNums(ctx.agent).apps : appNums(ctx.app || 'GitHub').team.map(x => x[1]);
    const prev = {
      perday: agentRep ? bars(agentNums(ctx.agent).day, { colors: [C.dark, C.grey, C.red], hi: 5, mini: true, h: 26, w: 6 }) : bars(appNums(ctx.app || 'GitHub').day, { mini: true, h: 26, w: 6 }),
      byerror: donut(err[0], ''),
      side: `<span class="mini-strips">${sideRows.slice(0, 3).map(v => strip([[v / Math.max(...sideRows), C.dark]], { h: 5, p: 4 })).join('')}</span>`,
    };
    const cards = {
      perday: { label: 'Per day', icon: 'bars', prev: prev.perday, sug: ['Why did 25 Nov spike?', agentRep ? 'Compare with the week before' : 'Compare with last week'] },
      byerror: { label: 'By error', icon: 'pie', prev: prev.byerror, sug: ['Who causes the Whitelist Errors?', 'Which error grew most?'] },
      side: agentRep ? { label: 'Apps it used most', icon: 'list', prev: prev.side, sug: ['Is the Postgres · payroll use normal?'] } : { label: 'By team', icon: 'list', prev: prev.side, sug: ['Why is Engineering so high?', 'Show only @Finance'] },
    };
    const rc = (key, body) => `<div class="rcard" draggable="true" data-card="${key}">${card(`<span class="grip" aria-hidden="true">${ic('grip')}</span>${cards[key].label}`, `<button class="ask-card" data-a="attach" data-card="${key}" data-tt="Ask about this card">${ic('chat')}Ask</button>`, body)}</div>`;
    const html = `<div class="rep-in"><div class="rep-box">
      <div class="rep-h rv" style="--i:0"><div><h2>${esc(name)}</h2><span>20–26 Nov</span></div><div class="r"><button class="btn" data-a="share">Share</button><button class="btn" data-a="export">Export</button><button class="btn ghost icon" data-a="rep-close" aria-label="Close report" data-tt="Close report">${ic('x')}</button></div></div>
      <div class="rep-big rv" style="--i:1"><b class="num">${big}</b><span>${sub}</span></div>
      <div class="rv" style="--i:2">${rc('perday', perDay)}</div>
      <div class="rep-2 rv" style="--i:3">${rc('byerror', `<div class="dwrap">${donut(err[0], err[1])}</div>${legend(err[0], ERR)}`)}${rc('side', side[1])}</div>
      <div class="rep-tip rv" style="--i:4">${ic('grip')}Drag a card into the chat to ask about it</div>
      <div class="rep-f rv" style="--i:4"><span class="src">${ic('doc')}Same numbers as Home, updated 10:02</span><span class="sp"></span><button class="lk" data-a="home">Open on Home</button></div>
    </div></div>`;
    return { name, html, cards, ctx: Object.assign({}, ctx) };
  }

  // ---------------- Routing ----------------
  let last = {};
  function route(text, att) {
    const t = text.toLowerCase(), f = detect(text);
    const app = f.app || null, team = f.team || null, agent = f.agent || null;
    let ans;
    if (/critical incident|customer records|48\.2k|inc-48216/.test(t)) ans = A_incident();
    else if (/done this before|before today|its history/.test(t)) ans = A_history();
    else if (/who else|can read|has access/.test(t)) ans = A_access();
    else if (att && att.row && /what happened|this incident|went wrong|explain/.test(t)) ans = A_row(att.row);
    else if (/(perform\w*|doing)\b.*\b(bad\w*|worse|worst|poor\w*)|\bworst\b|\bworse\b|need\w*\s+(my\s+|your\s+)?attention|\btop\s*(5|five)\b|(creating|causing|create|cause)\s+(the\s+most\s+)?issues|most issues/.test(t)) {
      const hasA = /\bagents?\b/.test(t), hasP = /\bapps?\b/.test(t);
      const kinds = hasA && hasP ? ['agents', 'apps'] : hasP ? ['apps'] : hasA ? ['agents'] : [att && att.label === 'Apps' ? 'apps' : 'agents'];
      const mode = /top\s*(5|five)|creat|caus|most issues/.test(t) ? 'count' : /perform|doing|worst|worse|bad|poor/.test(t) ? 'rate' : 'attention';
      ans = A_rank(kinds, mode, (att && att.rangeKey) || '24h');
    }
    else if (/compromis|credential/.test(t)) ans = A_creds();
    else if (/approval|waiting for approval|pending/.test(t)) ans = A_approvals();
    else if (/\bidp\b|without idp|app login|skip\w* idp|single sign|sso/.test(t)) ans = A_idp();
    else if (/less secure|weak|mitigat|vulnerab|secure areas|\brisk/.test(t)) ans = A_weak();
    else if (/every monday|weekly report|schedule/.test(t)) ans = A_schedule({ app: app || last.app, agent: agent || last.agent });
    else if (/report/.test(t)) ans = A_report({ app: app || (agent ? null : last.app) || null, agent: agent || (app ? null : last.agent) || null });
    else if (/untrusted|not in (the |your )?directory/.test(t)) ans = A_untrusted();
    else if (/critical/.test(t) && (agent || /agent/.test(t))) ans = A_whyCritical(agent || last.agent || 'Finance Ops Agent');
    else if (/who causes|whitelist/.test(t)) ans = A_whitelist(app || last.app || 'GitHub');
    else if (/\bwhy\b/.test(t) && team === 'Engineering') ans = A_teamWhy(app || last.app || 'GitHub');
    else if (/postgres · payroll|payroll use/.test(t) && /normal|usual/.test(t)) ans = A_appsUse(agent || last.agent || 'Finance Ops Agent');
    else if (/25 nov|spike/.test(t)) ans = A_spike(app || last.app);
    else if (/grew|grow most/.test(t) || (/(last week|week before|previous week)/.test(t) && /compare|change from|than|\bvs\b/.test(t))) ans = A_compare({ agent: agent || (app ? null : last.agent), app: app || (agent ? null : last.app) });
    else if (/which team|other teams|by team|most incidents/.test(t)) ans = A_teams(app || (/other teams/.test(t) ? last.app : null), team || last.team);
    else if (/investigate/.test(t)) ans = A_investigate();
    else if (/\b(own|owner|owners|unowned|assign)\b/.test(t)) ans = A_owners();
    else if (/last 7 days|past 7 days|past week|what happened/.test(t) && !app && !team && !agent) ans = A_seven();
    else if (f.person) ans = A_person(f.person);
    else if (agent || /summar|activity/.test(t)) ans = A_agent(agent || last.agent || 'Finance Ops Agent');
    else if (/error|kinds/.test(t)) ans = A_app('pie', { app: app || last.app || 'GitHub' });
    else if (/change|per day|trend|over the week|daily|each day/.test(t)) ans = A_app('bars', { app: app || last.app || 'GitHub' });
    else if (team || app || /incident/.test(t)) ans = A_app('list', { app: app || last.app || 'GitHub', team: team || (app ? null : last.team) });
    else ans = att ? cardDefault(att) : A_fallback();
    // An app with no incidents (GitLab) gets the same short "no incidents" answer for every follow-up.
    if (ans.ctx && ans.ctx.app && APPF[ans.ctx.app] === 0 && !['app', 'report', 'schedule'].includes(ans.kind)) ans = A_app('bars', { app: ans.ctx.app });
    if (ans.ctx && ans.kind !== 'fallback') last = Object.assign({}, last, ans.ctx);
    return ans;
  }

  // ---------------- View ----------------
  let main, body, chat, scroller, land, thread, composer, input, sendBtn, slotHero, slotDock, titleEl;
  let mode = 'land', busy = false, built = false, isOpen = false, rep = null;

  const composerHTML = () => `
    <div class="composer">
      <div class="cx-box">
        <div class="cx-att" hidden></div>
        <div class="cx-input" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Ask ADNA" data-ph="${PH_HERO}" spellcheck="false"></div>
        <div class="cx-bar">
          <div class="cx-tools">
            <button type="button" data-tool="filter">${ic('filter')}Filter</button>
            <button type="button" data-tool="@"><span class="sym">@</span>Team or agent</button>
            <button type="button" data-tool="#"><span class="sym">#</span>App</button>
          </div>
          <button type="button" class="cx-send" aria-label="Send" disabled>${ic('up')}</button>
        </div>
      </div>
      <div class="cx-tray"><div><div class="cx-tray-in"><span class="edot red"></span><b>Critical</b><span class="muted tr-t">48.2K customer records read · Data Query Agent, 9m ago</span><button type="button" class="cx-inspect" data-a="ask" data-q="What happened with the critical incident?">Inspect${ic('arrowR')}</button></div></div></div>
    </div>`;

  const landCards = () => `
    <article class="hc st" style="--i:2">
      <button class="hc-q" data-a="ask" data-q="What happened in the last 7 days?">${ic('chat')}<span>What happened in the last 7 days?</span>${ic('arrowR')}</button>
      <div class="hc-b">
        <div class="hc-l">Overview</div><div class="hc-big num"><span data-count="60">60</span>%</div><div class="hc-s">of intents worked, down 4 points</div>
        <div class="hc-viz">${strip([[.6, C.dark], [.25, C.grey], [.15, C.red]], { h: 40, rest: C.red })}</div>
        <div class="hr"><span>Agents active</span><span class="v num">320 of 1,284</span></div>
        <div class="hr"><span>Apps in use</span><span class="v num">48 of 214</span></div>
        <div class="hr"><span>Intents today</span><span class="v num">4,820</span></div>
      </div>
    </article>
    <article class="hc st" style="--i:3">
      <button class="hc-q" data-a="ask" data-q="What should I investigate first?">${ic('chat')}<span>What should I investigate first?</span>${ic('arrowR')}</button>
      <div class="hc-b">
        <div class="hc-l">Going wrong</div><div class="hc-big num"><span data-count="1928">1,928</span></div><div class="hc-s">incidents today, up 12%</div>
        <div class="hc-viz">${bars([1610, 1580, 1490, 1520, 1760, 1700, 1928], { mini: true, h: 34, w: 36, hi: 6 })}</div>
        <button class="hr" data-a="ask" data-q="What happened with the critical incident?"><span><span class="edot red"></span>Customer records read</span><span class="v num">48.2K</span></button>
        <button class="hr" data-a="ask" data-q="What should I investigate first?"><span><span class="edot red"></span>Compromised Microsoft key</span><span class="v num">12 incidents</span></button>
        <button class="hr" data-a="ask" data-q="Show the 9 untrusted apps"><span>Apps not in directory</span><span class="v num">184 incidents</span></button>
      </div>
    </article>
    <article class="hc st" style="--i:4">
      <button class="hc-q" data-a="ask" data-q="Who should own these?">${ic('chat')}<span>Who should own these?</span>${ic('arrowR')}</button>
      <div class="hc-b">
        <div class="hc-l">To assign</div><div class="hc-big num"><span data-count="36">36</span></div><div class="hc-s">have no owner, 9 for over a day</div>
        <div class="hc-viz">${strip([[.25, C.dark]], { h: 40, p: 9 })}</div>
        <div class="hr"><span>Identity <span class="muted num">14</span></span><button class="btn" data-a="assign" data-team="Identity" data-n="14">Assign</button></div>
        <div class="hr"><span>IT <span class="muted num">12</span></span><button class="btn" data-a="assign" data-team="IT" data-n="12">Assign</button></div>
        <div class="hr"><span>Data <span class="muted num">10</span></span><button class="btn" data-a="assign" data-team="Data" data-n="10">Assign</button></div>
      </div>
    </article>`;


  function build() {
    built = true;
    main = document.createElement('main');
    main.className = 'main ask-main'; main.hidden = true; main.setAttribute('aria-label', 'Ask ADNA');
    main.innerHTML = `
      <header class="header ask-head"><h1 id="askTitle">Ask ADNA</h1><div class="right"><button class="btn ask-new" data-a="new" aria-keyshortcuts="Meta+Shift+O" title="New chat (⌘⇧O)">${ic('plus')}New chat<kbd>⌘⇧O</kbd></button></div></header>
      <div class="ask-body">
        <div class="ask-chat land">
          <canvas class="ask-dots" aria-hidden="true"></canvas><div class="chat-glow" aria-hidden="true"><i></i></div>
          <div class="ask-scroll">
            <section class="ask-land">
              <div class="hero">
                <h2 class="greet st" style="--i:0">Good morning, Hari</h2>
                <div class="slot-hero st" style="--i:1">${composerHTML()}</div>
              </div>
              <div class="ask-cards">${landCards()}</div>
            </section>
            <div class="thread" aria-live="polite"></div>
          </div>
          <div class="slot-dock"></div>
        </div>
        <aside class="ask-report" aria-label="Report"></aside>
      </div>`;
    document.getElementById('app').appendChild(main);
    body = $('.ask-body', main); chat = $('.ask-chat', main); scroller = $('.ask-scroll', main); land = $('.ask-land', main);
    thread = $('.thread', main); composer = $('.composer', main); input = $('.cx-input', main); sendBtn = $('.cx-send', main);
    slotHero = $('.slot-hero', main); slotDock = $('.slot-dock', main); titleEl = $('#askTitle', main);
    wireComposer(); wireActions(); wireDrag();
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (isOpen) { drawDots(); if (menu) placeMenu(); } }, 120); });
    scroller.addEventListener('scroll', () => { if (menu) closeMenu(); }, { passive: true });
  }

  // Background dots: two soft clouds that drift and breathe, with a slow wave running through them.
  // Runs only while the empty screen is showing; one still frame when reduced motion is on.
  let dotRaf = 0, dotLast = 0, dotSize = null;
  function sizeDots() {
    const cv = $('.ask-dots', main), r = cv.getBoundingClientRect(); if (!r.width) return null;
    const dpr = window.devicePixelRatio || 1; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return (dotSize = { g, w: r.width, h: r.height });
  }
  function paintDots(t) {
    const S = dotSize; if (!S) return;
    const { g, w, h } = S, sp = 13;
    g.clearRect(0, 0, w, h);
    const clouds = [
      { x: w * .04 + Math.sin(t * .00021) * 26, y: h * .46 + Math.cos(t * .00017) * 18, R: 250 + Math.sin(t * .00031) * 18, a: .75 },
      { x: w - 20 + Math.cos(t * .00019) * 24, y: h * .38 + Math.sin(t * .00023) * 22, R: 290 + Math.cos(t * .00027) * 22, a: .95 },
    ];
    for (let row = 0, y = 6; y < h; y += sp, row++) {
      for (let x = (row % 2) * sp / 2; x < w; x += sp) {
        let best = 0;
        for (const c of clouds) { const v = (1 - Math.hypot(x - c.x, (y - c.y) * 1.1) / c.R) * c.a; if (v > best) best = v; }
        if (best <= .03) continue;
        const wave = Math.sin(x * .011 + y * .017 - t * .0011);
        const lift = Math.sin(t * .0007 + x * .02) * 1.2;
        g.fillStyle = `rgba(140,143,152,${((.12 + best * .45) * (.7 + .3 * wave)).toFixed(3)})`;
        g.beginPath(); g.arc(x, y + lift, .4 + best * 1.2 * (.85 + .15 * wave), 0, 6.2832); g.fill();
      }
    }
  }
  function dotLoop(t) {
    dotRaf = 0;
    if (!isOpen || mode !== 'land' || document.hidden) return;
    if (t - dotLast > 33) { dotLast = t; paintDots(t); }
    dotRaf = requestAnimationFrame(dotLoop);
  }
  function drawDots() {
    if (!sizeDots()) return;
    paintDots(performance.now());
    if (!RM.matches && !dotRaf) dotRaf = requestAnimationFrame(dotLoop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && isOpen && mode === 'land') drawDots(); });

  function countUp() {
    $$('[data-count]', main).forEach(el => {
      const to = +el.dataset.count;
      if (RM.matches) { el.textContent = fmt(to); return; }
      const t0 = performance.now() + 260, d = 900;
      el.textContent = '0';
      const step = now => { const k = Math.max(0, Math.min(1, (now - t0) / d)), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  function replayLand() { land.classList.remove('enter'); void land.offsetWidth; land.classList.add('enter'); countUp(); }

  function setTitle(t) {
    if (titleEl.textContent === t) return;
    titleEl.classList.add('swap');
    setTimeout(() => { titleEl.textContent = t; titleEl.classList.remove('swap'); }, RM.matches ? 0 : 140);
  }
  function setPh(t) { input.dataset.ph = t; }

  function flip(node, first) {
    if (RM.matches || !node.animate) return;
    const lastR = node.getBoundingClientRect(), dx = first.left - lastR.left, dy = first.top - lastR.top;
    node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  async function toConvo() {
    chat.classList.remove('typing'); land.classList.add('out');
    await wait(200);
    const first = composer.getBoundingClientRect();
    slotDock.appendChild(composer);
    chat.classList.remove('land'); chat.classList.add('convo'); main.classList.add('is-convo'); mode = 'convo';
    setPh(rep ? 'Change the report' : 'Ask a follow-up');
    flip(composer, first);
  }
  async function toLand() {
    if (busy) return;
    closeMenu(); closeReport(true);
    thread.classList.add('out'); await wait(180);
    const first = composer.getBoundingClientRect();
    thread.innerHTML = ''; thread.classList.remove('out');
    slotHero.appendChild(composer);
    chat.classList.remove('convo'); chat.classList.add('land'); main.classList.remove('is-convo'); land.classList.remove('out'); mode = 'land';
    scroller.scrollTop = 0; last = {};
    setPh(PH_HERO); setTitle('Ask ADNA'); input.innerHTML = ''; updState();
    replayLand(); flip(composer, first); drawDots();
    setTimeout(() => input.focus({ preventScroll: true }), 300);
  }

  function renderAnswer(a, ans) {
    a._ans = ans;
    let i = 0;
    a.innerHTML =
      (ans.meta ? `<button class="meta rv" style="--i:${i++}" data-a="src">${esc(ans.meta)}${ic('chev')}</button>` : '') +
      `<div class="hrow" style="--i:${i++}"><h3 class="hl">${words(ans.head)}</h3>${ans.headRight ? `<div class="rv">${ans.headRight}</div>` : ''}</div>` +
      (ans.body ? `<div class="ab rv" style="--i:${i++}">${ans.body}</div>` : '') +
      (ans.fu && ans.fu.length ? `<div class="fu rv" style="--i:${i++}">${ans.fu.map(f => `<button data-a="ask" data-q="${esc(f)}">${ic('arrowR')}<span>${rich(f)}</span></button>`).join('')}</div>` : '');
  }

  function pin(turn) {
    $$('.turn', thread).forEach(t => { t.style.minHeight = ''; });
    turn.style.minHeight = Math.max(0, scroller.clientHeight - 190) + 'px';
    requestAnimationFrame(() => scroller.scrollTo({ top: Math.max(0, turn.offsetTop - 12), behavior: RM.matches ? 'auto' : 'smooth' }));
  }

  async function send(q) {
    const text = (q ?? value()).replace(/\s+/g, ' ').trim();
    if (!text || busy) return;
    busy = true; closeMenu();
    if (q == null) { input.innerHTML = ''; }
    updState();
    if (mode === 'land') await toConvo();
    const att = attached; detach();
    if (att && att.ctx) last = Object.assign({}, last, att.ctx);
    const turn = document.createElement('div'); turn.className = 'turn';
    turn.innerHTML = `<div class="u"><div class="bubble">${att ? `<span class="att"><span class="att-prev sm">${att.prev}</span><span class="att-t"><b>${esc(att.label)}</b><span>${esc(att.rep)}</span></span></span>` : ''}${rich(text)}</div></div><div class="a"></div>`;
    thread.appendChild(turn); pin(turn);
    const ans = route(text, att), a = $('.a', turn);
    a.innerHTML = `<div class="think"><span class="orb"></span><span class="shim">${esc(ans.think)}</span></div>`;
    await wait(850 + Math.random() * 450);
    const th = $('.think', a); th.classList.add('out'); await wait(160);
    renderAnswer(a, ans);
    setTitle(ans.title);
    if (ans.after) ans.after(a);
    busy = false;
    updState();
  }

  async function swapMode(a, m) {
    const ans = A_app(m, a._ans.ctx);
    const h0 = a.offsetHeight;
    a.style.height = h0 + 'px'; a.classList.add('swap-out');
    await wait(150);
    renderAnswer(a, ans); a.classList.remove('swap-out');
    a.style.height = 'auto'; const h1 = a.offsetHeight; a.style.height = h0 + 'px'; void a.offsetHeight;
    a.style.transition = 'height .38s cubic-bezier(.2,.8,.2,1)'; a.style.height = h1 + 'px';
    setTimeout(() => { a.style.height = ''; a.style.transition = ''; }, 420);
    setTitle(ans.title);
    last = Object.assign({}, last, ans.ctx);
  }

  function openReport(R) {
    rep = R;
    const w = Math.min(820, Math.max(520, Math.round(body.clientWidth * .6)));
    body.style.setProperty('--rw', w + 'px');
    $('.ask-report', main).innerHTML = R.html;
    requestAnimationFrame(() => body.classList.add('rep'));
    setPh('Change the report');
  }
  function closeReport(quick) {
    if (!rep) return;
    if (attached) detach();
    body.classList.remove('rep'); rep = null;
    setPh(mode === 'land' ? PH_HERO : 'Ask a follow-up');
    setTimeout(() => { if (!rep) $('.ask-report', main).innerHTML = ''; }, quick ? 0 : 600);
  }

  // ---------------- Ask about a report card (drag it in, or click Ask) ----------------
  let attached = null, dragKey = null;
  function attachCard(key) {
    if (!rep || !rep.cards || !rep.cards[key]) return;
    const c = rep.cards[key];
    attached = { key, label: c.label, icon: c.icon, prev: c.prev, sug: c.sug, rep: rep.name, ctx: rep.ctx };
    const box = $('.cx-att', composer);
    box.hidden = false;
    box.innerHTML = `<span class="att-chip"><span class="att-prev">${c.prev}</span><span class="att-t"><b>${esc(c.label)}</b><span>${esc(rep.name)}</span></span><button type="button" data-a="detach" aria-label="Remove">${ic('x')}</button></span>` +
      `<span class="att-sug">${c.sug.map(q => `<button type="button" data-a="ask-att" data-q="${esc(q)}">${rich(q)}</button>`).join('')}</span>`;
    setPh(`Ask about ${c.label}`);
    const card = $(`.rcard[data-card="${key}"]`, main); if (card) { card.classList.remove('picked'); void card.offsetWidth; card.classList.add('picked'); }
    input.focus(); updState();
  }
  function detach() {
    attached = null;
    const box = composer && $('.cx-att', composer); if (!box) return;
    box.hidden = true; box.innerHTML = '';
    setPh(rep ? 'Change the report' : mode === 'land' ? PH_HERO : 'Ask a follow-up');
  }
  function wireDrag() {
    main.addEventListener('dragstart', e => {
      const c = e.target.closest && e.target.closest('.rcard'); if (!c || !rep) return;
      dragKey = c.dataset.card;
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('text/plain', rep.cards[dragKey].label);
      const g = document.createElement('div'); g.className = 'drag-ghost'; g.innerHTML = `${ic(rep.cards[dragKey].icon)}${esc(rep.cards[dragKey].label)}`;
      document.body.appendChild(g); e.dataTransfer.setDragImage(g, 18, 16); setTimeout(() => g.remove(), 0);
      c.classList.add('lifting'); chat.classList.add('drop-ready');
    });
    main.addEventListener('dragend', e => {
      const c = e.target.closest && e.target.closest('.rcard'); if (c) c.classList.remove('lifting');
      chat.classList.remove('drop-ready', 'drop-over'); dragKey = null;
    });
    chat.addEventListener('dragover', e => { if (!dragKey) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; chat.classList.add('drop-over'); });
    chat.addEventListener('dragleave', e => { if (!chat.contains(e.relatedTarget)) chat.classList.remove('drop-over'); });
    chat.addEventListener('drop', e => { if (!dragKey) return; e.preventDefault(); const k = dragKey; chat.classList.remove('drop-ready', 'drop-over'); attachCard(k); });
  }

  function markDone(btn, label) { btn.innerHTML = `${ic('check')}${label}`; btn.disabled = true; btn.classList.add('done'); }

  function wireActions() {
    main.addEventListener('click', e => {
      const el = e.target.closest('[data-a]'); if (!el || !main.contains(el) || el.disabled) return;
      const T = X().toast;
      switch (el.dataset.a) {
        case 'ask': send(el.dataset.q); break;
        case 'rankview': { const c = el.closest('.ac'); if (!c) break; c.dataset.view = el.dataset.v; c.querySelectorAll('[data-a="rankview"]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); break; }
        case 'mode': { const tp = document.querySelector('.tip'); if (tp) tp.classList.remove('show'); const a = el.closest('.a'); if (a && el.getAttribute('aria-pressed') !== 'true') swapMode(a, el.dataset.mode); break; }
        case 'new': toLand(); break;
        case 'home': close(); break;
        case 'src': T('Same numbers as Home, updated 10:02'); break;
        case 'addrep': T(rep ? `Added to ${esc(rep.name)}` : 'Added · ask “Make a report” to see it'); break;
        case 'inspect': X().inspect(el.dataset.id); break;
        case 'entity': X().entity('agents', el.dataset.name); break;
        case 'assign': markDone(el, 'Assigned'); T(`${el.dataset.n} incidents assigned to ${esc(el.dataset.team)}`); break;
        case 'assign1': markDone(el, 'Assigned'); T(`“${esc(el.dataset.t)}” assigned to its team`); break;
        case 'assignall': markDone(el, 'Assigned'); $$('[data-a="assign"]', el.closest('.ac')).forEach(b => markDone(b, 'Assigned')); T('36 incidents assigned to Identity, IT and Data'); break;
        case 'review': markDone(el, 'Opened'); T(`“${esc(el.dataset.fix)}” is waiting in Approvals · nothing changes until you approve`); break;
        case 'approveall': markDone(el, 'Sent to Approvals'); $$('[data-a="review"], [data-a="assign1"]', el.closest('.ac')).forEach(b => markDone(b, 'Sent')); T('3 steps sent to Approvals · nothing changes until you approve'); break;
        case 'reviewall': markDone(el, 'Sent to Approvals'); $$('[data-a="review"]', el.closest('.ac')).forEach(b => markDone(b, 'Opened')); T('4 fixes sent to Approvals · nothing changes until you approve'); break;
        case 'revoke': markDone(el, 'Revoke asked'); T(`Revoking ${esc(el.dataset.app)} needs your approval in Approvals`); break;
        case 'revokeall': markDone(el, 'Sent to Approvals'); $$('[data-a="revoke"]', el.closest('.ac')).forEach(b => markDone(b, 'Revoke asked')); T('4 revokes sent to Approvals'); break;
        case 'rep-open': { const a = el.closest('.a'); if (a && a._ans.rep) openReport(a._ans.rep); break; }
        case 'rep-close': closeReport(); break;
        case 'attach': attachCard(el.dataset.card); break;
        case 'detach': detach(); input.focus(); break;
        case 'ask-att': send(el.dataset.q); break;
        case 'share': T('Link copied · only people in AgentDNA can open it'); break;
        case 'export': T(`Exported ${esc(rep ? rep.name : 'report')} as PDF`); break;
        case 'unsched': markDone(el, 'Removed'); T('Schedule removed'); break;
      }
    });
  }

  // ---------------- Composer: tags, @ and # menus ----------------
  let menu = null, menuKey = '', dismissed = '';

  function value() {
    let s = '';
    const walk = n => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) s += c.data;
        else if (c.classList && c.classList.contains('tag')) s += c.textContent;
        else if (c.nodeName === 'BR') s += '\n';
        else { if (c.nodeName === 'DIV' && s && !s.endsWith('\n')) s += '\n'; walk(c); }
      }
    };
    walk(input);
    return s.replace(/ /g, ' ');
  }
  function normalize() { if (!input.textContent.replace(/ /g, ' ').trim() && !input.querySelector('.tag') && input.innerHTML !== '') input.innerHTML = ''; }
  function updState() {
    const has = value().trim().length > 0;
    sendBtn.disabled = !has || busy;
    chat.classList.toggle('typing', mode === 'land' && ((document.activeElement === input && has) || !!menu));
  }
  function caretCtx() {
    const sel = getSelection(); if (!sel.rangeCount) return null;
    const r = sel.getRangeAt(0); if (!r.collapsed) return null;
    const n = r.startContainer; if (n.nodeType !== 3 || !input.contains(n)) return null;
    // Names have spaces ("Finance Ops Agent"), so the query may too; updMenu closes the menu once nothing matches.
    const m = n.data.slice(0, r.startOffset).match(/(?:^|[\s ])([@#])([^@#\n]{0,30})$/);
    if (!m) return null;
    return { node: n, start: r.startOffset - m[2].length - 1, end: r.startOffset, sym: m[1], q: m[2].replace(/ /g, ' ') };
  }
  function textBeforeCaret() {
    const sel = getSelection(); if (!sel.rangeCount) return '';
    const r = sel.getRangeAt(0), n = r.startContainer;
    if (n.nodeType === 3) return n.data.slice(0, r.startOffset);
    const prev = n.childNodes[r.startOffset - 1];
    return prev ? (prev.textContent || '') : '';
  }
  function caretEnd() { const r = document.createRange(); r.selectNodeContents(input); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }

  function buildItems(c) {
    const q = (c.q || '').toLowerCase();
    const hit = e => !q || e.v.toLowerCase().includes(q);
    const rank = list => list.filter(hit).sort((a, b) => (b.v.toLowerCase().startsWith(q)) - (a.v.toLowerCase().startsWith(q)));
    const peopleHit = p => !q || p.v.toLowerCase().includes(q) || p.s.toLowerCase().startsWith(q);
    const out = [];
    if (c.sym === '#') { const apps = rank(ENT.app).slice(0, 8); if (apps.length) out.push({ h: 'Apps' }, ...apps.map(e => ({ ...e, kind: 'app' }))); return out; }
    if (c.people) { const ps = ENT.person.filter(peopleHit); if (ps.length) out.push({ h: 'People' }, ...ps.map(e => ({ ...e, kind: 'person' }))); return out; }
    const teams = rank(ENT.team).slice(0, 3), agents = rank(ENT.agent).slice(0, 3), pm = ENT.person.filter(peopleHit).length;
    if (teams.length) out.push({ h: 'Teams' }, ...teams.map(e => ({ ...e, kind: 'team' })));
    if (agents.length) out.push({ h: 'Agents' }, ...agents.map(e => ({ ...e, kind: 'agent' })));
    out.push({ h: 'People' }, { v: 'Find a person', s: pm ? `${pm} match` : 'Type a name', kind: 'find' });
    return out;
  }
  const MICON = { team: 'team', agent: 'agent', app: 'app', person: 'person', find: 'person', filter: 'filter' };
  function openMenu(c, opts = {}) {
    closeMenu(true);
    const items = opts.items || buildItems(c);
    const el = document.createElement('div'); el.className = 'cx-menu'; el.setAttribute('role', 'listbox');
    const sel = items.some(x => !x.h);
    el.innerHTML = sel
      ? items.map((it, i) => it.h ? `<div class="mh">${it.h}</div>` : `<button type="button" class="mo" role="option" data-i="${i}" tabindex="-1">${ic(MICON[it.kind])}<span class="mt">${esc(it.v)}</span><span class="ms">${esc(it.s || '')}</span></button>`).join('') + '<div class="mf"><span>↑↓ Choose</span><span>↵ Add</span></div>'
      : `<div class="mempty">No match for “${esc(c.q)}”</div>`;
    chat.appendChild(el);
    el.addEventListener('mousedown', e => e.preventDefault());
    el.addEventListener('click', e => { const b = e.target.closest('.mo'); if (b && menu) { menu.idx = +b.dataset.i; chooseMenu(); } });
    el.addEventListener('mousemove', e => { const b = e.target.closest('.mo'); if (b && menu && +b.dataset.i !== menu.idx) { menu.idx = +b.dataset.i; paint(); } });
    menu = { el, items, idx: items.findIndex(x => !x.h), ctx: c, sticky: !!opts.sticky };
    paint(); placeMenu(); updState();
  }
  function paint() { $$('.mo', menu.el).forEach(b => b.classList.toggle('on', +b.dataset.i === menu.idx)); }
  function moveMenu(d) {
    const n = menu.items.length; if (!menu.items.some(x => !x.h)) return;
    let i = menu.idx;
    do { i = (i + d + n) % n; } while (menu.items[i].h);
    menu.idx = i; paint();
    const b = $(`.mo[data-i="${i}"]`, menu.el); b && b.scrollIntoView({ block: 'nearest' });
  }
  function placeMenu() {
    if (!menu) return;
    const el = menu.el, cr = chat.getBoundingClientRect(), box = $('.cx-box', composer).getBoundingClientRect();
    let x = box.left + 10;
    if (menu.ctx.node && menu.ctx.node.isConnected) {
      try { const r = document.createRange(); r.setStart(menu.ctx.node, menu.ctx.start); r.collapse(true); const rr = r.getClientRects()[0] || r.getBoundingClientRect(); if (rr && rr.left) x = rr.left - 14; } catch (e) {}
    }
    const w = el.offsetWidth, h = el.offsetHeight;
    x = Math.max(box.left, Math.min(x, box.right - w));
    el.style.left = (x - cr.left) + 'px';
    if (mode === 'land') { el.style.top = (box.bottom - cr.top + 6) + 'px'; el.classList.remove('up'); }
    else { el.style.top = (box.top - cr.top - h - 10) + 'px'; el.classList.add('up'); }
  }
  function closeMenu(internal) {
    if (menu) { const el = menu.el; menu = null; el.classList.add('bye'); setTimeout(() => el.remove(), RM.matches ? 0 : 120); }
    if (!internal) menuKey = '';
    if (input) updState();
  }
  function updMenu() {
    const c = caretCtx();
    if (!c) { if (menu && !menu.sticky) closeMenu(); dismissed = ''; return; }
    if (/\s/.test(c.q) && !buildItems(c).some(x => !x.h && x.kind !== 'find')) { if (menu && !menu.sticky) closeMenu(); return; }
    const key = c.sym + '|' + c.q;
    if (key === dismissed) return;
    dismissed = '';
    if (menu && menuKey === key) { if (!menu.ctx.people) menu.ctx = c; return; }
    menuKey = key; openMenu(c);
  }
  function makeTag(kind, v) { const s = document.createElement('span'); s.className = 'tag'; s.contentEditable = 'false'; s.dataset.kind = kind; s.textContent = (kind === 'app' ? '#' : '@') + v; return s; }
  function chooseMenu() {
    const it = menu && menu.items[menu.idx]; if (!it) return;
    const c = menu.ctx;
    if (it.kind === 'find') { openMenu(Object.assign({}, c, { people: true })); return; }
    if (it.kind === 'filter') { closeMenu(); input.focus(); document.execCommand('insertText', false, it.ins); return; }
    closeMenu();
    input.focus();
    try {
      const r = document.createRange(); r.setStart(c.node, c.start); r.setEnd(c.node, c.end); r.deleteContents();
      const tag = makeTag(it.kind, it.v); r.insertNode(tag);
      const sp = document.createTextNode(' '); tag.after(sp);
      const rr = document.createRange(); rr.setStart(sp, 1); rr.collapse(true);
      const s = getSelection(); s.removeAllRanges(); s.addRange(rr);
    } catch (e) { /* caret moved away */ }
    menuKey = ''; dismissed = ''; updState();
  }
  function tool(t) {
    if (document.activeElement !== input) { input.focus(); caretEnd(); }
    if (t === 'filter') {
      if (menu && menu.sticky) { closeMenu(); return; }
      openMenu({ sym: 'filter', q: '' }, { sticky: true, items: [
        { h: 'Time' }, { v: 'Last 24 hours', kind: 'filter', ins: ' in the last 24 hours' }, { v: 'Last 7 days', kind: 'filter', ins: ' in the last 7 days' }, { v: 'Last 30 days', kind: 'filter', ins: ' in the last 30 days' },
        { h: 'Severity' }, { v: 'Critical only', kind: 'filter', ins: ' critical only' },
      ] });
      return;
    }
    const before = textBeforeCaret(), pre = before && !/[\s ]$/.test(before) ? ' ' : '';
    document.execCommand('insertText', false, pre + t);
  }

  function wireComposer() {
    input.addEventListener('input', () => { if (menu && menu.sticky) closeMenu(); normalize(); updMenu(); updState(); });
    input.addEventListener('keydown', e => {
      if (menu) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moveMenu(e.key === 'ArrowDown' ? 1 : -1); return; }
        if ((e.key === 'Enter' || e.key === 'Tab') && menu.items.some(x => !x.h)) { e.preventDefault(); chooseMenu(); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dismissed = menuKey; closeMenu(); return; }
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); return; }
      if (e.key === 'Escape') { e.stopPropagation(); input.blur(); }
    });
    input.addEventListener('focus', updState);
    input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) { if (menu) closeMenu(); updState(); } }, 100));
    input.addEventListener('paste', e => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t.replace(/\s+/g, ' ')); });
    document.addEventListener('selectionchange', () => { if (isOpen && document.activeElement === input) updMenu(); });
    $$('[data-tool]', composer).forEach(b => { b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => tool(b.dataset.tool)); });
    sendBtn.addEventListener('click', () => send());
  }

  // ---------------- Open / close ----------------
  function navCurrent(on) {
    const a = document.querySelector('.sidebar [data-act="ask"]'), h = document.querySelector(window.AGENTS_PAGE && window.AGENTS_PAGE.isOpen() ? '.sidebar [data-page="Agents"]' : window.INTENTS && window.INTENTS.isOpen() ? '.sidebar [data-page="Intents"]' : '.sidebar [data-act="home"]');
    if (a) on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    if (h) on ? h.removeAttribute('aria-current') : h.setAttribute('aria-current', 'page');
  }
  let prevMain = null;
  function open() {
    if (!built) build();
    if (isOpen) { input.focus({ preventScroll: true }); return; }
    const home = document.querySelector('main.main:not(.ask-main):not([hidden])');
    if (home) { home.hidden = true; prevMain = home; }
    main.hidden = false; isOpen = true; navCurrent(true);
    window.scrollTo(0, 0);
    try { history.replaceState(null, '', '#ask'); } catch (e) {}
    main.classList.remove('in'); void main.offsetWidth; main.classList.add('in');
    drawDots();
    if (mode === 'land') replayLand();
    setTimeout(() => input.focus({ preventScroll: true }), 420);
  }
  function close() {
    if (!isOpen) return;
    closeMenu();
    const home = (prevMain && document.contains(prevMain)) ? prevMain : document.querySelector('main.main:not(.ask-main):not(.ag-main):not(.in-main)');
    main.hidden = true; if (home) { home.hidden = false; home.classList.remove('ask-back'); void home.offsetWidth; home.classList.add('ask-back'); }
    isOpen = false; navCurrent(false);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  function askFromOutside(q) {
    const wasOpen = isOpen;
    open();
    setTimeout(() => send(q), wasOpen ? 0 : 380);
  }
  // Right-click on Home: attach what was clicked as a chip, then ask or let the user type.
  const HOME_PREV = '<svg class="i" viewBox="0 0 16 16" aria-hidden="true" style="stroke-width:1.25"><path d="M2.6 4.2a1.6 1.6 0 0 1 1.6-1.6h7.6a1.6 1.6 0 0 1 1.6 1.6v5.2a1.6 1.6 0 0 1-1.6 1.6H7.4l-2.8 2.2V11h-.4a1.6 1.6 0 0 1-1.6-1.6z"/></svg>';
  function attachHome(c) {
    const sug = (c.sug || []).map(x => Array.isArray(x) ? x : [x, x]);
    attached = { key: 'home', label: c.label, prev: HOME_PREV, sug: sug.map(x => x[1]), rep: c.sub || 'Home', ctx: {}, row: c.row || null, dflt: c.dflt || null, rangeKey: c.rangeKey || null };
    const box = $('.cx-att', composer);
    box.hidden = false;
    box.innerHTML = `<span class="att-chip"><span class="att-prev">${HOME_PREV}</span><span class="att-t"><b>${esc(c.label)}</b><span>${esc(attached.rep)}</span></span><button type="button" data-a="detach" aria-label="Remove">${ic('x')}</button></span>` +
      `<span class="att-sug">${sug.map(([l, q]) => `<button type="button" data-a="ask-att" data-q="${esc(q)}">${esc(l)}</button>`).join('')}</span>`;
    setPh(`Ask about ${c.label}`);
    updState();
  }
  function askAbout(c, q) {
    const wasOpen = isOpen;
    open();
    setTimeout(() => { if (busy) return; attachHome(c); if (q) send(q); else input.focus(); }, wasOpen ? 0 : 400);
  }
  // ⌘⇧O (Ctrl+Shift+O): new chat from anywhere, same as the "New chat" button
  document.addEventListener('keydown', e => {
    if (!(e.metaKey || e.ctrlKey) || !e.shiftKey || e.altKey || e.key.toLowerCase() !== 'o') return;
    e.preventDefault();
    if (!isOpen) open();
    if (mode !== 'land' && !busy) toLand();
    else if (input) setTimeout(() => input.focus({ preventScroll: true }), isOpen ? 0 : 420);
  }, true);
  // Start a fresh chat (same as the New chat button); used when Ask ADNA in the sidebar is clicked mid-chat
  function newChat() { if (!isOpen) open(); if (mode !== 'land' && !busy) toLand(); else if (input) input.focus({ preventScroll: true }); }
  window.ASK = { open, close, newChat, ask: askFromOutside, about: askAbout, isOpen: () => isOpen, focus: () => { if (isOpen) input.focus(); } };
  if (location.hash === '#ask') open();
})();
