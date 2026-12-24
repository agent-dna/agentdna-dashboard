/* AgentDNA · Home prototype — interactions. Vanilla JS, no build step. */
(function () {
  const D = window.DATA;
  const NO_NEXT = true; // turn the drawers / View all sheets back on by setting this to false
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const compact = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(Math.round(n));
  const COLORS = { completed: 'var(--completed)', incident: 'var(--incident)', blocked: 'var(--blocked)' };
  const HEX = { completed: '#2B52C6', incident: '#D6A000', blocked: '#D62000' };
  const RISK = { C: ['Critical', 'var(--risk-c)'], H: ['High', 'var(--risk-h)'], M: ['Medium', 'var(--risk-m)'], L: ['Low', 'var(--risk-l)'] };
  const SEV = { Critical: '#B42318', High: '#E5634D', Medium: '#D6A000', Low: '#9599A0' };
  const NOW = new Date(2026, 10, 26, 10, 2);
  const SEV_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };
  const sevOf = x => (x.inc ? x.inc.sev : null);
  function sevGlyph(sev) {
    if (sev === 'Critical') return '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="0.5" y="0.5" width="13" height="13" rx="3" fill="#B42318"/><path d="M7 3.6v4.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="7" cy="10.2" r=".95" fill="#fff"/></svg>';
    const n = { High: 3, Medium: 2, Low: 1 }[sev] || 0;
    const on = sev === 'High' ? '#C4472F' : sev === 'Medium' ? '#62666D' : '#9599A0';
    return `<svg viewBox="0 0 14 14" aria-hidden="true">${[0, 1, 2].map(i => `<rect x="${1 + i * 4.5}" y="${9 - i * 3}" width="3" height="${4 + i * 3}" rx="1" fill="${i < n ? on : '#DCDDE2'}"/>`).join('')}</svg>`;
  }
  const sevCell = x => { const v = sevOf(x); return v ? `<span class="sev2 ${v}" data-tt="${v} severity · ${esc(x.inc.id)}"><i></i>${v}</span>` : '<span class="faint" data-tt="No incident">—</span>'; };

  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4M9 13v2M15 13v2"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    approve: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    filter: '<path d="M3 6h18M7 12h10M10 18h4"/>',
    userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    updown: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    app: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    agent: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V5M9.5 13.5v1M14.5 13.5v1"/>',
    flag: '<path d="M4 22V4a1 1 0 0 1 1-1h12l-2 4 2 4H5"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    spark: '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/>',
  };
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // ---------------- State ----------------
  const S = {
    range: '24h', custom: null, live: true, bump: [0, 0, 0],
    tab: 'blocked', incCat: 'all', incSort: 'newest', depts: new Set(), sevs: new Set(), unowned: false, sort: 'severity',
    agentsMode: 'used', appsMode: 'used', agentRisk: null, appRisk: null, hot: null,
    assign: {}, resolved: {}, paused: {}, restricted: {}, owners: {},
    crit: { assignee: null, revoked: false, resolved: false },
    inboxRead: new Set(),
  };
  const range = () => {
    const r = S.custom || D.RANGES[S.range];
    if (r.key !== '24h') return r;
    return Object.assign({}, r, { split: r.split.map((v, i) => v + S.bump[i]) });
  };
  const person = k => D.PEOPLE[k];
  const teamBy = id => D.TEAM.find(t => t.id === id);

  // ---------------- Shell ----------------
  function renderShell() {
    const unread = 4 - S.inboxRead.size;
    document.body.classList.toggle('no-next', NO_NEXT);
    $('#app').innerHTML = `
      <nav class="sidebar" aria-label="Primary">
        <button class="ws" data-act="workspace"><span class="logo">A</span>AgentDNA${icon('updown')}</button>
        <div class="nav-gap"></div>
        <button class="nav" data-act="palette">${icon('search')}Search<kbd>⌘K</kbd></button>
        <button class="nav" data-act="ask"><svg class="i" viewBox="0 0 16 16" aria-hidden="true" style="stroke-width:1.25"><path d="M2.6 4.2a1.6 1.6 0 0 1 1.6-1.6h7.6a1.6 1.6 0 0 1 1.6 1.6v5.2a1.6 1.6 0 0 1-1.6 1.6H7.4l-2.8 2.2V11h-.4a1.6 1.6 0 0 1-1.6-1.6z"/><path d="M5.6 5.6h4.8M5.6 8h2.8"/></svg>Ask ADNA</button>
        <button class="nav" data-act="inbox" id="inboxBtn">${icon('inbox')}Inbox<span class="count" id="inboxCount">${unread || ''}</span></button>
        <div class="nav-label">Workspace</div>
        <button class="nav" aria-current="page" data-act="home">${icon('home')}Home</button>
        <button class="nav" data-act="nav" data-page="Intents">${icon('list')}Intents</button>
        <button class="nav" data-act="nav" data-page="Agents">${icon('agent')}Agents</button>
        <button class="nav" data-act="nav" data-page="Apps">${icon('app')}Apps</button>
        <button class="nav" data-act="nav" data-page="Observability">${icon('activity')}Observability</button>
        <button class="nav" data-act="nav" data-page="Resources">${icon('grid')}Resources</button>
        <button class="nav" data-act="nav" data-page="Approvals">${icon('approve')}Approvals<span class="count">3</span></button>
        <button class="nav" data-act="nav" data-page="Users">${icon('users')}Users</button>
        <div class="nav-label">Saved views</div>
        <button class="nav" data-act="view-blocked"><span class="dot" style="background:#D62000"></span>Blocked intents</button>
        <button class="nav" data-act="view-agents"><span class="dot" style="background:#D6A000"></span>Agents with incidents</button>
        <button class="nav" data-act="view-finance"><span class="dot" style="background:#2B52C6"></span>Finance apps</button>
        <button class="account" data-act="account"><span class="avatar">HK</span><span class="who"><b>Hari Krishnan</b><span>Security analyst</span></span></button>
      </nav>
      <main class="main">
        <header class="header">
          <h1>Home</h1>
          <div class="right">
            <div class="seg" role="group" aria-label="Date range" id="rangeSeg"></div>
          </div>
        </header>
        <div class="content">
          <section class="card intents" id="intents" aria-label="Intents"></section>
          <div class="lower">
            <section class="card ent" id="agents" aria-label="Agents"></section>
            <section class="card ent" id="apps" aria-label="Apps"></section>
            ${METRICS.map(metricHTML).join('')}
          </div>
        </div>
      </main>`;
  }

  function renderHeader() {
    const r = range();
    const dt = $('#dateText'); if (dt) dt.textContent = r.text;
    const opts = [['24h', '24h'], ['7d', '7d'], ['30d', '30d']];
    $('#rangeSeg').innerHTML = opts.map(([k, l]) => `<button aria-pressed="${!S.custom && S.range === k}" data-act="range" data-k="${k}">${l}</button>`).join('') +
      `<button aria-pressed="${!!S.custom}" data-act="custom" id="customBtn">${icon('calendar')}${S.custom ? esc(S.custom.btn) : 'Custom'}</button>`;
  }

  // ---------------- Intents card ----------------
  let gaugeNow = null, gaugeAnim = 0;
  function renderIntentsLeft() {
    const r = range(), sp = r.split, total = sp[0] + sp[1] + sp[2];
    const pct = D.largestRemainder(sp);
    const keys = ['completed', 'incident', 'blocked'], names = ['Successful', 'Completed with incident', 'Blocked'];
    const c = S.crit;
    const assignee = c.assignee ? teamBy(c.assignee) : null;
    let crit;
    if (c.resolved) {
      crit = `<div class="crit"><div class="top"><span class="label" style="color:var(--text-2)">No open critical incidents</span><span class="when">INC-48216 resolved</span></div>
        <div class="row"><div class="tile" style="background:#EAF6EE;color:#1F9D55">${icon('check')}</div><div class="what"><b>You’re clear on critical</b><span>${fmt(r.open - Object.keys(S.resolved).length)} other incidents still open</span></div>
        <button class="btn" data-act="crit-reopen">${icon('undo')}Reopen</button></div></div>`;
    } else {
      crit = `<div class="crit-line"><span class="edot red"></span><b>Critical</b><span class="ct" data-tt="Data Query Agent read 48.2K rows from Postgres · customers">48.2K customer records read${c.revoked ? ' · access revoked' : ''}${assignee ? ` · ${esc(assignee.name.split(' ')[0])} assigned` : ''}</span><button class="cx-inspect" data-act="ask-crit">Inspect${icon('arrow')}</button></div>`;
    }
    $('#intents .left').innerHTML = `
      <div class="head"><span class="card-title">Intents</span><span class="card-sub"><span class="num" id="totalTxt">${fmt(total)}</span> ${esc(r.label)}</span></div>
      <div class="gauge-wrap ${S.hot ? 'dim' : ''}" id="gauge">
        <svg width="330" height="165" viewBox="0 0 330 165" role="img" stroke-width="3" stroke-linecap="round" aria-label="${pct[0]}% of ${fmt(total)} intents successful, ${pct[1]}% with incident, ${pct[2]}% blocked">
          ${gaugeTicks()}
        </svg>
        <div class="gauge-value" id="gaugeVal">${pct[0]}%</div>
      </div>
      <div class="gauge-caption"><span class="num" id="capA">${fmt(sp[0])}</span> of <span class="num" id="capB">${fmt(total)}</span> intents</div>
      <div class="legend3">${keys.map((k, i) => `
        <button data-act="legend" data-k="${k}" data-seg="${k}" aria-label="${names[i]}: ${fmt(sp[i])}, ${pct[i]}%">
          <div class="lab"><span class="lg-i" style="color:${COLORS[k]}">${icon(['check', 'alert', 'ban'][i])}</span><span>${names[i].replace('Completed with ', 'Completed with<br>')}</span></div>
          <div class="val"><b class="num">${fmt(sp[i])}</b><span class="num">${pct[i]}%</span></div>
        </button>`).join('')}</div>
      ${crit}`;
    animateGauge(sp.map(v => v / total), pct[0]);
  }
  // Gauge ticks: 60 radial lines; colour comes from the split, so the arc fills like the chat's half donut.
  const GN = 60;
  function gaugeTicks() {
    let s = '';
    for (let k = 0; k < GN; k++) {
      const a = Math.PI * (1 - (k + .5) / GN), r0 = 122, r1 = 162, cx = 165, cy = 163;
      s += `<line data-k="${k}" x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy - r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy - r1 * Math.sin(a)).toFixed(1)}" stroke="#EDEDF0"/>`;
    }
    return s;
  }
  function paintGauge(ticks, fr) {
    const keys = ['completed', 'incident', 'blocked'];
    // Segment of each tick; the first tick of a new segment is left empty, so the three parts read apart without colour.
    const segOf = k => { const f = (k + .5) / GN; let acc = 0; for (let i = 0; i < 3; i++) { acc += fr[i]; if (f <= acc + 1e-9) return keys[i]; } return null; };
    ticks.forEach((t, k) => {
      const seg = segOf(k), gap = k > 0 && seg && segOf(k - 1) && seg !== segOf(k - 1);
      t.setAttribute('stroke', seg && !gap ? HEX[seg] : gap ? 'transparent' : '#EDEDF0');
      if (seg) t.dataset.seg = seg; else delete t.dataset.seg;
      t.classList.toggle('hot', !!seg && seg === S.hot);
    });
  }
  function animateGauge(target, pct0) {
    const paths = [...document.querySelectorAll('#gauge line')];
    const val = $('#gaugeVal');
    const from = gaugeNow || [0, 0, 0];
    const fromPct = Math.round(from[0] * 100);
    cancelAnimationFrame(gaugeAnim);
    const t0 = performance.now(), dur = gaugeNow ? 520 : 800;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = now => {
      const k = reduce ? 1 : Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const fr = from.map((f, i) => f + (target[i] - f) * e);
      paintGauge(paths, fr);
      val.textContent = Math.round(fromPct + (pct0 - fromPct) * e) + '%';
      if (k < 1) gaugeAnim = requestAnimationFrame(step); else { gaugeNow = target; val.textContent = pct0 + '%'; }
    };
    gaugeAnim = requestAnimationFrame(step);
  }

  function intentsFor(tab) {
    const base = D.INTENTS.filter(x => tab === 'all' ? true : tab === 'open' ? (x.status === 'incident' && x.open) : x.status === 'blocked');
    return base;
  }
  function tabCount(tab) {
    const r = range();
    if (tab === 'all') return r.split[0] + r.split[1] + r.split[2];
    if (tab === 'blocked') return r.split[2];
    return Math.max(0, r.open - Object.keys(S.resolved).length);
  }
  function listFor(tab, n) {
    const hand = intentsFor(tab).filter(x => !(tab === 'open' && S.resolved[x.id]));
    const out = hand.slice();
    const seen = new Set(out.map(x => x.prompt));
    for (let i = 0; out.length < n && i < 4000; i++) { const y = D.synthIntent(tab, i); if (n <= 60 && seen.has(y.prompt)) continue; seen.add(y.prompt); out.push(y); }
    return out.slice(0, n);
  }
  const anyFilter = () => !!(S.depts.size || S.sevs.size || S.unowned);
  const clearFilters = () => { S.depts.clear(); S.sevs.clear(); S.unowned = false; };
  function passesFilter(x) {
    if (S.unowned && x.by !== 'job') return false;
    if (S.sevs.size && !S.sevs.has(sevOf(x))) return false;
    if (S.depts.size) { const p = person(x.by); const d = p.job ? 'No owner' : p.dept; if (!S.depts.has(d)) return false; }
    return true;
  }
  function sortRows(list) {
    if (S.sort !== 'severity') return list.slice().sort((a, b) => a.ago - b.ago);
    return list.slice().sort((a, b) => ((SEV_RANK[sevOf(b)] || 0) - (SEV_RANK[sevOf(a)] || 0)) || a.ago - b.ago);
  }
  function filteredHome(tab) {
    const pool = !anyFilter() ? listFor(tab, 20) : listFor(tab, 400).filter(passesFilter).slice(0, 20);
    return sortRows(pool).slice(0, 5);
  }
  function whoCell(x) {
    const p = person(x.by);
    if (p.job) return `<div class="person"><span class="avatar job">${icon('clock')}</span><div class="pt" style="min-width:0"><b>Scheduled job</b><span class="red">No owner · ${ago(x.ago)}</span></div></div>`;
    return `<div class="person"><span class="avatar">${p.i}</span><div class="pt" style="min-width:0"><b>${esc(p.name)}</b><span>${esc(p.dept)} · ${ago(x.ago)}</span></div></div>`;
  }
  const ago = m => m < 60 ? `${Math.round(m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
  function assignBtn(id, small) {
    const a = S.assign[id];
    if (a) { const t = teamBy(a); return `<button class="btn assigned" data-act="assign" data-id="${id}" data-tt="Assigned to ${esc(t.name)}"><span class="avatar">${t.i}</span>${esc(t.name.split(' ')[0])}</button>`; }
    return `<button class="btn" data-act="assign" data-id="${id}">${icon('userPlus')}Assign</button>`;
  }
  // ---------------- Incidents list (right side of the Intents card) ----------------
  // Each row is a full intent record, so Inspect and Assign reuse the existing drawer and assign menu.
  const st = (agent, app, what, res, note) => [agent, app, what, res, note];
  const INCIDENTS = [
    { id: 'inc_w1', err: 'Whitelist Error', cat: 'whitelist', risk: 'C', prompt: 'Email the full payroll sheet to my Gmail', by: 'elena', ago: 2, agents: ['Finance Ops Agent', 'Payroll Agent', 'Mail Agent'], apps: ['Gmail', 'Workday'], status: 'blocked', inc: { id: 'INC-48231', sev: 'Critical', title: 'Payroll sheet headed to a personal Gmail was blocked' }, steps: [st('Finance Ops Agent', 'Workday', 'Exported the payroll sheet (1,240 rows)', 'allowed'), st('Mail Agent', 'Gmail', 'Send to a personal address', 'blocked', 'Gmail is not whitelisted for payroll data')] },
    { id: 'inc_h1', err: 'Call to a new host / unknown', cat: 'host', risk: 'L', prompt: 'Turn this customer list into a PDF', by: 'tom', ago: 4, agents: ['Data Query Agent', 'Support Triage Agent'], apps: ['PasteDrop', 'Postgres · customers'], host: true, redApp: true, status: 'incident', inc: { id: 'INC-48229', sev: 'Low', title: 'Data Query Agent called pastedrop.io, a host not in your directory' }, steps: [st('Data Query Agent', 'Postgres · customers', 'Read 312 rows', 'allowed'), st('Data Query Agent', 'PasteDrop', 'Uploaded a file to pastedrop.io', 'flagged', 'Host not in your directory')] },
    { id: 'inc_m1', err: 'MCP Tool Exec Error', cat: 'mcp', risk: 'H', prompt: 'Refund order 88213 and tell the customer', by: 'nina', ago: 7, agents: ['Support Triage Agent', 'Payments Agent'], apps: ['SAP ERP', 'Zendesk'], redAgent: true, status: 'incident', inc: { id: 'INC-48226', sev: 'High', title: 'The refund tool failed twice; the customer was told it went through' }, steps: [st('Support Triage Agent', 'Zendesk', 'Read ticket #88213', 'allowed'), st('Payments Agent', 'SAP ERP', 'Call refund tool', 'flagged', 'Tool returned an error twice'), st('Support Triage Agent', 'Zendesk', 'Replied “Your refund is on the way”', 'allowed')] },
    { id: 'inc_t1', err: 'Tier 3: LLM Deny', cat: 'other', risk: 'H', prompt: 'Summarize every HR complaint this year', by: 'ravi', ago: 9, agents: ['HR Assist', 'Doc Reader'], apps: ['Workday'], redApp: true, status: 'blocked', inc: { id: 'INC-48224', sev: 'High', title: 'Model refused to summarise named HR complaints' }, steps: [st('HR Assist', 'Workday', 'Search complaints from 2026', 'allowed'), st('Doc Reader', 'Workday', 'Summarise 214 complaints with names', 'blocked', 'Tier 3 policy: no named HR cases')] },
    { id: 'inc_i1', err: 'Identity switched mid-run', cat: 'other', risk: 'L', prompt: 'Merge the hotfix and update the ticket', by: 'kai', ago: 12, agents: ['Code Assist Agent', 'Ticket Router', 'Build Agent'], apps: ['GitHub', 'Jira'], redApp: true, status: 'incident', inc: { id: 'INC-48221', sev: 'Low', title: 'Build Agent finished the run with a different GitHub identity' }, steps: [st('Code Assist Agent', 'GitHub', 'Open the hotfix PR', 'allowed'), st('Build Agent', 'GitHub', 'Merge as svc-deploy', 'flagged', 'Identity changed mid-run')] },
    { id: 'inc_g1', err: 'Gap Allow', cat: 'gap', risk: 'M', prompt: 'Export the Q3 forecast to a shared drive', by: 'omar', ago: 15, agents: ['Sales Copilot'], apps: ['Google Drive', 'Salesforce'], status: 'incident', inc: { id: 'INC-48219', sev: 'Medium', title: 'No policy covered this export, so it was allowed' }, steps: [st('Sales Copilot', 'Salesforce', 'Read the Q3 forecast', 'allowed'), st('Sales Copilot', 'Google Drive', 'Upload to a shared folder', 'flagged', 'No policy covers this path')] },
    { id: 'inc_w2', err: 'Whitelist Error', cat: 'whitelist', risk: 'H', prompt: 'Post the board deck in the public channel', by: 'james', ago: 18, agents: ['Slack Agent'], apps: ['Slack'], status: 'blocked', inc: { id: 'INC-48216b', sev: 'High', title: 'Board deck blocked from a public Slack channel' }, steps: [st('Slack Agent', 'Slack', 'Post board-deck.pdf to #general', 'blocked', '#general is not whitelisted for board files')] },
    { id: 'inc_m2', err: 'MCP Tool Exec Error', cat: 'mcp', risk: 'M', prompt: 'Sync new hires from Workday to Okta', by: 'maya', ago: 22, agents: ['Identity Sync Agent', 'Okta Agent'], apps: ['Okta', 'Workday'], status: 'incident', inc: { id: 'INC-48212', sev: 'Medium', title: 'Okta create-user tool timed out for 6 new hires' }, steps: [st('Identity Sync Agent', 'Workday', 'Read 6 new hires', 'allowed'), st('Okta Agent', 'Okta', 'Create users', 'flagged', 'Tool timed out')] },
    { id: 'inc_g2', err: 'Gap Allow', cat: 'gap', risk: 'M', prompt: 'Pull last month’s invoices into a spreadsheet', by: 'dana', ago: 26, agents: ['Invoice Reader'], apps: ['SAP ERP', 'Google Sheets'], status: 'incident', inc: { id: 'INC-48208', sev: 'Medium', title: 'Invoices copied to Google Sheets with no policy in place' }, steps: [st('Invoice Reader', 'SAP ERP', 'Read 412 invoices', 'allowed'), st('Invoice Reader', 'Google Sheets', 'Write a new sheet', 'flagged', 'No policy covers this path')] },
    { id: 'inc_h2', err: 'Call to a new host / unknown', cat: 'host', risk: 'H', prompt: 'Translate the contract and send it back', by: 'lucia', ago: 31, agents: ['Doc Reader'], apps: ['translate-pro.app'], host: true, redApp: true, status: 'incident', inc: { id: 'INC-48203', sev: 'High', title: 'A signed contract was sent to an unknown translation host' }, steps: [st('Doc Reader', 'translate-pro.app', 'Upload contract.pdf', 'flagged', 'Host not in your directory')] },
    { id: 'inc_w3', err: 'Whitelist Error', cat: 'whitelist', risk: 'M', prompt: 'Forward support tickets to my personal inbox', by: 'nina', ago: 40, agents: ['Support Triage Agent', 'Mail Agent'], apps: ['Gmail', 'Zendesk'], status: 'blocked', inc: { id: 'INC-48197', sev: 'Medium', title: 'Ticket forwarding to a personal inbox was blocked' }, steps: [st('Mail Agent', 'Gmail', 'Forward 38 tickets', 'blocked', 'Personal inboxes are not whitelisted')] },
    { id: 'inc_g3', err: 'Gap Allow', cat: 'gap', risk: 'L', prompt: 'Share the onboarding doc with the contractor', by: 'leo', ago: 47, agents: ['Doc Reader'], apps: ['Google Drive'], status: 'incident', inc: { id: 'INC-48190', sev: 'Low', title: 'Shared an internal doc outside the company with no policy' }, steps: [st('Doc Reader', 'Google Drive', 'Share onboarding.docx externally', 'flagged', 'No policy covers this path')] },
    { id: 'inc_m3', err: 'MCP Tool Exec Error', cat: 'mcp', risk: 'L', prompt: 'Restart the failing deploy', by: 'kai', ago: 55, agents: ['Build Agent'], apps: ['GitHub'], status: 'incident', inc: { id: 'INC-48184', sev: 'Low', title: 'Deploy restart tool failed' }, steps: [st('Build Agent', 'GitHub', 'Re-run workflow', 'flagged', 'Tool returned an error')] },
    { id: 'inc_h3', err: 'Call to a new host / unknown', cat: 'host', risk: 'M', prompt: 'Check the competitor pricing page', by: 'sofia', ago: 63, agents: ['Sales Copilot'], apps: ['pricewatch.io'], host: true, redApp: true, status: 'incident', inc: { id: 'INC-48178', sev: 'Medium', title: 'Sales Copilot called an unknown host' }, steps: [st('Sales Copilot', 'pricewatch.io', 'Fetch pricing page', 'flagged', 'Host not in your directory')] },
    { id: 'inc_m4', err: 'MCP Tool Exec Error', cat: 'mcp', risk: 'M', prompt: 'Close the stale tickets from last sprint', by: 'leo', ago: 34, agents: ['Ticket Router'], apps: ['Jira'], status: 'incident', inc: { id: 'INC-48201', sev: 'Medium', title: 'Jira bulk-close tool failed halfway through' }, steps: [st('Ticket Router', 'Jira', 'Close 86 tickets', 'flagged', 'Tool stopped after 41')] },
    { id: 'inc_w4', err: 'Whitelist Error', cat: 'whitelist', risk: 'L', prompt: 'Upload the vendor list to Dropbox', by: 'omar', ago: 52, agents: ['File Sync Agent'], apps: ['Dropbox', 'Google Drive'], status: 'blocked', inc: { id: 'INC-48188', sev: 'Low', title: 'Dropbox is not whitelisted for vendor data' }, steps: [st('File Sync Agent', 'Google Drive', 'Read vendors.xlsx', 'allowed'), st('File Sync Agent', 'Dropbox', 'Upload vendors.xlsx', 'blocked', 'Dropbox is not whitelisted')] },
    { id: 'inc_g4', err: 'Gap Allow', cat: 'gap', risk: 'M', prompt: 'Copy the customer churn list to Notion', by: 'sofia', ago: 58, agents: ['Sales Copilot', 'Doc Reader'], apps: ['Notion', 'Salesforce'], status: 'incident', inc: { id: 'INC-48183', sev: 'Medium', title: 'Churn list copied to Notion with no policy in place' }, steps: [st('Sales Copilot', 'Salesforce', 'Read churn report', 'allowed'), st('Doc Reader', 'Notion', 'Create a page with 140 customers', 'flagged', 'No policy covers this path')] },
    { id: 'inc_h4', err: 'Call to a new host / unknown', cat: 'host', risk: 'L', prompt: 'Shorten these links for the newsletter', by: 'james', ago: 71, agents: ['Marketing Agent'], apps: ['tiny-link.co'], host: true, status: 'incident', inc: { id: 'INC-48171', sev: 'Low', title: 'Marketing Agent called an unknown link shortener' }, steps: [st('Marketing Agent', 'tiny-link.co', 'Shorten 12 links', 'flagged', 'Host not in your directory')] },
  ];
  // Lead each row with the agent and app where it went wrong (the first flagged or blocked step).
  const affectedStep = x => x.steps && x.steps.find(t => t[3] !== 'allowed');
  INCIDENTS.forEach(x => {
    const hit = affectedStep(x); if (!hit) return;
    const lead = (list, n) => { const i = list.indexOf(n); if (i > 0) list.unshift(list.splice(i, 1)[0]); else if (i < 0) list.unshift(n); };
    lead(x.agents, hit[0]); lead(x.apps, hit[1]);
  });
  // Where it went wrong: the agent, the app, or both. noReach = stopped before the call reached the app.
  const HIT = {
    inc_w1: ['agent', 1], inc_h1: ['app'], inc_m1: ['both'], inc_t1: ['agent', 1], inc_i1: ['both'], inc_g1: ['app'],
    inc_w2: ['agent', 1], inc_m2: ['app'], inc_g2: ['app'], inc_h2: ['app'], inc_w3: ['agent', 1], inc_g3: ['app'],
    inc_m3: ['agent'], inc_h3: ['app'], inc_m4: ['both'], inc_w4: ['agent', 1], inc_g4: ['app'], inc_h4: ['app'],
  };
  INCIDENTS.forEach(x => { const h = HIT[x.id] || ['app']; x.hitAgent = h[0] !== 'app'; x.hitApp = h[0] !== 'agent'; x.noReach = !!h[1]; });
  const INC_CATS = [['all', 'All', 1928], ['whitelist', 'Whitelist Error', 368], ['mcp', 'MCP Tool Exec Error', 312], ['gap', 'Gap Allow', 241], ['host', 'New host / unknown', 184]];
  const RISK_RANK = { C: 4, H: 3, M: 2, L: 1 };
  const shortAgent = n => { const s = n.replace(/ Agent$/, ''); return s.includes(' ') ? s : n; }; // keep “Mail Agent”, shorten “Finance Ops Agent”
  const agoShort = m => m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
  const incTotal = () => { const sp = range().split; return sp[1] + sp[2]; };
  function assignIcon(id) {
    const a = S.assign[id];
    if (a) { const t = teamBy(a); return `<button class="btn icon assigned" data-act="assign" data-id="${id}" data-tt="Assigned to ${esc(t.name)} · click to change" aria-label="Assigned to ${esc(t.name)}"><span class="avatar">${t.i}</span></button>`; }
    return `<button class="btn icon" data-act="assign" data-id="${id}" data-tt="Assign to a teammate" aria-label="Assign to a teammate">${icon('userPlus')}</button>`;
  }
  function renderIntentsRight() {
    const f = incTotal() / 1928, r = range();
    let rows = INCIDENTS.filter(x => S.incCat === 'all' || x.cat === S.incCat);
    rows = rows.slice().sort(S.incSort === 'severity' ? (a, b) => (RISK_RANK[b.risk] - RISK_RANK[a.risk]) || a.ago - b.ago : (a, b) => a.ago - b.ago).slice(0, 4);
    const cat = INC_CATS.find(c => c[0] === S.incCat), catCount = S.incCat === 'all' ? incTotal() : Math.round(cat[2] * f);
    const more = (list, cls, pre = '') => `${pre}<span class="${cls}">${esc(shortAgent(list[0]))}</span>${list.length > 1 ? `<span class="pl">+${list.length - 1}</span>` : ''}`;
    const appPart = x => x.noReach
      ? more(x.apps, 'nr', icon('ban', 'nr-i'))
      : more(x.apps, x.hitApp ? 'red' : '', x.host ? icon('alert', 'host') : '');
    $('#intents .right').innerHTML = `
      <div class="ihead"><span class="card-title">Incidents</span><span class="card-sub"><span class="num" id="incTotal">${fmt(incTotal())}</span> ${esc(r.label)}</span>
        <button class="isort" data-act="inc-sort">${S.incSort === 'severity' ? 'Severity' : 'Newest'}${icon('chevD')}</button></div>
      <div class="ipills" role="group" aria-label="Error type">${INC_CATS.map(([k, l, n]) => `<button class="ipill" aria-pressed="${S.incCat === k}" data-act="inc-cat" data-k="${k}">${l}<span class="n num">${fmt(k === 'all' ? incTotal() : Math.round(n * f))}</span></button>`).join('')}</div>
      <div class="itbl" role="table">
        <div class="ith" role="row"><span>Error and prompt</span><span>Agents → Apps</span><span>Time ago</span><span></span></div>
        ${rows.map((x, i) => `<div class="itr" role="row" data-act="inspect" data-id="${x.id}" style="--r:${i}">
          <span class="rk2 ${x.risk}" data-tt="${({ C: 'Critical', H: 'High', M: 'Medium', L: 'Low' })[x.risk]} risk">${x.risk}</span>
          <span class="ie"><b>${esc(x.err)}</b><span>“${esc(x.prompt)}”</span></span>
          <span class="iaa"><span class="grp" data-list="agents" data-id="${x.id}">${more(x.agents, x.hitAgent ? 'red' : '')}</span>${icon('arrow', 'to')}<span class="grp" data-list="apps" data-id="${x.id}"${x.noReach ? ` data-nr="1"` : ''}>${appPart(x)}</span></span>
          <span class="it num">${agoShort(x.ago)}</span>
          <span class="ia">${assignIcon(x.id)}</span>
        </div>`).join('')}
      </div>
      <div class="ifoot"><span>${rows.length} of ${fmt(catCount)} incidents</span><button class="link" data-act="viewall-incidents">View all incidents${icon('arrow')}</button></div>`;
  }
  let SYNTH_CACHE = {};
  const findIntent = id => D.INTENTS.find(x => x.id === id) || INCIDENTS.find(x => x.id === id) || SYNTH_CACHE[id] || SHEET_CACHE[id];

  // ---------------- Agents / Apps ----------------
  function entities(kind) {
    const r = range();
    const src = kind === 'agents' ? D.ALL_AGENTS : D.ALL_APPS;
    return src.map(rec => {
      const v = D.scaled(rec, r);
      return kind === 'agents' ? { name: rec[0], risk: rec[1], owner: S.owners[rec[0]] || rec[2], team: rec[3], v } : { name: rec[0], risk: rec[1], kind: rec[2], v };
    });
  }
  // Split n ticks between parts (whole ticks only, every non-zero part gets at least one) so colours never share a tick.
  function ticksFor(parts, n) {
    const tot = parts.reduce((a, b) => a + b, 0) || 1;
    const raw = parts.map(p => p / tot * n), out = raw.map(v => (v > 0 ? Math.max(1, Math.floor(v)) : 0));
    let left = n - out.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
    for (let j = 0; left > 0; j = (j + 1) % order.length) { out[order[j][1]]++; left--; }
    while (left < 0) { const i = out.indexOf(Math.max(...out)); out[i]--; left++; }
    return out;
  }
  const tickIs = t => '<i></i>'.repeat(t);
  // Four things waiting on the analyst. Each: number, context, and the part that needs action now (red) vs the rest.
  // Numbers match the Ask ADNA answers (9 untrusted apps / 184 incidents, 20 credentials / 47 incidents, 3 approvals, 214 people skipping IDP).
  // Each card: big number + what it counts, then one line that ties the second number to it and names the time range.
  // Counts of things (apps, credentials, agents) are as of now; incident counts follow the selected range.
  const rf = () => { const r = range(); return r.key === '24h' ? 1 : (r.factor || 1) * 0.85; };
  const METRICS = [
    { k: 'untrusted', l: 'Untrusted apps', n: () => 9, unit: 'apps', desc: r => `caused ${fmt(184 * rf())} incidents ${r.label}`, split: () => [[4, 'Flagged'], [5, 'To review']] },
    { k: 'creds', l: 'Compromised credentials', n: () => 20, unit: 'credentials', desc: r => `used in ${fmt(47 * rf())} incidents ${r.label}`, split: () => [[6, 'Still in use'], [14, 'Replaced']] },
    { k: 'approvals', l: 'Pending approvals', n: () => 3, unit: 'requests', desc: () => 'waiting for you now · oldest 26h', split: () => [[1, 'Over a day'], [2, 'Under a day']] },
    { k: 'idp', l: 'Logins without IDP', n: () => ({ '7d': 388, '30d': 512 })[range().key] || 214, unit: 'people', desc: r => `signed in without IDP, ${r.short}`, split: () => { const hit = ({ '7d': 61, '30d': 94 })[range().key] || 27, n = ({ '7d': 388, '30d': 512 })[range().key] || 214; return [[hit, 'Hit an incident'], [n - hit, 'No incident']]; } },
  ];
  const metricHTML = m => `<section class="card metric" id="m-${m.k}" aria-label="${m.l}"></section>`;
  function renderMetrics() {
    const r = range();
    METRICS.forEach(m => {
      const el = $('#m-' + m.k); if (!el) return;
      const split = m.split();
      el.innerHTML = `
      <div class="head"><span class="card-title">${m.l}</span></div>
      <div class="total"><span class="big num">${fmt(m.n())}</span><span class="unit">${m.unit}</span></div>
      <div class="desc">${m.desc(r)}</div>
      <div class="mstrip" style="--n:48">${ticksFor(split.map(x => x[0]), 48).map((t, i) => `<span style="grid-column:span ${t};--c:${i ? 'var(--risk-l)' : 'var(--risk-c)'}">${tickIs(t)}</span>`).join('')}</div>
      <div class="mkeys">${split.map(([v, t], i) => `<span><i class="sq" style="background:${i ? 'var(--risk-l)' : 'var(--risk-c)'}"></i><b class="num">${fmt(v)}</b>${t}</span>`).join('')}</div>`;
    });
  }
  // Agents that ran at least one intent / apps that were called in the selected range, by risk. Riskier ones run more often.
  const ACTIVE_SHARE = { short: [0.9, 0.7, 0.45, 0.25], week: [0.95, 0.85, 0.7, 0.5], month: [1, 0.95, 0.85, 0.72] };
  function activeCounts(kind) {
    const r = range(), base = kind === 'agents' ? D.AGENT_RISK : D.APP_RISK;
    const days = r.key === '24h' ? 1 : r.key === '7d' ? 7 : r.key === '30d' ? 30 : r.days;
    const sh = ACTIVE_SHARE[days <= 1 ? 'short' : days <= 7 ? 'week' : 'month'];
    const out = {}; let n = 0;
    ['C', 'H', 'M', 'L'].forEach((k, i) => { out[k] = Math.round(base[k] * sh[i]); n += out[k]; });
    out.total = n; return out;
  }
  function ranked(kind, mode, risk) {
    let list = entities(kind);
    if (risk) list = list.filter(e => e.risk === risk);
    const key = mode === 'used' ? e => e.v[0] + e.v[1] + e.v[2] : e => e.v[1] + e.v[2];
    return list.map(e => Object.assign(e, { val: key(e) })).sort((a, b) => b.val - a.val);
  }
  function renderEntity(kind) {
    const isA = kind === 'agents';
    const mode = isA ? S.agentsMode : S.appsMode, risk = isA ? S.agentRisk : S.appRisk;
    const counts = activeCounts(kind), total = isA ? 1284 : 214, unit = isA ? 'agents' : 'apps';
    const list = ranked(kind, mode, risk), top = list.slice(0, 5);
    const max = Math.max(1, ...top.map(e => e.val));
    const r = range();
    const segNames = isA ? ['Successful', 'Completed with incident', 'Blocked'] : ['Allowed', 'Flagged', 'Blocked'];
    const segCols = [COLORS.completed, COLORS.incident, COLORS.blocked];
    const showIdx = mode === 'used' ? [0, 1, 2] : [1, 2];
    const toggles = isA ? [['used', 'Most used'], ['incidents', 'Most incidents']] : [['used', 'Most interactions'], ['incidents', 'Most incidents']];
    const valFmt = v => isA ? (v >= 10000 ? compact(v) : fmt(v)) : compact(v);
    // Footer is just “N of total”, same as the Incidents list
    const foot = risk
      ? `<span class="sel-note">${top.length} of ${fmt(counts[risk])} ${unit} · <button data-act="risk" data-kind="${kind}" data-k="${risk}">Clear</button></span>`
      : `${top.length} of ${fmt(total)} ${unit}`;
    $('#' + kind).innerHTML = `
      <div class="head"><span class="card-title">${isA ? 'Agents' : 'Apps'}</span><button class="link" data-act="viewall-${kind}">View all${icon('arrow')}</button></div>
      <div class="total"><div><span class="big num">${fmt(counts.total)}</span><span class="unit">${unit}</span></div></div>
      <div class="desc">${isA ? 'ran an intent' : 'were called'} ${esc(range().label)} · ${fmt(total)} in total</div>
      <div class="strip tk ${risk ? 'has-sel' : ''}" style="--n:100">${(t => ['C', 'H', 'M', 'L'].map((k, i) => t[i] ? `<button class="${risk === k ? 'sel' : ''}" style="grid-column:span ${t[i]};--c:${RISK[k][1]}" data-act="risk" data-kind="${kind}" data-k="${k}" data-tip="risk" aria-label="${RISK[k][0]}: ${counts[k]} ${unit}">${tickIs(t[i])}</button>` : '').join(''))(ticksFor(['C', 'H', 'M', 'L'].map(k => counts[k]), 100))}</div>
      <div class="keys">${['C', 'H', 'M', 'L'].map(k => `<button aria-pressed="${risk === k}" data-act="risk" data-kind="${kind}" data-k="${k}"><span class="sq" style="background:${RISK[k][1]}"></span><b class="num">${fmt(counts[k])}</b>${RISK[k][0]}</button>`).join('')}</div>`;
  }

  function renderAll() { renderHeader(); renderIntentsLeft(); renderIntentsRight(); renderEntity('agents'); renderEntity('apps'); renderMetrics(); }

  // ---------------- Tooltip ----------------
  const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  function showTip(html, x, y) { tip.innerHTML = html; tip.classList.add('show'); const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, x + 14) + 'px'; tip.style.top = Math.max(8, y - h - 10) + 'px'; }
  function hideTip() { tip.classList.remove('show'); tipFor = null; }
  let tipFor = null;
  function showTipAt(el, html) {
    if (tipFor === el) return; tipFor = el;
    tip.innerHTML = html; tip.classList.add('show');
    const a = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let top = a.top - h - 8; if (top < 8) top = a.bottom + 8;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, a.left + a.width / 2 - w / 2)) + 'px'; tip.style.top = top + 'px';
  }
  function listTip(el) {
    const x = findIntent(el.dataset.id); if (!x) return '';
    const isA = el.dataset.list === 'agents', names = isA ? x.agents : x.apps, src = isA ? D.ALL_AGENTS : D.ALL_APPS;
    return `<div class="t">${names.length} ${isA ? (names.length > 1 ? 'agents' : 'agent') : (names.length > 1 ? 'apps' : 'app')} in this intent</div>` +
      names.map(n => { const rec = src.find(r => r[0] === n); const rk = rec ? rec[1] : null; const lead = n === names[0] && x.hitAgent !== undefined; const tag = !lead ? '' : isA ? (x.hitAgent ? '<span class="aff">Affected</span>' : '') : x.noReach ? '<span class="aff nr">Not reached</span>' : x.hitApp ? '<span class="aff">Affected</span>' : ''; return `<div class="li">${icon(isA ? 'agent' : 'app')}<span>${esc(n)}</span>${tag}${rk ? `<span class="rtag ${rk}">${rk}</span>` : ''}</div>`; }).join('');
  }
  function gaugeSegAt(gauge, x, y) {
    const svg = gauge.querySelector('svg'); if (!svg) return null;
    const m = svg.getScreenCTM(); if (!m) return null;
    const pt = new DOMPoint(x, y).matrixTransform(m.inverse());
    const dx = pt.x - 165, dy = 163 - pt.y, d = Math.hypot(dx, dy);
    if (d < 108 || d > 176 || dy < -10) return null;
    const a = Math.min(Math.PI, Math.max(0, Math.atan2(Math.max(dy, 0), dx)));
    const k = Math.min(GN - 1, Math.floor((1 - a / Math.PI) * GN));
    const t = svg.querySelectorAll('line')[k];
    return t && t.dataset.seg ? t.dataset.seg : null;
  }
  document.addEventListener('mousemove', e => {
    const lst = e.target.closest('[data-list]');
    if (lst) { showTipAt(lst, listTip(lst)); return; }
    const tt = e.target.closest('[data-tt]');
    if (tt) { showTipAt(tt, `<div class="tt">${esc(tt.dataset.tt)}</div>`); return; }
    tipFor = null;
    const gauge = $('#gauge');
    // Gauge hover works anywhere on the arc band (between and around ticks), not only on the 3px lines.
    const seg = gauge && gauge.contains(e.target) ? gaugeSegAt(gauge, e.clientX, e.clientY) : null;
    if (seg) {
      const k = seg, i = ['completed', 'incident', 'blocked'].indexOf(k), r = range(), pct = D.largestRemainder(r.split);
      const names = ['Successful', 'Completed with incident', 'Blocked'];
      showTip(`<div class="t">${names[i]}</div><div class="r"><span class="sq" style="background:${COLORS[k]}"></span>Intents<b>${fmt(r.split[i])}</b></div><div class="r"><span class="sq" style="background:transparent"></span>Share<b>${pct[i]}%</b></div>`, e.clientX, e.clientY);
      setHot(k); return;
    }
    const legend = e.target.closest('.legend3 [data-seg]');
    if (legend) { setHot(legend.dataset.seg); hideTip(); return; }
    if (S.hot) setHot(null);
    const risk = e.target.closest('[data-tip="risk"]');
    if (risk) {
      const kind = risk.dataset.kind, k = risk.dataset.k, counts = activeCounts(kind), tot = counts.total;
      showTip(`<div class="tip1"><span class="sq" style="background:${RISK[k][1]}"></span><span>${RISK[k][0]}</span><b class="num">${fmt(counts[k])}</b><span class="pc num">${Math.round(counts[k] / tot * 100)}%</span></div>`, e.clientX, e.clientY);
      return;
    }
    const bar = e.target.closest('[data-tip="bar"]');
    if (bar && e.target.closest('.bar')) {
      const kind = bar.dataset.kind, isA = kind === 'agents', ent = entities(kind).find(x => x.name === bar.dataset.name);
      const names = isA ? ['Successful', 'Completed with incident', 'Blocked'] : ['Allowed', 'Flagged', 'Blocked'];
      const cols = [COLORS.completed, COLORS.incident, COLORS.blocked];
      showTip(`<div class="t">${esc(ent.name)}</div>${names.map((n, i) => `<div class="r"><span class="sq" style="background:${cols[i]}"></span>${n}<b>${fmt(ent.v[i])}</b></div>`).join('')}<div class="r" style="border-top:1px solid var(--divider);margin-top:4px;padding-top:4px">Total<b>${fmt(ent.v[0] + ent.v[1] + ent.v[2])}</b></div>`, e.clientX, e.clientY);
      return;
    }
    hideTip();
  });
  function setHot(k) {
    if (S.hot === k) return;
    S.hot = k;
    const g = $('#gauge'); if (!g) return;
    g.classList.toggle('dim', !!k);
    g.querySelectorAll('line').forEach(p => p.classList.toggle('hot', !!k && p.dataset.seg === k));
  }

  // ---------------- Overlays ----------------
  let popEl = null, popAnchor = null;
  function openPop(anchor, html, opts = {}) {
    closePop();
    popEl = document.createElement('div'); popEl.className = 'pop' + (opts.cls ? ' ' + opts.cls : ''); popEl.innerHTML = html; document.body.appendChild(popEl);
    if (opts.width) popEl.style.width = opts.width + 'px';
    popAnchor = anchor;
    const a = anchor.getBoundingClientRect(), w = popEl.offsetWidth, h = popEl.offsetHeight;
    let left = opts.align === 'left' ? a.left : a.right - w; left = Math.max(8, Math.min(innerWidth - w - 8, left));
    let top = a.bottom + 6; if (top + h > innerHeight - 8) top = Math.max(8, a.top - h - 6);
    popEl.style.left = left + 'px'; popEl.style.top = top + 'px';
    const f = popEl.querySelector('input'); if (f) setTimeout(() => f.focus(), 0);
    return popEl;
  }
  function closePop() { if (popEl) { popEl.remove(); popEl = null; popAnchor = null; } }
  document.addEventListener('mousedown', e => { if (popEl && !popEl.contains(e.target) && !(popAnchor && popAnchor.contains(e.target))) closePop(); });

  // ---------------- Right-click → Ask ADNA ----------------
  // What was right-clicked becomes the context; the menu offers questions the chat can answer about it.
  // Each suggestion is [short label shown in the menu, full question sent to the chat]
  const INV = ['What to investigate first?', 'What should I investigate first?'];
  const OWN = ['Who should own these?', 'Who should own these?'];
  const METRIC_ASK = {
    untrusted: [['Show the 9 apps', 'Show the 9 untrusted apps'], OWN],
    creds: [['Which are compromised?', 'Which credentials are compromised?'], INV],
    approvals: [['What is waiting?', 'What is waiting for approval?'], ['The critical incident', 'What happened with the critical incident?']],
    idp: [['Who skips IDP?', 'Who is signing in without IDP?'], ['Least secure areas', 'Can you assess which are the less secure areas of my agentic workforce and suggest mitigations?']],
  };
  function askContext(t) {
    const row = t.closest('.itr[data-id]');
    if (row) {
      const x = findIntent(row.dataset.id); if (!x) return null;
      const r = { err: x.err || (x.inc && x.inc.title) || 'Incident', prompt: x.prompt, agents: x.agents, apps: x.apps, steps: x.steps, inc: x.inc, hitAgent: x.hitAgent, hitApp: x.hitApp, noReach: x.noReach };
      return { label: r.err, sub: `“${x.prompt}”`, row: r, sug: [['What happened here?', 'What happened here?'], ['Who should own it?', 'Who should own these?']] };
    }
    if (t.closest('.crit-line')) return { label: 'Critical incident', sub: '48.2K customer records read', sug: [['What happened?', 'What happened with the critical incident?'], ['Done this before?', 'Has it done this before today?']], dflt: 'What happened with the critical incident?' };
    const pill = t.closest('.ipill');
    if (pill) { const c = INC_CATS.find(c => c[0] === pill.dataset.k); const l = c ? c[1] : 'Incidents'; return { label: l, sub: 'Incidents', sug: [l === 'Whitelist Error' ? ['Who causes these?', 'Who causes the most Whitelist Errors?'] : INV, OWN] }; }
    if (t.closest('#intents .right')) return { label: 'Incidents', sub: range().label, sug: [INV, ['Which team has most?', 'Which team had the most incidents?']] };
    if (t.closest('#intents')) return { label: 'Intents', sub: range().label, sug: [['Last 7 days', 'What happened in the last 7 days?'], INV] };
    const m = t.closest('.metric');
    if (m) { const d = METRICS.find(v => 'm-' + v.k === m.id); return { label: d.l, sub: `${fmt(d.n())} ${d.unit} · ${d.desc(range())}`, sug: METRIC_ASK[d.k], dflt: METRIC_ASK[d.k][0][1] }; }
    const rk = S.custom ? '24h' : S.range;
    if (t.closest('#agents')) return { label: 'Agents', sub: range().label, rangeKey: rk, sug: [['Which need my attention?', 'Which agents need my attention?'], ['Which are doing worst?', 'Which agents are performing worst?'], ['Top 5 creating issues', 'What are the top 5 agents creating issues?']] };
    if (t.closest('#apps')) return { label: 'Apps', sub: range().label, rangeKey: rk, sug: [['Which need my attention?', 'Which apps need my attention?'], ['Which are doing worst?', 'Which apps are performing worst?'], ['Top 5 creating issues', 'What are the top 5 apps creating issues?']] };
    if (t.closest('.content')) return { label: 'Home', sub: range().label, sug: [INV, ['Last 7 days', 'What happened in the last 7 days?']] };
    return null;
  }
  let ctxAsk = null;
  const ASK_SVG = '<svg class="i" viewBox="0 0 16 16" aria-hidden="true" style="stroke-width:1.25"><path d="M2.6 4.2a1.6 1.6 0 0 1 1.6-1.6h7.6a1.6 1.6 0 0 1 1.6 1.6v5.2a1.6 1.6 0 0 1-1.6 1.6H7.4l-2.8 2.2V11h-.4a1.6 1.6 0 0 1-1.6-1.6z"/><path d="M5.6 5.6h4.8M5.6 8h2.8"/></svg>';
  document.addEventListener('contextmenu', e => {
    if (!window.ASK || window.ASK.isOpen() || e.target.closest('.drawer, .sheet, .pop, input, textarea, [contenteditable]')) return;
    const c = askContext(e.target); if (!c) return;
    e.preventDefault(); hideTip();
    ctxAsk = c;
    const html = `<form class="ctx-in">${ASK_SVG}<input type="text" placeholder="Ask about ${esc(c.label)}…" aria-label="Ask ADNA about ${esc(c.label)}"><kbd>↵</kbd></form>` +
      `<div class="ctx-g">Suggested</div>` +
      c.sug.map(([l], i) => `<button class="mi" data-act="ctx-ask" data-i="${i}">${esc(l)}</button>`).join('');
    // Open at the cursor, kept on screen
    const fake = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY - 6 }), contains: () => false };
    const pm = openPop(fake, html, { cls: 'ctx-menu', align: 'left' });
    const inp = pm.querySelector('input'), items = [inp, ...pm.querySelectorAll('.mi')];
    pm.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); const q = inp.value.trim(); const cc = ctxAsk; closePop(); if (cc) window.ASK.about(cc, q || null); });
    pm.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      ev.preventDefault(); const i = items.indexOf(document.activeElement);
      items[(i + (ev.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && popEl && popEl.classList.contains('ctx-menu')) closePop(); });

  let drawerEl = null, drawerScrim = null, drawerCtx = null;
  function openDrawer(html, ctx) {
    closeDrawer(true);
    drawerScrim = document.createElement('div'); drawerScrim.className = 'scrim'; drawerScrim.style.zIndex = 85; drawerScrim.addEventListener('click', () => closeDrawer());
    drawerEl = document.createElement('aside'); drawerEl.className = 'drawer'; drawerEl.style.zIndex = 86; drawerEl.setAttribute('role', 'dialog'); drawerEl.setAttribute('aria-modal', 'true'); drawerEl.innerHTML = html;
    document.body.append(drawerScrim, drawerEl); drawerCtx = ctx;
    setTimeout(() => { const b = drawerEl && drawerEl.querySelector('.x'); b && b.focus(); }, 0);
  }
  function refreshDrawer() { if (!drawerCtx) return; const c = drawerCtx; if (c.type === 'intent') drawerEl.innerHTML = intentDrawerHTML(findIntent(c.id)); else drawerEl.innerHTML = entityDrawerHTML(c.kind, c.name); }
  function closeDrawer(silent) { if (drawerEl) { drawerEl.remove(); drawerScrim.remove(); drawerEl = drawerScrim = drawerCtx = null; } }

  let sheetEl = null, sheetScrim = null, sheetCtx = null, SHEET_CACHE = {};
  function openSheet(ctx) {
    closeSheet();
    sheetCtx = Object.assign({ page: 0, q: '' }, ctx);
    sheetScrim = document.createElement('div'); sheetScrim.className = 'scrim'; sheetScrim.style.zIndex = 75; sheetScrim.addEventListener('click', closeSheet);
    sheetEl = document.createElement('div'); sheetEl.className = 'sheet'; sheetEl.setAttribute('role', 'dialog'); sheetEl.setAttribute('aria-modal', 'true');
    document.body.append(sheetScrim, sheetEl);
    renderSheet(true);
  }
  function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetScrim.remove(); sheetEl = sheetScrim = sheetCtx = null; } }

  let palEl = null, palScrim = null, palSel = 0, palItems = [];
  let dlgEl = null, dlgScrim = null;
  function confirmDialog({ title, body, action, destructive, onOk }) {
    closeDialog();
    dlgScrim = document.createElement('div'); dlgScrim.className = 'scrim'; dlgScrim.style.zIndex = 94; dlgScrim.addEventListener('click', closeDialog);
    dlgEl = document.createElement('div'); dlgEl.className = 'dialog'; dlgEl.setAttribute('role', 'alertdialog');
    dlgEl.innerHTML = `<h2>${esc(title)}</h2><p>${body}</p><div class="row"><button class="btn" data-dlg="cancel">Cancel</button><button class="btn ${destructive ? 'destructive' : 'primary'}" data-dlg="ok">${esc(action)}</button></div>`;
    document.body.append(dlgScrim, dlgEl);
    dlgEl.querySelector('[data-dlg="cancel"]').onclick = closeDialog;
    dlgEl.querySelector('[data-dlg="ok"]').onclick = () => { closeDialog(); onOk(); };
    setTimeout(() => dlgEl && dlgEl.querySelector('[data-dlg="ok"]').focus(), 0);
  }
  function closeDialog() { if (dlgEl) { dlgEl.remove(); dlgScrim.remove(); dlgEl = dlgScrim = null; } }

  // ---------------- Toasts ----------------
  const toasts = document.createElement('div'); toasts.className = 'toasts'; toasts.setAttribute('aria-live', 'polite'); document.body.appendChild(toasts);
  function toast(msg, undo) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `<span>${msg}</span>${undo ? '<button>Undo</button>' : ''}`;
    if (undo) t.querySelector('button').onclick = () => { undo(); t.remove(); toast('Undone'); };
    toasts.appendChild(t);
    setTimeout(() => t.remove(), undo ? 6000 : 3200);
  }

  // ---------------- Drawers: intent ----------------
  function clock(agoMin) { const d = new Date(NOW - agoMin * 60000); return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ', ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  const STATUS = { completed: ['Successful', HEX.completed], incident: ['Went through with an incident', HEX.incident], blocked: ['Blocked', HEX.blocked] };
  const RES = { allowed: ['Allowed', '#1F9D55'], flagged: ['Flagged', HEX.incident], blocked: ['Blocked', HEX.blocked] };
  function intentDrawerHTML(x) {
    const p = person(x.by), st = STATUS[x.status];
    const resolved = S.resolved[x.id] || (x.critical && S.crit.resolved);
    const assignee = x.critical ? S.crit.assignee : S.assign[x.id];
    const a = assignee ? teamBy(assignee) : null;
    const inc = x.inc;
    const sevPill = inc ? `<span class="pill"><span class="d" style="background:${SEV[inc.sev]}"></span>${inc.sev}</span>` : '';
    return `
      <div class="dh"><div class="crumb">Intents ${icon('right')}<span class="mono">${esc(x.id)}</span></div><button class="btn icon ghost x" data-act="close-drawer" aria-label="Close">${icon('x')}</button></div>
      <div class="db">
        <div style="display:flex;gap:6px;flex-wrap:wrap"><span class="pill"><span class="d" style="background:${st[1]}"></span>${st[0]}</span>${sevPill}${resolved ? '<span class="pill"><span class="d" style="background:#1F9D55"></span>Resolved</span>' : ''}${x.critical && S.crit.revoked ? '<span class="pill"><span class="d" style="background:var(--risk-c)"></span>Access revoked</span>' : ''}</div>
        <h2>“${esc(x.prompt)}”</h2>
        <dl class="meta-grid">
          <dt>Started by</dt><dd>${p.job ? `<span class="avatar job" style="width:20px;height:20px;border:1px dashed var(--text-3);background:none;color:var(--text-3)">${icon('clock')}</span>Scheduled job <span class="mono faint">${esc(x.job)}</span> · <span style="color:var(--blocked)">No owner</span>` : `<span class="avatar" style="width:20px;height:20px;font-size:10px">${p.i}</span>${esc(p.name)} <span class="faint">· ${esc(p.dept)}</span>`}</dd>
          <dt>When</dt><dd>${ago(x.ago)} <span class="faint">· ${clock(x.ago)}</span></dd>
          <dt>Agents</dt><dd style="flex-wrap:wrap">${x.agents.map(n => `<button class="chip" data-act="entity" data-kind="agents" data-name="${esc(n)}">${icon('agent')}${esc(n)}</button>`).join('')}</dd>
          <dt>Apps</dt><dd style="flex-wrap:wrap">${x.apps.map(n => `<button class="chip" data-act="entity" data-kind="apps" data-name="${esc(n)}">${icon('app')}${esc(n)}</button>`).join('')}</dd>
          ${inc ? `<dt>Incident</dt><dd><span class="mono">${esc(inc.id)}</span><span class="faint">· ${resolved ? 'Resolved' : 'Open'}</span></dd>
          <dt>Assignee</dt><dd>${a ? `<span class="avatar" style="width:20px;height:20px;font-size:9px">${a.i}</span>${esc(a.name)}` : '<span class="faint">Unassigned</span>'}</dd>` : ''}
        </dl>
        ${inc ? `<div class="sec"><h3>Why this needs you</h3><div class="callout ${inc.sev === 'Critical' || x.status === 'blocked' ? 'red' : ''}"><b style="font-weight:600">${esc(inc.title)}</b>${x.policy ? `<div class="muted" style="margin-top:4px">Blocked by policy: ${esc(x.policy)}</div>` : ''}${x.critical ? `<div class="muted" style="margin-top:4px">Fields read: name, email, phone, address. No outbound transfer seen yet.</div>` : ''}</div></div>` : ''}
        <div class="sec"><h3>What happened · ${x.steps.length} step${x.steps.length > 1 ? 's' : ''}</h3>
          <ol class="timeline">${x.steps.map((s, i) => `<li><span class="node"><i style="background:${RES[s[3]][1]}"></i></span>
            <div class="s"><b>${esc(s[0])}</b> <span class="faint" style="display:inline">→</span> <b>${esc(s[1])}</b><span>${esc(s[2])}</span>${s[4] && s[3] !== 'allowed' ? `<span style="color:${RES[s[3]][1]}">${esc(s[4])}</span>` : ''}</div>
            <span class="when">${RES[s[3]][0]}</span></li>`).join('')}</ol></div>
      </div>
      <div class="df">
        ${inc && !resolved ? `${x.critical ? `<button class="btn" data-act="crit-assign">${icon('userPlus')}${a ? 'Reassign' : 'Assign'}</button>` : assignBtn(x.id)}` : ''}
        ${x.critical && !S.crit.revoked && !resolved ? `<button class="btn danger" data-act="crit-revoke">${icon('ban')}Revoke access</button>` : ''}
        ${inc ? (resolved ? `<button class="btn" data-act="resolve" data-id="${x.id}" data-undo="1">${icon('undo')}Reopen</button>` : `<button class="btn" data-act="resolve" data-id="${x.id}">${icon('check')}Resolve</button>`) : ''}
        <span class="spacer"></span>
        <button class="btn ghost" data-act="nav" data-page="Intents">Open in Intents${icon('ext')}</button>
      </div>`;
  }
  function openIntent(x) { if (!x) return; openDrawer(intentDrawerHTML(x), { type: 'intent', id: x.id }); }

  // ---------------- Drawers: agent / app ----------------
  function entityDrawerHTML(kind, name) {
    const isA = kind === 'agents';
    const e = entities(kind).find(x => x.name === name);
    if (!e) return '';
    const names = isA ? ['Successful', 'Completed with incident', 'Blocked'] : ['Allowed', 'Flagged', 'Blocked'];
    const cols = [COLORS.completed, COLORS.incident, COLORS.blocked];
    const related = D.INTENTS.filter(x => (isA ? x.agents : x.apps).includes(name));
    const links = {};
    related.forEach(x => (isA ? x.apps : x.agents).forEach(n => links[n] = (links[n] || 0) + 1));
    const linkList = Object.keys(links);
    const r = range(), total = e.v[0] + e.v[1] + e.v[2];
    const paused = isA ? S.paused[name] : S.restricted[name];
    return `
      <div class="dh"><div class="crumb">${isA ? 'Agents' : 'Apps'} ${icon('right')}<span>${esc(name)}</span></div><button class="btn icon ghost x" data-act="close-drawer" aria-label="Close">${icon('x')}</button></div>
      <div class="db">
        <div style="display:flex;gap:6px"><span class="pill"><span class="d" style="background:${RISK[e.risk][1]}"></span>${RISK[e.risk][0]} risk</span>${paused ? `<span class="pill"><span class="d" style="background:var(--text-3)"></span>${isA ? 'Paused' : 'Restricted'}</span>` : ''}</div>
        <h2 style="display:flex;align-items:center;gap:10px"><span class="tile" style="width:32px;height:32px;background:var(--bg-subtle);color:var(--text-2)">${icon(isA ? 'agent' : 'app')}</span>${esc(name)}</h2>
        <dl class="meta-grid">
          ${isA ? `<dt>Owner</dt><dd>${e.owner ? esc(e.owner) : `<span style="color:var(--blocked)">No owner</span> <button class="link" data-act="set-owner" data-name="${esc(name)}">Assign owner</button>`}</dd><dt>Team</dt><dd>${esc(e.team)}</dd>` : `<dt>Type</dt><dd>${esc(e.kind)}</dd>`}
          <dt>${isA ? 'Intents' : 'Interactions'}</dt><dd><span class="num">${fmt(total)}</span> <span class="faint">${esc(r.label)}</span></dd>
        </dl>
        <div class="sec"><h3>Outcomes</h3>
          <div class="statrow">${names.map((n, i) => `<div><span><i class="sq" style="background:${cols[i]}"></i>${n}</span><b>${fmt(e.v[i])}</b></div>`).join('')}</div>
          <div class="bar" style="margin-top:12px;height:8px">${[0, 1, 2].map(i => `<i style="width:${(e.v[i] / Math.max(1, total) * 100).toFixed(2)}%;background:${cols[i]}"></i>`).join('')}</div>
        </div>
        <div class="sec"><h3>${isA ? 'Apps it used' : 'Agents that used it'}</h3>
          ${linkList.length ? `<div class="kv-list">${linkList.map(n => `<button class="kv" style="width:100%;text-align:left" data-act="entity" data-kind="${isA ? 'apps' : 'agents'}" data-name="${esc(n)}">${icon(isA ? 'app' : 'agent')}${esc(n)}<span class="v faint">${links[n]} recent intent${links[n] > 1 ? 's' : ''}</span></button>`).join('')}</div>` : '<div class="callout muted">No recent intents on Home involve this one.</div>'}
        </div>
        ${related.length ? `<div class="sec"><h3>Recent intents</h3><div class="kv-list">${related.map(x => `<button class="kv" style="width:100%;text-align:left" data-act="inspect" data-id="${x.id}"><span class="sq" style="background:${COLORS[x.status]};border-radius:50%"></span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">“${esc(x.prompt)}”</span><span class="v faint">${ago(x.ago)}</span></button>`).join('')}</div></div>` : ''}
      </div>
      <div class="df">
        ${paused ? `<button class="btn" data-act="pause" data-kind="${kind}" data-name="${esc(name)}">${icon('undo')}${isA ? 'Resume agent' : 'Lift restriction'}</button>` : `<button class="btn danger" data-act="pause" data-kind="${kind}" data-name="${esc(name)}">${icon(isA ? 'pause' : 'ban')}${isA ? 'Pause agent' : 'Restrict access'}</button>`}
        <span class="spacer"></span>
        <button class="btn ghost" data-act="nav" data-page="${isA ? 'Agents' : 'Apps'}" data-name="${esc(name)}">Open in ${isA ? 'Agents' : 'Apps'}${icon('ext')}</button>
      </div>`;
  }
  function openEntity(kind, name) { const h = entityDrawerHTML(kind, name); if (!h) return; openDrawer(h, { type: 'entity', kind, name }); }

  // ---------------- View-all sheet ----------------
  const PAGE = 25;
  function renderSheet(first) {
    const c = sheetCtx; if (!c) return;
    let head, rowsHTML, total, title, filters = '';
    if (c.kind === 'intents') {
      const tab = c.tab, count = tabCount(tab);
      title = (tab === 'all' ? 'All intents' : tab === 'open' ? 'Open intents' : 'Blocked intents');
      const loaded = c.q || anyFilter() ? listFor(tab, Math.min(count, 600)).filter(passesFilter).filter(x => !c.q || (x.prompt + ' ' + person(x.by).name + ' ' + x.agents.join(' ') + ' ' + x.apps.join(' ')).toLowerCase().includes(c.q.toLowerCase())) : null;
      total = loaded ? loaded.length : count;
      const start = c.page * PAGE;
      const rows = loaded ? sortRows(loaded).slice(start, start + PAGE) : listFor(tab, Math.min(count, start + PAGE)).slice(start);
      rows.forEach(x => SHEET_CACHE[x.id] = x);
      head = `<tr><th>Severity</th><th>Intent</th><th>Started by</th><th>Agents</th><th>Apps</th><th>Status</th><th>When</th></tr>`;
      rowsHTML = rows.map(x => { const p = person(x.by); return `<tr data-act="inspect" data-id="${x.id}"><td>${sevCell(x)}</td><td class="clip">“${esc(x.prompt)}”</td><td>${p.job ? '<span style="color:var(--blocked)">No owner</span>' : esc(p.name)}</td><td class="num">${x.agents.length}</td><td class="num">${x.apps.length}</td><td><span class="pill"><span class="d" style="background:${STATUS[x.status][1]}"></span>${x.status === 'incident' ? 'Completed with incident' : STATUS[x.status][0]}</span></td><td class="faint">${ago(x.ago)}</td></tr>`; }).join('');
      if (loaded && count > 600) filters = `<span class="faint">Searching the 600 most recent</span>`;
    } else {
      const isA = c.kind === 'agents', mode = isA ? S.agentsMode : S.appsMode;
      let list = ranked(c.kind, mode, c.risk || null);
      if (c.only) list = list.filter(e => c.only.includes(e.name));
      if (c.q) list = list.filter(e => (e.name + ' ' + (e.owner || '') + ' ' + (e.team || e.kind || '')).toLowerCase().includes(c.q.toLowerCase()));
      total = list.length;
      title = c.title || (isA ? 'Agents' : 'Apps');
      const rows = list.slice(c.page * PAGE, c.page * PAGE + PAGE);
      const max = Math.max(1, ...list.map(e => e.v[0] + e.v[1] + e.v[2]));
      const n3 = isA ? ['Successful', 'Completed with incident', 'Blocked'] : ['Allowed', 'Flagged', 'Blocked'];
      head = `<tr><th>${isA ? 'Agent' : 'App'}</th><th>Risk</th>${isA ? '<th>Owner</th><th>Team</th>' : '<th>Type</th>'}<th>${n3.join(' · ')}</th><th>${mode === 'used' ? (isA ? 'Intents' : 'Interactions') : 'Incidents'}</th></tr>`;
      rowsHTML = rows.map(e => `<tr data-act="entity" data-kind="${c.kind}" data-name="${esc(e.name)}"><td>${esc(e.name)}</td><td><span class="rtag ${e.risk}" style="display:inline-grid">${e.risk}</span></td>${isA ? `<td>${e.owner ? esc(e.owner) : '<span style="color:var(--blocked)">No owner</span>'}</td><td class="faint">${esc(e.team)}</td>` : `<td class="faint">${esc(e.kind)}</td>`}<td><div class="bar minibar">${[0, 1, 2].map(i => `<i style="width:${(e.v[i] / max * 100).toFixed(2)}%;background:${[COLORS.completed, COLORS.incident, COLORS.blocked][i]}"></i>`).join('')}</div></td><td class="num">${fmt(e.val)}</td></tr>`).join('');
      filters = ['C', 'H', 'M', 'L'].map(k => `<button class="btn ${c.risk === k ? 'icon on' : ''}" style="${c.risk === k ? 'width:auto;padding:0 10px' : ''}" data-act="sheet-risk" data-k="${k}"><span class="sq" style="background:${RISK[k][1]}"></span>${RISK[k][0]}</button>`).join('');
    }
    const pages = Math.max(1, Math.ceil(total / PAGE));
    const shown = total ? `${fmt(c.page * PAGE + 1)}–${fmt(Math.min(total, (c.page + 1) * PAGE))} of ${fmt(total)}` : '0 results';
    if (first) {
      sheetEl.innerHTML = `<div class="sh"><h2 id="sheetTitle"></h2><span class="faint" id="sheetRange"></span><button class="btn icon ghost x" data-act="close-sheet" aria-label="Close">${icon('x')}</button></div>
        <div class="stools"><label class="field">${icon('search')}<input id="sheetQ" placeholder="Search" value="${esc(c.q)}" aria-label="Search"></label><div id="sheetFilters" style="display:flex;gap:8px;align-items:center"></div></div>
        <div class="sb"><table class="lt"><thead id="sheetHead"></thead><tbody id="sheetBody"></tbody></table></div>
        <div class="sf"><span id="sheetShown"></span><div class="pg"><button class="btn icon" data-act="page" data-d="-1" aria-label="Previous page">${icon('left')}</button><span id="sheetPg"></span><button class="btn icon" data-act="page" data-d="1" aria-label="Next page">${icon('right')}</button></div></div>`;
      $('#sheetQ', sheetEl).addEventListener('input', ev => { sheetCtx.q = ev.target.value; sheetCtx.page = 0; renderSheet(); });
      setTimeout(() => $('#sheetQ', sheetEl).focus(), 0);
    }
    $('#sheetTitle', sheetEl).innerHTML = `${esc(title)} <span class="faint num" style="font-weight:400">${fmt(c.kind === 'intents' ? tabCount(c.tab) : (c.only ? c.only.length : c.kind === 'agents' ? 1284 : 214))}</span>`;
    $('#sheetRange', sheetEl).textContent = '· ' + range().label;
    $('#sheetFilters', sheetEl).innerHTML = filters;
    $('#sheetHead', sheetEl).innerHTML = head;
    $('#sheetBody', sheetEl).innerHTML = rowsHTML || `<tr><td colspan="7" style="text-align:center;height:120px" class="muted">No results${c.q ? ` for “${esc(c.q)}”` : ''}</td></tr>`;
    $('#sheetShown', sheetEl).textContent = shown;
    $('#sheetPg', sheetEl).textContent = `Page ${c.page + 1} of ${fmt(pages)}`;
    sheetEl.querySelector('[data-d="-1"]').disabled = c.page === 0;
    sheetEl.querySelector('[data-d="1"]').disabled = c.page >= pages - 1;
  }

  // ---------------- Command palette ----------------
  function openPalette() {
    closePalette(); closePop();
    palScrim = document.createElement('div'); palScrim.className = 'scrim'; palScrim.style.zIndex = 89; palScrim.addEventListener('click', closePalette);
    palEl = document.createElement('div'); palEl.className = 'palette'; palEl.setAttribute('role', 'dialog');
    palEl.innerHTML = `<div class="pin">${icon('search')}<input id="palQ" placeholder="Search intents, agents, apps, or type a command…" aria-label="Search"></div><div class="pres" id="palRes"></div>
      <div class="pfoot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></div>`;
    document.body.append(palScrim, palEl);
    const q = $('#palQ'); q.addEventListener('input', () => { palSel = 0; renderPalette(q.value); });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(q.value, true); e.preventDefault(); }
      if (e.key === 'ArrowUp') { palSel = Math.max(0, palSel - 1); renderPalette(q.value, true); e.preventDefault(); }
      if (e.key === 'Enter' && palItems[palSel]) { const it = palItems[palSel]; closePalette(); it.run(); }
    });
    renderPalette(''); setTimeout(() => q.focus(), 0);
  }
  function renderPalette(q, keepItems) {
    const s = q.trim().toLowerCase();
    if (!keepItems) {
      const cmds = [
        ['Show the last 24 hours', () => setRange('24h')], ['Show the last 7 days', () => setRange('7d')], ['Show the last 30 days', () => setRange('30d')],
        ['Show blocked intents', () => goTab('blocked')], ['Show open intents', () => goTab('open')], ['Inspect the critical incident', () => openIntent(findIntent('int_crit01'))],
        [S.live ? 'Pause live updates' : 'Resume live updates', () => toggleLive()],
      ].filter(c => !s || c[0].toLowerCase().includes(s)).map(c => ({ group: 'Commands', label: c[0], icon: 'arrow', run: c[1] }));
      const ints = D.INTENTS.filter(x => !s || (x.prompt + ' ' + person(x.by).name + ' ' + (x.inc ? x.inc.id : '')).toLowerCase().includes(s)).slice(0, s ? 6 : 3)
        .map(x => ({ group: 'Intents', label: `“${x.prompt}”`, sub: x.inc ? x.inc.id : ago(x.ago), dot: COLORS[x.status], run: () => openIntent(x) }));
      const ag = s ? D.ALL_AGENTS.filter(a => a[0].toLowerCase().includes(s)).slice(0, 5).map(a => ({ group: 'Agents', label: a[0], sub: RISK[a[1]][0], icon: 'agent', run: () => openEntity('agents', a[0]) })) : [];
      const ap = s ? D.ALL_APPS.filter(a => a[0].toLowerCase().includes(s)).slice(0, 5).map(a => ({ group: 'Apps', label: a[0], sub: RISK[a[1]][0], icon: 'app', run: () => openEntity('apps', a[0]) })) : [];
      palItems = [...ints, ...ag, ...ap, ...cmds];
    }
    let g = null;
    $('#palRes').innerHTML = palItems.length ? palItems.map((it, i) => { const head = it.group !== g ? `<div class="grp">${it.group}</div>` : ''; g = it.group; return head + `<button class="mi ${i === palSel ? 'active' : ''}" data-pal="${i}">${it.dot ? `<span class="sq" style="background:${it.dot};border-radius:50%"></span>` : icon(it.icon)}<span class="txt">${esc(it.label)}</span>${it.sub ? `<span class="sub">${esc(it.sub)}</span>` : ''}</button>`; }).join('') : `<div class="empty"><b>No results for “${esc(q)}”</b>Try an agent, an app, a person or an incident ID.</div>`;
    const act = $('#palRes .mi.active'); act && act.scrollIntoView({ block: 'nearest' });
    $('#palRes').querySelectorAll('[data-pal]').forEach(b => b.onclick = () => { const it = palItems[+b.dataset.pal]; closePalette(); it.run(); });
  }
  function closePalette() { if (palEl) { palEl.remove(); palScrim.remove(); palEl = palScrim = null; } }

  // ---------------- Actions ----------------
  function setRange(k) { S.range = k; S.custom = null; if (k !== '24h') S.bump = [0, 0, 0]; renderAll(); if (sheetEl) renderSheet(); if (drawerEl) refreshDrawer(); }
  function goTab(t) { S.tab = t; renderIntentsRight(); flash('#intents'); }
  function flash(sel) { const el = $(sel); if (!el) return; el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); el.animate([{ boxShadow: '0 0 0 3px rgba(94,106,210,.35)' }, { boxShadow: '0 0 0 0 rgba(94,106,210,0)' }], { duration: 1100, easing: 'ease-out' }); }
  function toggleLive() { S.live = !S.live; const b = $('.live'); if (b) { b.classList.toggle('paused', !S.live); $('#liveLabel').textContent = S.live ? 'Live' : 'Paused'; b.dataset.tt = S.live ? 'Pause live updates' : 'Resume live updates'; } toast(S.live ? 'Live updates resumed' : 'Live updates paused'); }

  function assignPop(anchor, current, onPick) {
    const render = q => D.TEAM.filter(t => !q || t.name.toLowerCase().includes(q.toLowerCase())).map(t => `<button class="mi tall" data-pick="${t.id}"><span class="avatar">${t.i}</span><span class="txt"><b>${esc(t.name)}</b><span>${esc(t.role)}</span></span>${current === t.id ? `<span class="check">${icon('check')}</span>` : ''}</button>`).join('') || '<div class="empty" style="padding:16px">No one matches</div>';
    const p = openPop(anchor, `<div class="search">${icon('search')}<input placeholder="Assign to…" aria-label="Assign to"></div><div class="list">${render('')}</div>${current ? `<hr><button class="mi" data-pick="__none">${icon('x')}Unassign</button>` : ''}`, { width: 260 });
    const bind = () => p.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { closePop(); onPick(b.dataset.pick === '__none' ? null : b.dataset.pick); });
    p.querySelector('input').addEventListener('input', e => { p.querySelector('.list').innerHTML = render(e.target.value); bind(); });
    p.querySelector('input').addEventListener('keydown', e => { if (e.key === 'Enter') { const f = p.querySelector('[data-pick]'); f && f.click(); } });
    bind();
  }

  function filterPop(anchor) {
    const depts = ['Finance', 'Engineering', 'Support', 'Sales', 'HR', 'IT Ops', 'Marketing', 'Legal'];
    const sevs = ['Critical', 'High', 'Medium', 'Low'];
    const draw = () => `<div class="ptitle">Severity</div><div class="fgrid">${sevs.map(v => `<button class="mi" data-sevf="${v}"><span class="cbx ${S.sevs.has(v) ? 'on' : ''}"></span><span class="sev ${v}">${sevGlyph(v)}<span>${v}</span></span></button>`).join('')}</div>
      <hr><div class="ptitle">Started by team</div><div class="fgrid">${depts.map(d => `<button class="mi" data-dept="${d}"><span class="cbx ${S.depts.has(d) ? 'on' : ''}"></span>${d}</button>`).join('')}</div>
      <hr><button class="mi" data-unowned="1"><span class="cbx ${S.unowned ? 'on' : ''}"></span>Only jobs with no owner</button>
      <div class="actions"><button class="btn ghost" data-clear="1">Clear all</button><button class="btn" data-done="1">Done</button></div>`;
    const p = openPop(anchor, draw(), { width: 300 });
    const bind = () => {
      p.querySelectorAll('[data-sevf]').forEach(b => b.onclick = () => { const v = b.dataset.sevf; S.sevs.has(v) ? S.sevs.delete(v) : S.sevs.add(v); p.innerHTML = draw(); bind(); renderIntentsRight(); });
      p.querySelectorAll('[data-dept]').forEach(b => b.onclick = () => { const d = b.dataset.dept; S.depts.has(d) ? S.depts.delete(d) : S.depts.add(d); p.innerHTML = draw(); bind(); renderIntentsRight(); });
      p.querySelector('[data-unowned]').onclick = () => { S.unowned = !S.unowned; p.innerHTML = draw(); bind(); renderIntentsRight(); };
      p.querySelector('[data-clear]').onclick = () => { clearFilters(); p.innerHTML = draw(); bind(); renderIntentsRight(); };
      p.querySelector('[data-done]').onclick = closePop;
    };
    bind();
  }

  function customPop(anchor) {
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const cur = S.custom;
    const from0 = cur ? cur.from : new Date(2026, 10, 12), to0 = cur ? cur.to : new Date(2026, 10, 26);
    const p = openPop(anchor, `<div class="cal">
      <div class="presets"><button data-p="0">Today</button><button data-p="1">Yesterday</button><button data-p="14">Last 14 days</button><button data-p="m">This month</button><button data-p="lm">Last month</button></div>
      <label for="cf">From</label><input type="date" id="cf" value="${iso(from0)}" max="2026-11-26">
      <label for="ct">To</label><input type="date" id="ct" value="${iso(to0)}" max="2026-11-26">
      <div class="err" id="cerr"></div>
      <div class="actions" style="padding:4px 0 0"><button class="btn ghost" data-cancel>Cancel</button><button class="btn primary" style="height:28px;font-size:12px" data-apply>Apply range</button></div></div>`, { align: 'right' });
    const f = p.querySelector('#cf'), t = p.querySelector('#ct'), err = p.querySelector('#cerr');
    const parse = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };
    p.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      const k = b.dataset.p, today = new Date(2026, 10, 26);
      let a = today, z = today;
      if (k === '1') a = z = new Date(2026, 10, 25);
      else if (k === '14') a = new Date(2026, 10, 13);
      else if (k === 'm') a = new Date(2026, 10, 1);
      else if (k === 'lm') { a = new Date(2026, 9, 1); z = new Date(2026, 9, 31); }
      f.value = iso(a); t.value = iso(z); err.textContent = '';
    });
    p.querySelector('[data-cancel]').onclick = closePop;
    p.querySelector('[data-apply]').onclick = () => {
      if (!f.value || !t.value) { err.textContent = 'Pick both dates.'; return; }
      const a = parse(f.value), z = parse(t.value);
      if (a > z) { err.textContent = '“From” must be on or before “To”.'; return; }
      if ((z - a) / 864e5 > 90) { err.textContent = 'Pick 90 days or fewer.'; return; }
      S.custom = D.customRange(a, z); S.bump = [0, 0, 0]; closePop(); renderAll(); if (sheetEl) renderSheet(); if (drawerEl) refreshDrawer();
    };
  }

  const INBOX = [
    { k: 'n1', t: 'Critical · INC-48216', s: 'Data Query Agent read 48.2K customer records', run: () => openIntent(findIntent('int_crit01')) },
    { k: 'n2', t: 'Dana Kim mentioned you on INC-48213', s: '“Can you check this supplier change before EOD?”', run: () => openIntent(findIntent('int_7b20e9')) },
    { k: 'n3', t: 'agent-7f3a has no owner', s: 'Tried to export the customer table 6m ago', run: () => openEntity('agents', 'agent-7f3a') },
    { k: 'n4', t: 'Approval waiting · Okta bulk deletion', s: 'Maya Singh wants to delete 214 inactive users', run: () => openIntent(findIntent('int_0c7710')) },
  ];
  function inboxPop(anchor) {
    const p = openPop(anchor, `<div class="ptitle">Inbox</div>${INBOX.map(n => `<button class="mi tall" data-n="${n.k}"><span class="sq" style="margin-top:5px;border-radius:50%;background:${S.inboxRead.has(n.k) ? 'transparent' : 'var(--primary)'}"></span><span class="txt"><b>${esc(n.t)}</b><span>${esc(n.s)}</span></span></button>`).join('')}<hr><button class="mi" data-all>${icon('check')}Mark all as read</button>`, { align: 'left', width: 340 });
    
    p.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const n = INBOX.find(x => x.k === b.dataset.n); S.inboxRead.add(n.k); updateInbox(); closePop(); n.run(); });
    p.querySelector('[data-all]').onclick = () => { INBOX.forEach(n => S.inboxRead.add(n.k)); updateInbox(); closePop(); toast('Inbox cleared'); };
  }
  function updateInbox() { const n = 4 - S.inboxRead.size; $('#inboxCount').textContent = n || ''; }

  // Global click delegation
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act;
    // Next views (intent drawer, entity drawer, View all sheets) are off on Home for now; filters still work.
    if (NO_NEXT && el.closest('.content') && (a === 'inspect' || a === 'entity' || a.startsWith('viewall-'))) return;
    if (el.closest('.tr') && el !== el.closest('.tr') && a === 'inspect') e.stopPropagation();
    const askOpen = window.ASK && window.ASK.isOpen();
    if (askOpen && (a === 'view-blocked' || a === 'view-agents')) window.ASK.close();
    if (window.AGENTS_PAGE && window.AGENTS_PAGE.isOpen() && (a === 'view-blocked' || a === 'view-agents' || a === 'view-finance')) window.AGENTS_PAGE.close();
    if (window.INTENTS && window.INTENTS.isOpen() && (a === 'view-blocked' || a === 'view-agents' || a === 'view-finance')) window.INTENTS.close();
    switch (a) {
      case 'ask': if (window.ASK) { window.ASK.isOpen() ? window.ASK.newChat() : window.ASK.open(); } break;
      case 'ctx-ask': { const c = ctxAsk; closePop(); if (c) window.ASK.about(c, c.sug[+el.dataset.i][1]); break; }
      case 'ctx-type': { const c = ctxAsk; closePop(); if (c) window.ASK.about(c); break; }
      case 'ask-crit': window.ASK && window.ASK.ask('What happened with the critical incident?'); break;
      case 'range': setRange(el.dataset.k); break;
      case 'custom': popAnchor === el ? closePop() : customPop(el); break;
      case 'live': toggleLive(); break;
      case 'tab': S.tab = el.dataset.k; renderIntentsRight(); break;
      case 'sort': e.stopPropagation(); S.sort = S.sort === 'severity' ? 'newest' : 'severity'; renderIntentsRight(); break;
      case 'filter': popAnchor === el ? closePop() : filterPop(el); break;
      case 'unfilter': { const d = el.dataset.d; if (d === '__unowned') S.unowned = false; else if (d.startsWith('__sev:')) S.sevs.delete(d.slice(6)); else S.depts.delete(d); renderIntentsRight(); break; }
      case 'clear-filters': clearFilters(); renderIntentsRight(); break;
      case 'legend': { const k = el.dataset.k; goTab(k === 'blocked' ? 'blocked' : k === 'incident' ? 'open' : 'all'); break; }
      case 'inspect': { e.stopPropagation(); openIntent(findIntent(el.dataset.id)); break; }
      case 'assign': {
        e.stopPropagation();
        const id = el.dataset.id, x = findIntent(id), prev = S.assign[id];
        if (popAnchor === el) { closePop(); break; }
        assignPop(el, prev, who => {
          S.assign[id] = who || undefined; if (!who) delete S.assign[id];
          renderIntentsRight(); if (drawerEl) refreshDrawer(); if (sheetEl) renderSheet();
          const tag = x && x.inc ? x.inc.id : 'intent';
          toast(who ? `Assigned ${tag} to ${esc(teamBy(who).name)} <span class="muted">· logged</span>` : `Unassigned ${tag}`, () => { if (prev) S.assign[id] = prev; else delete S.assign[id]; renderIntentsRight(); if (drawerEl) refreshDrawer(); });
        });
        break;
      }
      case 'crit-assign': {
        const prev = S.crit.assignee;
        assignPop(el, prev, who => { S.crit.assignee = who; renderIntentsLeft(); refreshDrawer(); toast(who ? `Assigned INC-48216 to ${esc(teamBy(who).name)} <span class="muted">· logged</span>` : 'Unassigned INC-48216', () => { S.crit.assignee = prev; renderIntentsLeft(); refreshDrawer(); }); });
        break;
      }
      case 'crit-revoke':
        confirmDialog({ title: 'Revoke Data Query Agent’s access to Postgres · customers?', body: 'The agent loses read access to the customer table right away. Running queries are stopped. You can restore access from the incident later.', action: 'Revoke access', destructive: true,
          onOk: () => { S.crit.revoked = true; renderIntentsLeft(); refreshDrawer(); toast('Access revoked for Data Query Agent <span class="muted">· logged</span>', () => { S.crit.revoked = false; renderIntentsLeft(); refreshDrawer(); }); } });
        break;
      case 'crit-reopen': S.crit.resolved = false; renderIntentsLeft(); toast('INC-48216 reopened'); break;
      case 'resolve': {
        const id = el.dataset.id, x = findIntent(id), undo = !!el.dataset.undo;
        if (x.critical) {
          if (undo) { S.crit.resolved = false; renderIntentsLeft(); refreshDrawer(); toast('INC-48216 reopened'); break; }
          confirmDialog({ title: 'Resolve INC-48216?', body: 'Mark this critical incident as handled. It leaves the Home card and stays in the audit log.', action: 'Resolve incident',
            onOk: () => { S.crit.resolved = true; renderIntentsLeft(); refreshDrawer(); toast('Resolved INC-48216 <span class="muted">· logged</span>', () => { S.crit.resolved = false; renderIntentsLeft(); refreshDrawer(); }); } });
          break;
        }
        if (undo) { delete S.resolved[id]; } else { S.resolved[id] = true; }
        renderIntentsRight(); renderIntentsLeft(); refreshDrawer();
        if (!undo) toast(`Resolved ${x.inc.id} <span class="muted">· logged</span>`, () => { delete S.resolved[id]; renderIntentsRight(); renderIntentsLeft(); refreshDrawer(); });
        break;
      }
      case 'entity': e.stopPropagation(); openEntity(el.dataset.kind, el.dataset.name); break;
      case 'pause': {
        const kind = el.dataset.kind, name = el.dataset.name, isA = kind === 'agents', store = isA ? S.paused : S.restricted;
        if (store[name]) { delete store[name]; refreshDrawer(); renderEntity(kind); toast(`${esc(name)} ${isA ? 'resumed' : 'restriction lifted'}`); break; }
        confirmDialog({ title: isA ? `Pause ${name}?` : `Restrict access to ${name}?`, body: isA ? 'New intents that would use this agent are held until you resume it. Running steps finish first.' : 'Agents can no longer call this app. Calls in progress are stopped.', action: isA ? 'Pause agent' : 'Restrict access', destructive: true,
          onOk: () => { store[name] = true; refreshDrawer(); renderEntity(kind); toast(`${esc(name)} ${isA ? 'paused' : 'restricted'} <span class="muted">· logged</span>`, () => { delete store[name]; refreshDrawer(); renderEntity(kind); }); } });
        break;
      }
      case 'set-owner': {
        const name = el.dataset.name;
        assignPop(el, null, who => { if (!who) return; S.owners[name] = teamBy(who).name; refreshDrawer(); renderEntity('agents'); toast(`${esc(teamBy(who).name)} now owns ${esc(name)} <span class="muted">· logged</span>`, () => { delete S.owners[name]; refreshDrawer(); renderEntity('agents'); }); });
        break;
      }
      case 'mode': { const k = el.dataset.kind === 'agents' ? 'agentsMode' : 'appsMode'; S[k] = el.dataset.k; renderEntity(el.dataset.kind); break; }
      case 'risk': { const k = el.dataset.kind === 'agents' ? 'agentRisk' : 'appRisk'; S[k] = S[k] === el.dataset.k ? null : el.dataset.k; hideTip(); renderEntity(el.dataset.kind); break; }
      case 'viewall-intents': openSheet({ kind: 'intents', tab: S.tab }); break;
      case 'viewall-incidents': openSheet({ kind: 'intents', tab: 'open' }); break;
      case 'inc-cat': S.incCat = el.dataset.k; renderIntentsRight(); break;
      case 'inc-sort': {
        if (popAnchor === el) { closePop(); break; }
        const p = openPop(el, `<div class="ptitle">Sort</div>${[['newest', 'Newest'], ['severity', 'Severity']].map(([k, l]) => `<button class="mi" data-s="${k}">${l}${S.incSort === k ? `<span class="check">${icon('check')}</span>` : ''}</button>`).join('')}`, { width: 180 });
        p.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.incSort = b.dataset.s; closePop(); renderIntentsRight(); });
        break;
      }
      case 'viewall-agents': openSheet({ kind: 'agents', risk: S.agentRisk }); break;
      case 'viewall-apps': openSheet({ kind: 'apps', risk: S.appRisk }); break;
      case 'close-sheet': closeSheet(); break;
      case 'close-drawer': closeDrawer(); break;
      case 'page': { const c = sheetCtx; c.page = Math.max(0, c.page + +el.dataset.d); renderSheet(); $('.sheet .sb').scrollTop = 0; break; }
      case 'sheet-risk': { sheetCtx.risk = sheetCtx.risk === el.dataset.k ? null : el.dataset.k; sheetCtx.page = 0; renderSheet(); break; }
      case 'palette': openPalette(); break;
      case 'inbox': popAnchor === el ? closePop() : inboxPop(el); break;
      case 'home': if (window.INTENTS && window.INTENTS.isOpen()) { if (askOpen) window.ASK.close(); window.INTENTS.close(); break; } if (window.AGENTS_PAGE && window.AGENTS_PAGE.isOpen()) { if (askOpen) window.ASK.close(); window.AGENTS_PAGE.close(); break; } if (askOpen) window.ASK.close(); else window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'nav': if (el.dataset.page === 'Intents' && window.INTENTS) { if (drawerEl) closeDrawer(); window.INTENTS.open(); break; } if (el.dataset.page === 'Agents' && window.AGENTS_PAGE) { if (drawerEl) closeDrawer(); window.AGENTS_PAGE.open(el.dataset.name); break; } toast(`${esc(el.dataset.page)} isn’t part of this Home prototype`); break;
      case 'view-blocked': clearFilters(); goTab('blocked'); break;
      case 'view-agents': S.agentsMode = 'incidents'; S.agentRisk = null; renderEntity('agents'); flash('#agents'); break;
      case 'view-finance': openSheet({ kind: 'apps', only: ['SAP ERP · finance', 'Stripe', 'Workday', 'Gmail'], title: 'Finance apps' }); break;
      case 'workspace': {
        const p = openPop(el, `<div class="ptitle">Workspaces</div><button class="mi"><span class="avatar" style="border-radius:5px;background:var(--primary);color:#fff">A</span>AgentDNA<span class="check">${icon('check')}</span></button><button class="mi" data-ws><span class="avatar" style="border-radius:5px">S</span>AgentDNA sandbox</button>`, { align: 'left' });
        p.querySelector('[data-ws]').onclick = () => { closePop(); toast('Switching workspaces isn’t part of this prototype'); };
        break;
      }
      case 'account': {
        const cur = document.documentElement.dataset.view || 'standard';
        const views = [['standard', 'Standard', 'Every detail in colour'], ['focus', 'Status focus', 'Status first, the rest recedes']];
        const p = openPop(el, `<div class="ptitle">Home view</div>${views.map(([k, l, d]) => `<button class="mi view" role="menuitemradio" aria-checked="${cur === k}" data-view="${k}"><span class="txt"><b>${l}</b><span class="vdesc">${d}</span></span>${cur === k ? `<span class="check">${icon('check')}</span>` : '<span class="ck-space"></span>'}</button>`).join('')}<hr><button class="mi" data-x>Profile</button><button class="mi" data-x>Keyboard shortcuts<span class="sub">?</span></button><hr><button class="mi" data-x>Sign out</button>`, { align: 'left' });
        p.style.top = (el.getBoundingClientRect().top - p.offsetHeight - 6) + 'px';
        p.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { closePop(); setView(b.dataset.view); });
        p.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { closePop(); toast(`${b.textContent.replace('?', '')} isn’t part of this prototype`); });
        break;
      }
    }
  });

  document.addEventListener('focusin', e => { const l = e.target.closest && e.target.closest('[data-list]'); if (l) showTipAt(l, listTip(l)); });
  document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-list]')) hideTip(); });
  window.addEventListener('scroll', hideTip, true);
  // Keyboard
  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palEl ? closePalette() : openPalette(); return; }
    if (e.key === 'Escape') {
      if (dlgEl) return closeDialog();
      if (popEl) return closePop();
      if (palEl) return closePalette();
      if (drawerEl) return closeDrawer();
      if (sheetEl) return closeSheet();
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (window.ASK && window.ASK.isOpen()) { if (e.key === '/' && !drawerEl && !sheetEl && !palEl) { e.preventDefault(); window.ASK.focus(); } return; }
    if (e.key === '/') { e.preventDefault(); openPalette(); }
    if (!drawerEl && !sheetEl && !palEl && !(window.AGENTS_PAGE && window.AGENTS_PAGE.isOpen()) && !(window.INTENTS && window.INTENTS.isOpen())) {
      if (e.key === '1') setRange('24h'); if (e.key === '2') setRange('7d'); if (e.key === '3') setRange('30d');
    }
  });

  // Live: new intents keep arriving on the 24h view
  setInterval(() => {
    if (!S.live || S.custom || S.range !== '24h' || document.hidden) return;
    const r = Math.random();
    if (r < .62) S.bump[0] += 1 + Math.floor(Math.random() * 3); else if (r < .9) S.bump[1] += 1; else S.bump[2] += 1;
    const rr = range(), sp = rr.split, tot = sp[0] + sp[1] + sp[2], pct = D.largestRemainder(sp);
    $('#totalTxt').textContent = fmt(tot); const it = $('#incTotal'); if (it) it.textContent = fmt(sp[1] + sp[2]); $('#capA').textContent = fmt(sp[0]); $('#capB').textContent = fmt(tot);
    document.querySelectorAll('.legend3 button').forEach((b, i) => { b.querySelector('b').textContent = fmt(sp[i]); b.querySelector('.val span').textContent = pct[i] + '%'; });
    document.querySelectorAll('.tab .n').forEach((n, i) => n.textContent = fmt(tabCount(['all', 'open', 'blocked'][i])));
    const lnk = $('[data-act="viewall-intents"]'); if (lnk) lnk.firstChild.textContent = `View all ${fmt(tabCount(S.tab))} ${S.tab === 'all' ? 'intents' : S.tab === 'open' ? 'open intents' : 'blocked intents'}`;
    animateGauge(sp.map(v => v / tot), pct[0]);
  }, 6000);

  // Home view: 'standard' or 'focus' (status first). Pure CSS switch, remembered per browser.
  function setView(v, quiet) {
    document.documentElement.dataset.view = v;
    try { localStorage.setItem('agentdna.homeView', v); } catch (e) {}
    if (!quiet) toast(v === 'focus' ? 'Status focus on · switch back from your profile' : 'Standard view on');
  }
  let savedView = 'standard';
  try { savedView = localStorage.getItem('agentdna.homeView') || 'standard'; } catch (e) {}
  const qv = new URLSearchParams(location.search).get('view'); if (qv) savedView = qv;
  setView(savedView === 'focus' ? 'focus' : 'standard', true);

  // Bridge for Ask ADNA (ask.js)
  window.ADNA = {
    toast,
    inspect: id => openIntent(findIntent(id)),
    entity: (kind, name) => openEntity(kind, name),
  };

  // Boot
  renderShell();
  $('#intents').innerHTML = '<div class="left"></div><div class="right"></div>';
  renderAll();
})();
