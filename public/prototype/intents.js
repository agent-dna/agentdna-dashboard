/* AgentDNA · Intents list (Figma 1076:548) + intent page (Figma Section 9 · 1013:449 / 1014:2 / 1014:624). */
(function () {
  const DATA = window.INTENTS_DATA; if (!DATA) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const toast = m => window.ADNA && window.ADNA.toast && window.ADNA.toast(m);
  const A = 'assets/intents/';
  const img = (n, s, cls = '') => `<img class="ii ${cls}" src="${A}${n}.svg" width="${s}" height="${s}" alt="">`;

  const RANGE0 = DATA.LIVE ? 'all' : '24h'; // LIVE DATA: real intents can all be older than 30 days, so start from all of them
  const st = { open: false, range: RANGE0, tab: 'all', q: '', f: { code: false, low: false }, cur: null, mode: 'details', hop: 25, dtab: 'chain', legs: {}, msg: 'read', raw: false, reviewed: false, playing: null, speed: 1, zoom: 1 };
  let mainEl = null, pop = null;

  // ---------------- Shell ----------------
  function ensureMain() {
    if (mainEl) return mainEl;
    mainEl = document.createElement('main'); mainEl.className = 'main in-main'; mainEl.hidden = true; mainEl.setAttribute('aria-label', 'Intents');
    const home = document.querySelector('main.main:not(.ask-main):not(.ag-main):not(.in-main)'); home.after(mainEl);
    mainEl.addEventListener('click', onClick);
    return mainEl;
  }
  function navCurrent(on) {
    $$('.sidebar [aria-current]').forEach(b => b.removeAttribute('aria-current'));
    const b = $(on ? '.sidebar [data-page="Intents"]' : '.sidebar [data-act="home"]'); if (b) b.setAttribute('aria-current', 'page');
  }
  const setHash = h => { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {} };
  function open(id) {
    ensureMain();
    if (window.ASK && window.ASK.isOpen()) window.ASK.close();
    if (window.AGENTS_PAGE && window.AGENTS_PAGE.isOpen()) window.AGENTS_PAGE.close();
    $$('main.main:not(.in-main)').forEach(m => { m.hidden = true; });
    mainEl.hidden = false; st.open = true; navCurrent(true);
    if (id) showIntent(DATA.LIVE ? id : +id || 1); else showList(); // LIVE DATA
    window.scrollTo(0, 0);
  }
  function close() {
    if (!st.open) return; stopPlay(); closePop();
    mainEl.hidden = true; st.open = false;
    const home = document.querySelector('main.main:not(.ask-main):not(.ag-main):not(.in-main)'); if (home) home.hidden = false;
    navCurrent(false); setHash('');
  }

  // ---------------- List · table in the style of Searchable's sources table (Mobbin 1dc89ad9) ----------------
  // Two layouts, switched from the pencil (Edit view) at the table's corner or with V:
  //   apps: # · Apps · Prompt · Result · Code · Agents · Created by · View
  //   code: # · Code · Prompt · Result · Apps · Agents · Created by · View
  const RES = { successful: ['result-ok', 'Successful'], warning: ['result-warning', 'Warning'], blocked: ['result-blocked', 'Blocked'] };
  const lhiBand = v => v < 5 ? 'i-r' : v < 7 ? 'o' : v < 8 ? 'y' : 'g';
  // Who asked and what they asked: SPEC per row; row 11 is the Figma hero intent.
  const HERO_SPEC = { owner: 'Shreya', verified: true, prompt: 'Investigate card dispute DSP-1 under the bank’s dispute policy, and carry out the outcome: credit and chargeback, or decline the claim.' };
  // Error-code severity: red = most dangerous, orange = went through or low risk.
  const SEV = {
    c: ['Critical', 'The agent acted against what was asked: impersonation, drift toward a change nobody requested, or data leaving to an unknown host.'],
    h: ['High', 'A weak or misused credential was stopped before it did anything.'],
    l: ['Low', 'Allowed or advisory, or a routine whitelist block.'],
  };
  const SEVOF = { 5103: 'c', 3101: 'c', 5101: 'c', 5105: 'h', 5104: 'h', 5107: 'h', 1001: 'l', 3408: 'l', 3201: 'l' };
  const SEVRANK = { c: 0, h: 1, l: 2, none: 3 }, RESRANK = { blocked: 0, warning: 1, successful: 2 };
  const LOGO = { GitHub: 'github.png', 'GitHub MCP': 'github.png', Slack: 'slack.png', Stripe: 'stripe.png', Gmail: 'gmail.png', Workday: 'workday.png', Jira: 'jira.png', Confluence: 'confluence.png', Salesforce: 'salesforce.png', HubSpot: 'hubspot.png', Snowflake: 'snowflake.png', Dropbox: 'dropbox.png', OneDrive: 'onedrive.svg', Zendesk: 'zendesk.png', Drive: 'drive.png', Notion: 'notion.png' };
  const logo = (name, s = 18) => LOGO[name] ? `<img class="ix-logo" src="assets/logos/${LOGO[name]}" width="${s}" height="${s}" alt="">` : `<span class="ix-logo ix-lt" style="width:${s}px;height:${s}px">${esc(name[0])}</span>`;
  // Each row: u = its own id (URL #intents/<u>), i = the intent template it was built from (model, prompt, owner).
  // Rows 1–17 are the latest 24 hours. Older rows are earlier runs of the recurring intents (daily triage, signup numbers,
  // weekly revenue, Jira clean-ups…), so a date filter has history to work on. One-off intents never repeat.
  const BASE = new Date(2026, 11, 10, 9, 42, 0); // demo "now"
  const AGO_MIN = [2, 9, 17, 26, 41, 58, 75, 96, 124, 151, 183, 222, 270, 318, 401, 488, 590];
  const RECUR = [3, 7, 12, 6, 13, 9, 5, 16];
  const HIST = (() => { let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, out = [];
    for (let d = 1; d <= 29; d++) { const c = 3 + Math.floor(rnd() * 4), used = new Set(); for (let j = 0; j < c; j++) { let tp = RECUR[Math.floor(rnd() * RECUR.length)]; if (used.has(tp)) continue; used.add(tp); out.push({ tpl: tp, m: d * 1440 + Math.floor(rnd() * 1380) + 30 }); } }
    return out.sort((x, y) => x.m - y.m); })();
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p2 = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const dayLabel = d => `${MON[d.getMonth()]} ${d.getDate()}`;
  function timeOf(m, jit) {
    const d = new Date(BASE.getTime() - (m * 60 + jit) * 1000), clock = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    const ago = m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`;
    return { m, d, key: dayKey(d), date: dayLabel(d), clock, sub: m < 1440 ? clock : `${dayLabel(d)}, ${clock}`, full: `${dayLabel(d)}, ${clock}:${p2(d.getSeconds())}`, ago };
  }
  function applyTime(model, t) {
    const s0 = new Date(t.d.getTime() - Math.ceil(model.T || 0) * 1000);
    model.date = t.date; model.ago = t.ago; model.start = [s0.getHours(), s0.getMinutes(), s0.getSeconds()];
    return model;
  }
  function rowOf(i, u, t) {
    const r = DATA.ROWS[i], sp = SPEC[i] || HERO_SPEC, ags = r[4].slice().sort((a, b) => a[1] - b[1]);
    return { i, u, n: u, res: r[0], apps: r[1], code: r[2], label: r[3], sev: r[2] ? SEVOF[r[2]] || 'l' : 'none', agents: ags, minLhi: ags[0][1], owner: sp.owner, verified: !!sp.verified, prompt: sp.prompt, agentsOrig: r[4], inter: interOf(i), t };
  }
  let ALLROWS = null;
  // LIVE DATA: /live-data.js sets DATA.LIVE = { rows, message }. Without it, everything below is the sample data.
  const allRows = () => DATA.LIVE ? DATA.LIVE.rows : ALLROWS || (ALLROWS = DATA.ROWS.map((r, i) => rowOf(i, i + 1, timeOf(AGO_MIN[i], (i * 37) % 50))).concat(HIST.map((h, k) => rowOf(h.tpl, 18 + k, timeOf(h.m, (k * 23) % 59)))));
  // When: "is within" the range chip, or on / before / after / between calendar days
  st.when = { op: 'within', d: '', a: '', b: '' };
  const WITHIN_MIN = { '24h': 1440, '7d': 10080, '30d': 43200, all: Infinity }; // LIVE DATA: added all
  function whenTest(r) {
    const w = st.when, k = r.t.key;
    if (w.op === 'within') return r.t.m < WITHIN_MIN[st.range];
    if (w.op === 'on') return !w.d || k === w.d;
    if (w.op === 'before') return !w.d || k < w.d;
    if (w.op === 'after') return !w.d || k > w.d;
    if (!w.a) return true; const b = w.b || w.a; return k >= w.a && k <= b;
  }
  const keyLabel = k => { const [y, m, d] = k.split('-').map(Number); return `${MON[m - 1]} ${d}`; };
  function whenLabel() {
    const w = st.when;
    if (w.op === 'within') return RANGES[st.range];
    if (w.op === 'between') return w.a ? (w.b && w.b !== w.a ? `${keyLabel(w.a)} – ${keyLabel(w.b)}` : `On ${keyLabel(w.a)}`) : 'Pick dates';
    return w.d ? `${{ on: 'On', before: 'Before', after: 'After' }[w.op]} ${keyLabel(w.d)}` : 'Pick a date';
  }
  const rows = () => allRows().filter(whenTest);
  // Interactions per intent = steps in its model (each has its own interaction ID on the intent page). Cached.
  const INTER = {};
  function interOf(i) { if (!(i in INTER)) INTER[i] = i === HERO_ROW ? DATA.HOPS.length : genModel(i).hops.length; return INTER[i]; }

  const IP = {
    chevD: '<path d="m6 9 6 6 6-6"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>', pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    sort: '<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>', up: '<path d="m8 14 4-4 4 4"/>', down: '<path d="m8 10 4 4 4-4"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', key: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>', flag: '<path d="M4 21V4M4 4h12l-2 4 2 4H4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V5M9.5 13.5v1M14.5 13.5v1"/>',
    app: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    circle: '<circle cx="12" cy="12" r="8"/><path d="m9 12 2 2 4-4"/>', hash: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>', text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
    gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="m12 16 4-5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', arrowU: '<path d="M12 19V5M6 11l6-6 6 6"/>', chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>', arrowD: '<path d="M12 5v14M6 13l6 6 6-6"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', grip: '<circle cx="9" cy="6" r="1.3" fill="currentColor"/><circle cx="15" cy="6" r="1.3" fill="currentColor"/><circle cx="9" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="12" r="1.3" fill="currentColor"/><circle cx="9" cy="18" r="1.3" fill="currentColor"/><circle cx="15" cy="18" r="1.3" fill="currentColor"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  const xi = (n, c = '') => `<svg class="ix-i ${c}" viewBox="0 0 24 24" aria-hidden="true">${IP[n] || ''}</svg>`;
  const tip = t => `<span class="ix-tip" tabindex="0" data-tip="${esc(t)}" aria-label="${esc(t)}">${xi('info')}</span>`;

  // View settings persist per viewer (best effort).
  const VKEY = 'adna.intents.view';
  const V = (() => { const d = { layout: 'apps', density: 'comfortable', orders: {}, cols: { prompt: true, n: true, result: true, code: true, by: true, time: true } }; try { const s = JSON.parse(localStorage.getItem(VKEY) || 'null'); if (s) return { ...d, ...s, orders: { ...(s.orders || {}) }, cols: { ...d.cols, ...(s.cols || {}) } }; } catch (e) {} return d; })();
  delete V.cols.apps; delete V.cols.agents; // Apps and Agents always show; older saved views may have hidden them.
  const saveV = () => { try { localStorage.setItem(VKEY, JSON.stringify(V)); } catch (e) {} };
  // ---- Filters + sorts, modelled on Notion's database view (Mobbin: Notion filter + sort menus) ----
  // Simple filters are chips ("Severity: Critical, High ▾"); an advanced filter is one "N rules" chip with Where / And / Or rows.
  // Sorts are an ordered list ("↓ When ▾" or "⇅ 2 sorts ▾"); the first sort wins, the next breaks ties.
  const ls = { sorts: [{ k: 'time', dir: 1 }], group: 'none' };
  const FL = { chips: [], adv: null };
  let fid = 0;
  const RANGES = { '24h': 'Last 24 hours', '7d': 'Last 7 days', '30d': 'Last 30 days', ...(DATA.LIVE && { all: 'All time' }) }; // LIVE DATA: added all
  const uniq = a => [...new Set(a)].sort((x, y) => String(x).localeCompare(String(y)));
  const PROPS = {
    res: { l: 'Result', ic: 'circle', type: 'select', get: r => [r.res], opts: () => [['blocked', 'Blocked'], ['warning', 'Warning'], ['successful', 'Successful']], tag: v => `<span class="ix-badge ${v}">${RES[v][1]}</span>` },
    sev: { l: 'Severity', ic: 'shield', type: 'select', get: r => [r.sev], opts: () => [['c', 'Critical'], ['h', 'High'], ['l', 'Low'], ['none', 'No code']], tag: (v, l) => v === 'none' ? `<span class="nm">No code</span>` : `<span class="ix-code sev-${v}">${l}</span>` },
    code: { l: 'Code', ic: 'hash', type: 'select', get: r => [r.code ? String(r.code) : 'none'], opts: () => uniq(rows().filter(r => r.code).map(r => `${r.code}|${r.label}`)).map(x => x.split('|')).concat([['none', 'No code']]), tag: (v, l) => v === 'none' ? `<span class="nm">No code</span>` : `<span class="ix-code sev-${SEVOF[v] || 'l'}">${v}</span><span class="nm">${esc(l)}</span>` },
    apps: { l: 'Apps', ic: 'app', type: 'select', get: r => r.apps.map(a => a[0]), opts: () => uniq(rows().flatMap(r => r.apps.map(a => a[0]))).map(v => [v, v]), tag: v => `${logo(v, 16)}<span class="nm">${esc(v)}</span>` },
    agents: { l: 'Agents', ic: 'bot', type: 'select', get: r => r.agents.map(a => a[0]), opts: () => uniq(rows().flatMap(r => r.agents.map(a => a[0]))).map(v => [v, v]), tag: v => `${xi('bot')}<span class="nm">${esc(v)}</span>` },
    by: { l: 'Created by', ic: 'user', type: 'select', get: r => [r.owner], opts: () => uniq(rows().map(r => r.owner)).map(v => [v, v]), tag: v => `<span class="av">${esc(v[0])}</span><span class="nm">${esc(v)}</span>` },
    prompt: { l: 'Prompt', ic: 'text', type: 'text', get: r => r.prompt },
    n: { l: 'Interactions', ic: 'hash', type: 'number', get: r => r.inter },
    lhi: { l: 'Lowest agent LHI', ic: 'gauge', type: 'number', get: r => r.minLhi },
  };
  const OPS = { select: [['is', 'is'], ['not', 'is not']], text: [['has', 'contains'], ['nhas', 'does not contain']], number: [['gte', '≥'], ['lte', '≤'], ['eq', '='], ['gt', '>'], ['lt', '<']] };
  const newRule = k => ({ id: ++fid, k, op: OPS[PROPS[k].type][0][0], vals: [], text: '', num: '' });
  const ruleOn = f => PROPS[f.k].type === 'select' ? f.vals.length > 0 : PROPS[f.k].type === 'text' ? !!f.text.trim() : f.num !== '' && !isNaN(+f.num);
  function ruleTest(f, r) {
    if (!ruleOn(f)) return true;
    const P = PROPS[f.k];
    if (P.type === 'select') { const g = P.get(r), any = f.vals.some(v => g.includes(v)); return f.op === 'not' ? !any : any; }
    if (P.type === 'text') { const h = P.get(r).toLowerCase().includes(f.text.trim().toLowerCase()); return f.op === 'nhas' ? !h : h; }
    const x = P.get(r), y = +f.num; return { gte: x >= y, lte: x <= y, eq: x === y, gt: x > y, lt: x < y }[f.op];
  }
  const advOn = () => FL.adv && FL.adv.rules.some(ruleOn);
  const advTest = r => { if (!advOn()) return true; const on = FL.adv.rules.filter(ruleOn); return FL.adv.conj === 'or' ? on.some(f => ruleTest(f, r)) : on.every(f => ruleTest(f, r)); };
  const nFilters = () => FL.chips.filter(ruleOn).length + (advOn() ? FL.adv.rules.filter(ruleOn).length : 0);
  function chipText(f) {
    const P = PROPS[f.k];
    if (!ruleOn(f)) return `<b>${P.l}</b>`;
    if (P.type === 'select') { const m = new Map(P.opts()); return `<b>${P.l}${f.op === 'not' ? ' is not' : ''}:</b> ${esc(f.vals.map(v => f.k === 'code' && v !== 'none' ? v : m.get(v) || v).join(', '))}`; }
    if (P.type === 'text') return `<b>${P.l}${f.op === 'nhas' ? ' doesn’t contain' : ' contains'}:</b> “${esc(f.text.trim())}”`;
    return `<b>${P.l}</b> ${OPS.number.find(o => o[0] === f.op)[1]} ${esc(f.num)}`;
  }
  const SORTP = {
    time: { l: 'When', ic: 'clock', dirs: ['Newest first', 'Oldest first'], key: r => r.t.m },
    n: { l: 'Interactions', ic: 'hash', dirs: ['Fewest first', 'Most first'], key: r => r.inter },
    sev: { l: 'Severity', ic: 'shield', dirs: ['Most severe first', 'Least severe first'], key: r => SEVRANK[r.sev] },
    res: { l: 'Result', ic: 'circle', dirs: ['Blocked first', 'Successful first'], key: r => RESRANK[r.res] },
    lhi: { l: 'Lowest agent LHI', ic: 'gauge', dirs: ['Riskiest first', 'Healthiest first'], key: r => r.minLhi },
    by: { l: 'Created by', ic: 'user', dirs: ['A → Z', 'Z → A'], key: r => r.owner.toLowerCase() },
    prompt: { l: 'Prompt', ic: 'text', dirs: ['A → Z', 'Z → A'], key: r => r.prompt.toLowerCase() },
    code: { l: 'Code', ic: 'hash', dirs: ['Lowest first', 'Highest first'], key: r => r.code || 1e9 },
  };
  // Arrow direction shown for a sort: "newest first" on When reads as down, everything else ascending = up.
  const sortArrow = s => (s.dir > 0) !== (s.k === 'time') ? 'up' : 'down';
  const isDefault = () => st.when.op === 'within' && st.range === RANGE0 && !FL.chips.length && !FL.adv && ls.sorts.length === 1 && ls.sorts[0].k === 'time' && ls.sorts[0].dir === 1;

  function visibleRows() {
    const q = st.q.toLowerCase().trim();
    const l = rows().filter(r => (st.tab === 'all' || r.res === st.tab)
      && (!q || [r.prompt, r.owner, r.apps.map(a => a[0]).join(' '), r.agents.map(a => a[0]).join(' '), r.code || '', r.label || '', SEV[r.sev] ? SEV[r.sev][0] : ''].join(' ').toLowerCase().includes(q))
      && FL.chips.every(f => ruleTest(f, r)) && advTest(r));
    l.sort((a, b) => { for (const s of ls.sorts) { const x = SORTP[s.k].key(a), y = SORTP[s.k].key(b); if (x < y) return -s.dir; if (x > y) return s.dir; } return a.n - b.n; });
    return l;
  }

  // Columns: key → [header, width, tooltip, sort key]
  const COLS = {
    n: ['#', '48px', 'Interactions: how many interactions the agents made for this intent: each call between a person, an agent, the gateway or an app. Open the intent to replay them one by one.', 'n'],
    apps: ['Apps', '132px', 'Apps the intent touched. A pencil on a logo means it wrote to that app.', ''],
    code: ['Code', '168px', 'Why AgentDNA stopped or flagged it. Red = critical, red-orange = high, orange = low. No code means nothing went wrong.', 'sev'],
    prompt: ['Prompt', 'minmax(220px, 1fr)', 'What the person asked the agents to do.', ''],
    result: ['Result', '100px', 'Blocked: AgentDNA stopped it. Warning: it went through, but take a look. Successful: done, no issues.', 'res'],
    agents: ['Agents · LHI', '192px', 'Agents that worked on it, riskiest first. LHI is each agent’s score out of 10; lower is riskier.', 'lhi'],
    by: ['Created by', '112px', 'The person who started the intent. A blue tick means they signed in through your identity provider.', 'by'],
    time: ['When', '92px', 'When the intent finished. The list shows the newest first; click to flip to oldest first.', 'time'],
    view: ['', '40px', '', ''],
  };
  // Column order: the layout's default, overridden by what the viewer dragged. # stays first, View stays last.
  // # (interactions) sits right after the prompt by default and can be dragged like any other column; View stays last.
  const FIXED = new Set(['view']);
  const baseOrder = () => V.layout === 'code' ? ['code', 'prompt', 'n', 'result', 'apps', 'agents', 'by', 'time', 'view'] : ['apps', 'prompt', 'n', 'result', 'code', 'agents', 'by', 'time', 'view'];
  function fullOrder() {
    const def = baseOrder(), o = ((V.orders || {})[V.layout] || []).filter(k => def.includes(k) && !FIXED.has(k));
    // a column missing from a saved order goes right after its default neighbour
    def.forEach((k, i) => { if (FIXED.has(k) || o.includes(k)) return; const prev = def.slice(0, i).reverse().find(x => o.includes(x)); o.splice(prev ? o.indexOf(prev) + 1 : 0, 0, k); });
    return [...o, 'view'];
  }
  const order = () => fullOrder().filter(k => !(k in V.cols) || V.cols[k]);
  function saveOrder(vis) {
    const full = fullOrder(), out = vis.filter(k => !FIXED.has(k));
    full.filter(k => !FIXED.has(k) && !out.includes(k)).forEach(k => { const prev = full.slice(0, full.indexOf(k)).reverse().find(x => out.includes(x)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, k); });
    V.orders = { ...(V.orders || {}), [V.layout]: out }; saveV();
  }

  function cell(k, r) {
    switch (k) {
      case 'n': return `<span class="c-n" title="${r.inter} interactions">${fmt(r.inter)}</span>`;
      case 'apps': return `<span class="c-apps">${r.apps.slice(0, 3).map(a => `<span class="ix-ap" title="${esc(a[0])} · ${a[1] === 'w' ? 'wrote to it' : 'read from it'}">${logo(a[0])}${a[1] === 'w' ? `<i>${xi('pencil')}</i>` : ''}</span>`).join('')}${r.apps.length > 3 ? `<span class="ix-more" title="${esc(r.apps.slice(3).map(a => a[0]).join(', '))}">+${r.apps.length - 3}</span>` : ''}</span>`;
      case 'code': return r.code ? `<span class="c-code"><span class="ix-code sev-${r.sev}" title="${SEV[r.sev][0]}: ${esc(SEV[r.sev][1])}">${r.code}</span><span class="lb" title="${esc(r.label)}">${esc(r.label)}</span></span>` : `<span class="c-code"><span class="ix-nil">—</span></span>`;
      case 'prompt': return `<span class="c-pr" title="${esc(r.prompt)}"><span class="t">${esc(r.prompt)}</span></span>`;
      case 'result': return `<span><span class="ix-badge ${r.res}">${RES[r.res][1]}</span></span>`;
      case 'agents': { const a = r.agents[0], more = r.agents.slice(1); return `<span class="c-ag"><span class="ix-ag">${xi('bot')}${esc(a[0])}</span><span class="lhi ${lhiBand(a[1])}">${a[1].toFixed(1)}</span>${more.length ? `<span class="ix-more" title="${esc(more.map(x => `${x[0]} ${x[1].toFixed(1)}`).join(', '))}">+${more.length}</span>` : ''}</span>`; }
      case 'by': return `<span class="c-by"><span class="av">${esc(r.owner[0])}</span>${esc(r.owner)}${r.verified ? img('verified', 12) : ''}</span>`;
      case 'time': return `<span class="c-time" title="Finished ${r.t.full}"><b>${r.t.ago}</b><em>${r.t.sub}</em></span>`;
      case 'view': return `<span class="c-view"><button class="ix-go" data-in="row" data-u="${r.u}" tabindex="-1" aria-label="Open intent" title="Open">${xi('chevR')}</button></span>`;
    }
  }
  // Prompt is the flexible column; when it's hidden, Agents takes up the spare width instead.
  const gridCols = () => { const o = order(), np = !o.includes('prompt'); return o.map(k => np && k === 'agents' ? 'minmax(192px, 1fr)' : COLS[k][1]).join(' '); };
  function headHTML() {
    return `<div class="ix-hr" role="row" style="grid-template-columns:${gridCols()}">${order().map(k => { const [l, , t, s] = COLS[k], so = s && ls.sorts.find(x => x.k === s), on = !!so, mv = !FIXED.has(k);
      return `<span role="columnheader" data-c="${k}" class="h-${k}${mv ? ' mv' : ''}"${mv ? ` tabindex="0" aria-label="${esc(l)} column. Drag, or press Alt and an arrow key, to move it." title="${t ? esc(t) + ' ' : ''}Drag to move this column."` : ''}>${mv ? `<svg class="ix-i grip" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/></svg>` : ''}${s ? `<button class="ix-sort ${on ? 'on' : ''}" data-in="sort" data-k="${s}">${l}${xi(on ? sortArrow(so) : 'sort')}${on && ls.sorts.length > 1 ? `<em class="nx-si">${ls.sorts.indexOf(so) + 1}</em>` : ''}</button>` : `<span>${l}</span>`}</span>`; }).join('')}</div>`;
  }
  const rowHTML = r => `<div class="ix-r" role="row" tabindex="0" data-in="row" data-u="${r.u}" style="grid-template-columns:${gridCols()}">${order().map(k => cell(k, r).replace('<span', `<span data-c="${k}"`)).join('')}</div>`;

  // ---- Drag a column header to move the whole column. Pointer-driven so it tracks the cursor 1:1;
  //      the dragged column lifts, the others slide aside, and on drop it eases into its slot. ----
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';
  function bindColumnDrag(tbl) {
    const hr = $('.ix-hr', tbl); if (!hr) return;
    hr.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.ix-tip')) return;
      const h = e.target.closest('span[data-c]'); if (!h || FIXED.has(h.dataset.c)) return;
      const x0 = e.clientX, y0 = e.clientY; let d = null;
      const move = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!d) { if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return; d = startDrag(tbl, h.dataset.c); d.gx = x0 - d.me.l; d.y0 = y0; } ev.preventDefault(); d.cx = ev.clientX; d.cy = ev.clientY; d.raf && cancelAnimationFrame(d.raf); d.raf = requestAnimationFrame(() => dragTo(d, dx, dy)); };
      const up = e2 => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', key, true);
        if (!d) return;
        const stop = ce => { ce.stopPropagation(); ce.preventDefault(); }; addEventListener('click', stop, true); setTimeout(() => removeEventListener('click', stop, true), 0);
        dropDrag(d, e2 && e2.type === 'pointerup');
      };
      const key = ev => { if (ev.key === 'Escape' && d) { ev.preventDefault(); ev.stopPropagation(); d.over = false; d.tear = false; d.target = d.i; up({ type: 'cancel' }); } };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', key, true);
    });
    hr.addEventListener('keydown', e => {
      if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const h = e.target.closest('span[data-c]'); if (!h || FIXED.has(h.dataset.c)) return;
      e.preventDefault(); e.stopPropagation();
      const o = order(), i = o.indexOf(h.dataset.c), j = i + (e.key === 'ArrowRight' ? 1 : -1); if (j < 0 || j > o.length - 2) return;
      [o[i], o[j]] = [o[j], o[i]]; saveOrder(o); renderRows();
      const n = $(`.ix-hr > span[data-c="${h.dataset.c}"]`, mainEl); if (n) n.focus();
    });
  }
  function startDrag(tbl, key) {
    const o = order(), tb = tbl.getBoundingClientRect();
    const cols = o.map(k => { const b = $(`.ix-hr > span[data-c="${k}"]`, tbl).getBoundingClientRect(); return { k, l: b.left, w: b.width, s: 0, els: $$(`[data-c="${k}"]`, tbl) }; });
    const i = o.indexOf(key), me = cols[i];
    const ghost = document.createElement('div'); ghost.className = 'ix-colghost';
    Object.assign(ghost.style, { left: (me.l - tb.left) + 'px', width: me.w + 'px', height: tb.height + 'px' });
    tbl.appendChild(ghost); tbl.classList.add('ix-dragging');
    me.els.forEach(el => el.classList.add('ix-lift'));
    cols.forEach(c => { if (c !== me) c.els.forEach(el => { el.style.transition = `transform .24s ${EASE}`; }); });
    // Pull a column down and it tears off as a chip; drop the chip on the bin to hide that column.
    let bin = null, chip = null;
    if (key in V.cols) {
      const card = $('.ix-card', mainEl).getBoundingClientRect(), hb = $(`.ix-hr > span[data-c="${key}"]`, tbl).getBoundingClientRect();
      bin = document.createElement('div'); bin.className = 'ix-bin'; bin.style.left = (card.left + card.width / 2) + 'px';
      bin.innerHTML = `<span class="ic">${xi('trash')}</span><span><b>Drop to hide this column</b><em>Show it again from ${xi('pencil')} Edit view</em></span>`;
      chip = document.createElement('div'); chip.className = 'ix-colchip'; chip.innerHTML = `${xi('grip')}${esc(COLS[key][0])}`;
      Object.assign(chip.style, { left: hb.left + 'px', top: hb.top + 'px', height: hb.height + 'px' });
      mainEl.appendChild(bin); mainEl.appendChild(chip);
      requestAnimationFrame(() => bin.classList.add('show'));
    }
    return { tbl, o, cols, i, me, ghost, target: i, raf: 0, bin, chip, tear: false, over: false };
  }
  function dragTo(d, dx, dy) {
    const tear = !!d.bin && dy > 40;
    if (tear !== d.tear) {
      d.tear = tear; d.tbl.classList.toggle('ix-torn', tear); d.chip.classList.toggle('show', tear);
      if (tear) { d.me.els.concat(d.ghost).forEach(el => { el.style.transform = ''; }); d.cols.forEach(c => { if (c !== d.me && c.s) { c.s = 0; c.els.forEach(el => { el.style.transform = ''; }); } }); d.target = d.i; }
    }
    if (tear) {
      const hb = d.me.els[0].getBoundingClientRect();
      d.chip.style.translate = `${d.cx - hb.left - 16}px ${d.cy - hb.top - hb.height / 2}px`;
      const r = d.bin.getBoundingClientRect(), pad = 24, over = d.cx > r.left - pad && d.cx < r.right + pad && d.cy > r.top - pad && d.cy < r.bottom + pad;
      if (over !== d.over) { d.over = over; d.bin.classList.toggle('on', over); d.chip.classList.toggle('over', over); }
      return;
    }
    if (d.over) { d.over = false; d.bin && d.bin.classList.remove('on'); d.chip && d.chip.classList.remove('over'); }
    const mov = d.cols.filter(c => !FIXED.has(c.k)), lo = mov[0], hi = mov[mov.length - 1];
    dx = Math.max(lo.l - d.me.l - 12, Math.min(hi.l + hi.w - d.me.w - d.me.l + 12, dx));
    const t = `translate3d(${dx}px,0,0)`; d.me.els.forEach(el => { el.style.transform = t; }); d.ghost.style.transform = t;
    const mid = d.me.l + d.gx + dx; let target = d.i; // the cursor decides where it lands
    d.cols.forEach((c, j) => {
      if (c === d.me || FIXED.has(c.k)) return;
      let s = 0;
      if (j > d.i && mid > c.l + c.w / 2) { s = -d.me.w; target = Math.max(target, j); }
      if (j < d.i && mid < c.l + c.w / 2) { s = d.me.w; target = Math.min(target, j); }
      if (c.s !== s) { c.s = s; const v = s ? `translate3d(${s}px,0,0)` : ''; c.els.forEach(el => { el.style.transform = v; }); }
    });
    d.target = target;
  }
  function dropDrag(d, released) {
    if (d.raf) cancelAnimationFrame(d.raf);
    const binOut = () => { if (!d.bin) return; d.bin.classList.remove('show', 'on'); setTimeout(() => { d.bin.remove(); }, 240); };
    if (d.tear || d.over) {
      const k = d.me.k, hit = released && d.over;
      d.chip.classList.add('back');
      if (hit) { const r = d.bin.getBoundingClientRect(), hb = d.me.els[0].getBoundingClientRect(); d.chip.classList.add('gone'); d.chip.style.translate = `${r.left + r.width / 2 - hb.left - 16}px ${r.top + r.height / 2 - hb.top - hb.height / 2}px`; }
      else { d.chip.classList.remove('show', 'over'); d.chip.style.translate = '0 0'; }
      if (hit) d.me.els.forEach(el => { el.style.transition = 'opacity .18s'; el.style.opacity = '0'; });
      setTimeout(() => {
        d.chip.remove(); binOut(); d.tbl.classList.remove('ix-torn');
        if (hit) {
          V.cols[k] = false; saveV(); renderRows();
          if (window.ADNA && window.ADNA.toast) window.ADNA.toast(`Hid the ${esc(COLS[k][0] === '#' ? 'Interactions (#)' : COLS[k][0])} column <span class="muted">· show it again from Edit view</span>`, () => { V.cols[k] = true; saveV(); renderRows(); });
        } else renderRows();
      }, 220);
      return;
    }
    binOut(); if (d.chip) d.chip.remove();
    const t = d.cols[d.target], off = d.target > d.i ? t.l + t.w - d.me.w - d.me.l : d.target < d.i ? t.l - d.me.l : 0;
    const v = `translate3d(${off}px,0,0)`;
    d.me.els.concat(d.ghost).forEach(el => { el.style.transition = `transform .2s ${EASE}`; el.style.transform = v; });
    d.tbl.classList.add('ix-dropping');
    setTimeout(() => {
      if (d.target !== d.i) { const o = d.o.slice(), [k] = o.splice(d.i, 1); o.splice(d.target, 0, k); saveOrder(o); }
      renderRows();
      if (d.target !== d.i) { const n = $(`.ix-hr > span[data-c="${d.me.k}"]`, mainEl); if (n) { n.classList.add('ix-settle'); setTimeout(() => n.classList.remove('ix-settle'), 600); } }
    }, 210);
  }
  function groupOf(r) {
    if (ls.group === 'res') return [RESRANK[r.res], RES[r.res][1]];
    if (ls.group === 'sev') return [SEVRANK[r.sev], r.sev === 'none' ? 'No code' : SEV[r.sev][0]];
    if (ls.group === 'by') return [r.owner, r.owner];
    return null;
  }

  // ---- Classic layout: the previous list (prompt over code, letter app icons), kept as a third view ----
  const TABICON = { successful: 'ok', warning: 'warning', blocked: 'no' };
  const codeChip = c => { const k = SEVOF[c] || 'l'; return `<span class="code sev-${k}" title="${SEV[k][0]}: ${SEV[k][1]}">${c}</span>`; };
  function classicRows() {
    const q = st.q.toLowerCase();
    return rows().filter(r => (st.tab === 'all' || r.res === st.tab)
      && (!q || [r.prompt, r.owner, r.apps.map(a => a[0]).join(' '), r.agents.map(a => a[0]).join(' '), r.code || '', r.label || ''].join(' ').toLowerCase().includes(q))
      && (!st.f.code || r.code) && (!st.f.low || r.agents.some(a => a[1] < 6)));
  }
  function classicRow(r) {
    const ags = r.agentsOrig.slice(0, 2), gm = r.agentsOrig.length - ags.length, apps = r.apps.slice(0, 4), am = r.apps.length - apps.length;
    return `<div class="in-tr" role="row" tabindex="0" data-in="row" data-u="${r.u}">
      <span class="c-pr">${img(RES[r.res][0], 14)}<span class="sr">${RES[r.res][1]}</span>
        <span class="pr"><b title="${esc(r.prompt)}">${esc(r.prompt)}</b>${r.code ? `<span class="ln">${codeChip(r.code)}<span class="i-lb">${esc(r.label)}</span></span>` : `<span class="ln"><span class="i-none">No code · ${RES[r.res][1].toLowerCase()}</span></span>`}</span></span>
      <span class="i-c-apps">${apps.map(a => `<span class="i-ico" title="${esc(a[0])} · ${a[1] === 'w' ? 'writes' : 'reads'}">${esc(a[0][0])}<i>${img(a[1] === 'w' ? 'writes' : 'reads', 8)}</i></span>`).join('')}${am > 0 ? `<span class="more">+${am}</span>` : ''}</span>
      <span class="c-ag">${ags.map(a => `<span class="ag">${img('agent', 14)}${esc(a[0])}<span class="lhi ${lhiBand(a[1])}">${a[1].toFixed(1)}</span></span>`).join('')}${gm > 0 ? `<span class="more">+${gm}</span>` : ''}</span>
      <span class="c-by"><span class="av">${esc(r.owner[0])}</span>${esc(r.owner)}${r.verified ? img('verified', 12) : ''}</span>
      <span class="c-view"><button class="i-view" data-in="row" data-u="${r.u}">View</button>${img('arrow', 12)}</span>
    </div>`;
  }
  function showClassic() {
    const T = DATA.TOTALS[st.range], lbl = { '24h': 'last 24 hours', '7d': 'last 7 days', '30d': 'last 30 days', all: 'all time' }[st.range];
    const tab = (k, l) => `<button class="${st.tab === k ? 'on' : ''}" data-in="tab" data-k="${k}">${TABICON[k] ? img(TABICON[k], 12) : ''}<b>${l}</b><span>${fmt(T[k])}</span></button>`;
    const nf = st.f.code + st.f.low;
    mainEl.innerHTML = `
      <header class="header in-h"><h1>Intents</h1><div class="right"><div class="seg" role="group" aria-label="Date range">${Object.keys(RANGES).map(k => `<button aria-pressed="${st.range === k}" data-in="range" data-k="${k}">${k === 'all' ? 'All' : k}</button>`).join('')}</div></div></header>
      <div class="in-list">
        <div class="in-find"><p class="s">Finished intents · ${lbl}</p><p class="i-b">${fmt(T.all)} intents · ${fmt(T.blocked)} blocked · ${fmt(T.warning)} warnings</p></div>
        <section class="in-card">
          <div class="in-ch">
            <div class="in-tabs" role="tablist">${tab('all', 'All')}${tab('successful', 'Successful')}${tab('warning', 'Warning')}${tab('blocked', 'Blocked')}</div>
            <span class="i-sp"></span>
            <label class="in-search">${img('search', 13)}<input id="inQ" placeholder="Search prompt, app, agent or person" value="${esc(st.q)}" aria-label="Search prompt, app, agent or person"></label>
            <button class="in-filter ${nf ? 'on' : ''}" data-in="filter">${img('filter', 12)}Filter${nf ? `<span class="i-n">${nf}</span>` : ''}</button>
            <button class="in-filter in-pen" data-in="edit" aria-label="Edit view" title="Edit view (switch layout)">${xi('pencil')}</button>
          </div>
          <div class="in-body" role="table">
            <div class="in-th" role="row"><span>Prompt<em> · code</em></span><span>Apps</span><span>Agents<em> · LHI /10</em></span><span>Created by</span><span></span></div>
            <div id="inRows"></div>
          </div>
        </section>
      </div>`;
    renderClassic();
    const q = $('#inQ', mainEl); q.addEventListener('input', () => { st.q = q.value; renderClassic(); });
  }
  function renderClassic() {
    const l = classicRows(), T = DATA.TOTALS[st.range], el = $('#inRows', mainEl); if (!el) return;
    el.innerHTML = l.length ? l.map(classicRow).join('') + `<div class="in-more">Showing ${l.length} of ${fmt(st.tab === 'all' ? T.all : T[st.tab])}</div>` : '<div class="in-empty">No intents match.</div>';
  }
  function filterPop(btn) {
    closePop(); pop = document.createElement('div'); pop.className = 'in-pop'; pop.dataset.for = 'filter';
    pop.innerHTML = `<button data-f="code" aria-pressed="${st.f.code}"><span class="i-cb"></span>Has a code</button><button data-f="low" aria-pressed="${st.f.low}"><span class="i-cb"></span>An agent’s LHI is below 6</button>`;
    document.body.appendChild(pop); const b = btn.getBoundingClientRect(); pop.style.left = (b.right - 220) + 'px'; pop.style.top = (b.bottom + 6) + 'px';
    pop.addEventListener('click', e => { const t = e.target.closest('[data-f]'); if (!t) return; st.f[t.dataset.f] = !st.f[t.dataset.f]; t.setAttribute('aria-pressed', st.f[t.dataset.f]); renderClassic(); const fb = $('[data-in="filter"]', mainEl); const nf = st.f.code + st.f.low; fb.classList.toggle('on', !!nf); fb.innerHTML = `${img('filter', 12)}Filter${nf ? `<span class="i-n">${nf}</span>` : ''}`; });
  }
  const LAYOUTS = ['apps', 'code', 'classic'], LAYNAME = { apps: 'Apps first', code: 'Code first', classic: 'Classic' };
  function setLayout(k) { const was = V.layout; V.layout = k; saveV(); if ((was === 'classic') !== (k === 'classic')) { const keep = pop; pop = null; showList(); if (keep) { pop = keep; document.body.appendChild(pop); const b = $('[data-in="edit"]', mainEl); if (b) placePop(b, 420, true); } } else renderRows(); }

  function showList() {
    stopPlay(); closePop(); st.cur = null; setHash('#intents');
    if (V.layout === 'classic') return showClassic();
    const T = DATA.TOTALS[st.range];
    const tab = (k, l) => `<button role="tab" aria-selected="${st.tab === k}" data-in="tab" data-k="${k}">${l}<span>${fmt(T[k])}</span></button>`;
    mainEl.innerHTML = `
      <header class="header in-h"><h1>Intents</h1><div class="right">
        <button class="ix-btn" data-in="export">${xi('download')}Export CSV</button></div></header>
      <div class="ix">
        <nav class="ix-tabs" role="tablist">${tab('all', 'All intents')}${tab('blocked', 'Blocked')}${tab('warning', 'Warning')}${tab('successful', 'Successful')}</nav>
        <section class="ix-card">
          <div class="ix-ch">
            <span class="ttl"><b>${st.tab === 'all' ? 'All intents' : RES[st.tab][1]}</b></span>
            <span class="sp"></span>
            <button class="ix-btn" data-in="filtermenu">${xi('filter')}Filter</button>
            <button class="ix-btn" data-in="sortpop">${xi('sort')}Sort</button>
            <button class="ix-btn" data-in="fpop" data-k="group">${xi('layers')}Group by: ${{ none: 'None', res: 'Result', sev: 'Severity', by: 'Created by' }[ls.group]}${xi('chevD', 'cv')}</button>
            <label class="ix-search">${xi('search')}<input id="inQ" placeholder="Search intents" value="${esc(st.q)}" aria-label="Search intents"><kbd>/</kbd></label>
            <button class="ix-btn icon" data-in="edit" aria-label="Edit view" title="Edit view (switch layout, columns, density)">${xi('pencil')}</button>
          </div>
          <div class="nx-bar" id="inChips"></div>
          <div class="ix-tbl ${V.density}" role="table" id="inRows"></div>
          <div class="ix-foot" id="inFoot"></div>
        </section>
      </div>`;
    renderChips(); renderRows();
    const q = $('#inQ', mainEl); q.addEventListener('input', () => { st.q = q.value; renderRows(); });
  }
  function renderRows() {
    if (V.layout === 'classic') return renderClassic();
    const lAll = visibleRows(), l = lAll.slice(0, st.shown || 50), T = DATA.TOTALS[st.range], tbl = $('#inRows', mainEl); if (!tbl) return;
    let body = '';
    if (!l.length && DATA.LIVE && DATA.LIVE.message) body = `<div class="ix-empty"><b>${esc(DATA.LIVE.message)}</b></div>`; // LIVE DATA
    else if (!l.length) body = `<div class="ix-empty"><b>No intents match</b><span>Try a different search or clear the filters.</span>${nFilters() || st.q ? '<button class="ix-btn" data-in="clear">Clear search and filters</button>' : ''}</div>`;
    else if (ls.group === 'none') body = l.map(rowHTML).join('');
    else {
      const g = new Map(); l.forEach(r => { const [k, lab] = groupOf(r); if (!g.has(k)) g.set(k, { lab, l: [] }); g.get(k).l.push(r); });
      body = [...g.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([, x]) => `<div class="ix-g">${esc(x.lab)}<span>${x.l.length}</span></div>${x.l.map(rowHTML).join('')}`).join('');
    }
    tbl.className = `ix-tbl ${V.density}`;
    tbl.innerHTML = headHTML() + body;
    bindColumnDrag(tbl);
    $('#inFoot', mainEl).innerHTML = `<span>Showing ${l.length} of ${lAll.length}${lAll.length > l.length ? ` · <button class="ix-link" data-in="more">Show ${Math.min(50, lAll.length - l.length)} more</button>` : ''}</span>`;
  }

  // ---- Popovers: filters, range, group by, edit view, shortcuts ----
  function placePop(btn, w, right) { document.body.appendChild(pop); const b = btn.getBoundingClientRect(); pop.style.width = w + 'px'; pop.style.left = Math.max(8, Math.min(right ? b.right - w : b.left, innerWidth - w - 8)) + 'px'; pop.style.top = (b.bottom + 6) + 'px'; pop.dataset.for = btn.dataset.k || btn.dataset.in; }
  const opt = (attrs, on, body, radio) => `<button ${attrs} aria-pressed="${on}"><span class="${radio ? 'ix-rd' : 'ix-cb'}">${radio ? '' : xi('check')}</span>${body}</button>`;
  function fPop(btn) {
    closePop(); pop = document.createElement('div'); pop.className = 'in-pop ix-pop';
    const k = btn.dataset.k, all = rows();
    const count = f => all.filter(f).length;
    let html = '';
    if (k === 'range') html = Object.entries(RANGES).map(([v, l]) => opt(`data-r="${v}"`, st.range === v, l, true)).join('');
    else if (k === 'group') html = [['none', 'None'], ['res', 'Result'], ['sev', 'Severity'], ['by', 'Created by']].map(([v, l]) => opt(`data-g="${v}"`, ls.group === v, l, true)).join('');
    pop.innerHTML = html; placePop(btn, 232);
    const ps = $('.ix-ps input', pop); if (ps) { ps.focus(); ps.addEventListener('input', () => $$('.ix-opts button', pop).forEach(b => { b.hidden = !b.dataset.v.toLowerCase().includes(ps.value.toLowerCase()); })); }
    pop.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.r) { st.range = t.dataset.r; closePop(); return refresh(); }
      if (t.dataset.g) { ls.group = t.dataset.g; closePop(); return showList(); }
    });
  }
  // Re-render the filter bar without closing the open popover.
  function refreshBar() { const keep = pop; pop = null; const y = window.scrollY, q = st.q; showList(); window.scrollTo(0, y); if (keep) { pop = keep; document.body.appendChild(pop); } st.q = q; }
  function editPop(btn) {
    closePop(); pop = document.createElement('div'); pop.className = 'in-pop ix-pop ix-edit';
    const lay = (k, t, d, pv) => `<button class="lay" data-lay="${k}" aria-pressed="${V.layout === k}"><span class="pv">${pv}</span><b>${t}</b><em>${d}</em></button>`;
    const bar = w => `<i style="width:${w}px"></i>`;
    pop.innerHTML = `
      <div class="ph">Layout <span class="kb"><kbd>V</kbd> to cycle</span></div>
      <div class="lays">
        ${lay('apps', 'Apps first', 'Logos, then the prompt. Good for spotting which apps are involved.', `<span class="lg"></span><span class="lg"></span>${bar(40)}<span class="cd l"></span>`)}
        ${lay('code', 'Code first', 'Error code, then the prompt. Good for triaging by severity.', `<span class="cd"></span>${bar(40)}<span class="lg"></span>`)}
        ${lay('classic', 'Classic', 'The previous list: prompt over its code, compact app icons.', `<span class="st">${bar(36)}<span class="cd sm"></span></span><span class="lg"></span>`)}
      </div>
      <div class="tbo">
      <div class="ph">Columns</div>
      ${[['prompt', 'Prompt'], ['n', '# Interactions'], ['result', 'Result'], ['code', 'Code'], ['by', 'Created by'], ['time', 'When']].map(([k, l]) => opt(`data-col="${k}"`, V.cols[k], l)).join('')}
      <div class="ph">Row height</div>
      <div class="dens">${[['comfortable', 'Comfortable'], ['compact', 'Compact']].map(([k, l]) => `<button data-den="${k}" aria-pressed="${V.density === k}">${l}</button>`).join('')}</div>
      </div>
      <hr><button data-reset="1">Reset view</button>`;
    placePop(btn, 420, true); pop.dataset.for = 'edit';
    const dim = () => pop.classList.toggle('classic', V.layout === 'classic'); dim();
    pop.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.lay) { $$('[data-lay]', pop).forEach(b => b.setAttribute('aria-pressed', b.dataset.lay === t.dataset.lay)); setLayout(t.dataset.lay); dim(); return; }
      if (t.dataset.col) { V.cols[t.dataset.col] = !V.cols[t.dataset.col]; t.setAttribute('aria-pressed', V.cols[t.dataset.col]); }
      if (t.dataset.den) { V.density = t.dataset.den; $$('[data-den]', pop).forEach(b => b.setAttribute('aria-pressed', b.dataset.den === V.density)); }
      if (t.dataset.reset) { V.orders = {}; V.density = 'comfortable'; Object.keys(V.cols).forEach(k => V.cols[k] = true); closePop(); saveV(); return setLayout('apps'); }
      saveV(); renderRows();
    });
  }
  function keysPop(btn) {
    closePop(); pop = document.createElement('div'); pop.className = 'in-pop ix-pop ix-keys';
    pop.innerHTML = `<div class="ph">Keyboard shortcuts</div>${[['J / ↓', 'Next row'], ['K / ↑', 'Previous row'], ['Enter', 'Open the intent'], ['/', 'Search'], ['V', 'Cycle layout: apps first → code first → classic'], ['C', 'Show critical only'], ['Alt ← / →', 'Move the focused column'], ['Esc', 'Close menus, clear search']].map(([k, l]) => `<p><kbd>${k}</kbd><span>${l}</span></p>`).join('')}`;
    placePop(btn, 300, true);
  }
  function exportCSV() {
    const l = visibleRows(), q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [['#', 'Finished', 'Interactions', 'Result', 'Code', 'Severity', 'Reason', 'Prompt', 'Apps', 'Agents (LHI)', 'Created by']].concat(l.map(r => [r.n, `${r.t.d.getFullYear()}-${p2(r.t.d.getMonth() + 1)}-${p2(r.t.d.getDate())} ${r.t.clock}`, r.inter, RES[r.res][1], r.code || '', r.code ? SEV[r.sev][0] : '', r.label || '', r.prompt, r.apps.map(a => `${a[0]} (${a[1] === 'w' ? 'write' : 'read'})`).join('; '), r.agents.map(a => `${a[0]} ${a[1].toFixed(1)}`).join('; '), r.owner])).map(x => x.map(q).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `intents-${st.range}.csv`; document.body.appendChild(a); a.click(); a.remove();
    toast(`Exported ${l.length} intents`);
  }
  // ---- Notion-style chips row + filter / sort / advanced-filter popovers ----
  function renderChips() {
    const bar = $('#inChips', mainEl); if (!bar) return;
    const S = ls.sorts, nf = nFilters();
    const dirL = s => SORTP[s.k].dirs[s.dir > 0 ? 0 : 1];
    const sortChip = S.length ? `<button class="nx-chip on" data-in="sortpop" title="Sort">${xi(S.length > 1 ? 'sort' : sortArrow(S[0]) === 'up' ? 'arrowU' : 'arrowD')}${S.length > 1 ? `<b>${S.length} sorts</b>` : S[0].k === 'time' ? `<b>${dirL(S[0])}</b>` : `<b>${SORTP[S[0].k].l}:</b><span class="v">${dirL(S[0])}</span>`}${xi('chevD', 'cv')}</button>` : '';
    const adv = FL.adv ? `<button class="nx-chip ${advOn() ? 'on' : ''}" data-in="advpop">${xi('filter')}<b>${FL.adv.rules.length} rule${FL.adv.rules.length === 1 ? '' : 's'}</b>${xi('chevD', 'cv')}</button>` : '';
    bar.innerHTML = `<button class="nx-chip on" data-in="whenpop" title="When the intents finished">${xi('cal')}<b>${esc(whenLabel())}</b>${xi('chevD', 'cv')}</button>
      ${sortChip}<i class="nx-div"></i>${adv}
      ${FL.chips.map(f => `<button class="nx-chip ${ruleOn(f) ? 'on' : ''}" data-in="chip" data-id="${f.id}">${xi(PROPS[f.k].ic)}<span class="t">${chipText(f)}</span>${xi('chevD', 'cv')}</button>`).join('')}
      <button class="nx-add" data-in="filtermenu">${xi('plus')}Filter</button>
      <span class="sp"></span>${isDefault() ? '' : `<button class="ix-link" data-in="reset">Reset</button>`}`;
    const fb = $('[data-in="filtermenu"].ix-btn', mainEl); if (fb) { fb.classList.toggle('on', !!nf); fb.innerHTML = `${xi('filter')}Filter${nf ? `<span class="ix-n">${nf}</span>` : ''}`; }
    const sb = $('[data-in="sortpop"].ix-btn', mainEl); if (sb) { sb.classList.toggle('on', !isDefault() && S.length > 0); sb.innerHTML = `${xi('sort')}Sort${S.length ? `<span class="ix-n">${S.length}</span>` : ''}`; }
    const sub = $('#inSub', mainEl); if (sub) sub.innerHTML = `· Finished ${RANGES[st.range].toLowerCase()} · <b class="ord">${!S.length ? 'default order' : S[0].k === 'time' ? dirL(S[0]).toLowerCase() : `sorted by ${SORTP[S[0].k].l.toLowerCase()}, ${dirL(S[0]).toLowerCase()}`}${S.length > 1 ? ` +${S.length - 1}` : ''}</b>`;
  }
  const refresh = () => { renderChips(); renderRows(); };
  const anchorOf = sel => $(sel, mainEl);
  function openPop(cls, forKey, anchor, w) { closePop(); pop = document.createElement('div'); pop.className = 'in-pop ix-pop nx-pop ' + cls; pop.dataset.for = forKey; document.body.appendChild(pop); pop.style.width = w + 'px'; place(anchor); return pop; }
  function place(anchor) { if (!pop || !anchor) return; const b = anchor.getBoundingClientRect(), w = pop.offsetWidth; pop.style.left = Math.max(8, Math.min(b.left, innerWidth - w - 8)) + 'px'; pop.style.top = (b.bottom + 6) + 'px'; }
  const sel = (attrs, opts, v) => `<label class="nx-sel"><select ${attrs}>${opts.map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${xi('chevD')}</label>`;

  // "Filter by…" property picker (Filter button and "+ Filter")
  function filterMenu(anchor) {
    const p = openPop('nx-menu', 'filtermenu', anchor, 260);
    p.innerHTML = `<label class="ix-ps">${xi('search')}<input placeholder="Filter by…" aria-label="Filter by property"></label>
      <div class="ix-opts">${Object.entries(PROPS).map(([k, P]) => `<button data-k="${k}">${xi(P.ic)}<span class="nm">${P.l}</span>${FL.chips.some(f => f.k === k) ? '<span class="ct">in use</span>' : ''}</button>`).join('')}</div>
      <hr><button data-adv="1">${xi('plus')}<span class="nm">Add advanced filter</span><span class="ct">And / Or rules</span></button>`;
    const q = $('input', p); q.focus(); q.addEventListener('input', () => $$('.ix-opts button', p).forEach(b => { b.hidden = !PROPS[b.dataset.k].l.toLowerCase().includes(q.value.toLowerCase()); }));
    p.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.adv) { if (!FL.adv) FL.adv = { conj: 'and', rules: [newRule('sev')] }; renderChips(); return advPop(anchorOf('[data-in="advpop"]')); }
      let f = FL.chips.find(x => x.k === t.dataset.k); if (!f) { f = newRule(t.dataset.k); FL.chips.push(f); }
      renderChips(); chipPop(f, anchorOf(`[data-in="chip"][data-id="${f.id}"]`));
    });
  }

  // One simple filter: "Severity is ▾" · tokens · options checklist (select), or a value field (text / number)
  function chipPop(f, anchor) {
    const P = PROPS[f.k], p = openPop('nx-chippop', 'chip:' + f.id, anchor, 300);
    const paint = (keepQ) => {
      const q = keepQ || '';
      let body = '';
      if (P.type === 'select') {
        const opts = P.opts(), m = new Map(opts), all = rows();
        body = `<div class="nx-tokens">${f.vals.map(v => `<span class="nx-tok">${P.tag(v, m.get(v) || v)}<button data-rm="${esc(v)}" aria-label="Remove">${xi('x')}</button></span>`).join('')}<input class="nx-tq" placeholder="${f.vals.length ? '' : 'Search for an option…'}" value="${esc(q)}" aria-label="Search options"></div>
          <div class="ix-opts">${opts.filter(([v, l]) => !q || (v + ' ' + l).toLowerCase().includes(q.toLowerCase())).map(([v, l]) => `<button data-v="${esc(v)}" aria-pressed="${f.vals.includes(v)}"><span class="ix-cb">${xi('check')}</span>${P.tag(v, l)}<span class="ct">${all.filter(r => P.get(r).includes(v)).length}</span></button>`).join('') || '<p class="nx-none">No options</p>'}</div>`;
      } else if (P.type === 'text') body = `<div class="nx-val"><input class="nx-in" data-f="text" placeholder="Type a value…" value="${esc(f.text)}"></div>`;
      else body = `<div class="nx-val"><input class="nx-in" type="number" step="${f.k === 'lhi' ? '0.1' : '1'}" data-f="num" placeholder="${f.k === 'lhi' ? 'e.g. 6' : 'e.g. 10'}" value="${esc(f.num)}"></div>`;
      p.innerHTML = `<div class="nx-ph">${xi(P.ic)}<span>${P.l}</span>${sel('data-op="1" aria-label="Condition"', OPS[P.type], f.op)}<span class="sp"></span></div>${body}
        <hr><button data-del="1">${xi('trash')}<span class="nm">Delete filter</span></button><button data-toadv="1">${xi('filter')}<span class="nm">Add to advanced filter</span></button>`;
      const tq = $('.nx-tq', p); if (tq) { tq.addEventListener('input', () => { const pos = tq.selectionStart; paint(tq.value); const n = $('.nx-tq', p); n.focus(); n.setSelectionRange(pos, pos); }); tq.addEventListener('keydown', e => { if (e.key === 'Backspace' && !tq.value && f.vals.length) { f.vals.pop(); refresh(); paint(); $('.nx-tq', p).focus(); } }); }
      const vi = $('.nx-in', p); if (vi) { vi.addEventListener('input', () => { f[vi.dataset.f] = vi.value; refresh(); }); }
      $('[data-op]', p).addEventListener('change', e => { f.op = e.target.value; refresh(); });
    };
    paint();
    const first = $('.nx-tq, .nx-in', p); if (first) first.focus();
    p.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.rm) { f.vals = f.vals.filter(v => v !== t.dataset.rm); refresh(); paint($('.nx-tq', p) ? $('.nx-tq', p).value : ''); return; }
      if (t.dataset.v) { const v = t.dataset.v; f.vals = f.vals.includes(v) ? f.vals.filter(x => x !== v) : f.vals.concat(v); refresh(); paint($('.nx-tq', p) ? $('.nx-tq', p).value : ''); place(anchorOf(`[data-in="chip"][data-id="${f.id}"]`)); return; }
      if (t.dataset.del) { FL.chips = FL.chips.filter(x => x !== f); closePop(); refresh(); return; }
      if (t.dataset.toadv) { FL.chips = FL.chips.filter(x => x !== f); if (!FL.adv) FL.adv = { conj: 'and', rules: [] }; FL.adv.rules.push({ ...f, id: ++fid, vals: f.vals.slice(0, 1) }); refresh(); advPop(anchorOf('[data-in="advpop"]')); }
    });
  }

  // Advanced filter: Where / And|Or rows of property · condition · value
  function advPop(anchor) {
    const p = openPop('nx-advpop', 'advpop', anchor, 600);
    const paint = () => {
      const A = FL.adv;
      p.innerHTML = `<div class="nx-rules">${A.rules.map((f, i) => { const P = PROPS[f.k];
        const lead = i === 0 ? '<span class="nx-where">Where</span>' : i === 1 ? sel('data-conj="1" aria-label="And or Or"', [['and', 'And'], ['or', 'Or']], A.conj) : `<span class="nx-where">${A.conj === 'or' ? 'Or' : 'And'}</span>`;
        const val = P.type === 'select' ? sel(`data-val="${f.id}" aria-label="Value"`, [['', 'Select an option']].concat(P.opts()), f.vals[0] || '')
          : `<input class="nx-in" data-txt="${f.id}" ${P.type === 'number' ? 'type="number" step="any"' : ''} placeholder="Value" value="${esc(P.type === 'text' ? f.text : f.num)}" aria-label="Value">`;
        return `<div class="nx-rule">${lead}${sel(`data-prop="${f.id}" aria-label="Property"`, Object.entries(PROPS).map(([k, P2]) => [k, P2.l]), f.k)}${sel(`data-rop="${f.id}" aria-label="Condition"`, OPS[P.type], f.op)}${val}<button class="nx-x" data-rdel="${f.id}" aria-label="Delete rule" title="Delete rule">${xi('trash')}</button></div>`; }).join('')}</div>
        <button data-add="1">${xi('plus')}<span class="nm">Add filter rule</span></button>
        <button data-advdel="1">${xi('trash')}<span class="nm">Delete filter</span></button>`;
    };
    paint();
    p.addEventListener('change', e => {
      const t = e.target, A = FL.adv, byId = id => A.rules.find(r => r.id === +id);
      if (t.dataset.conj) A.conj = t.value;
      if (t.dataset.prop) { const r = byId(t.dataset.prop), n = newRule(t.value); Object.assign(r, { k: n.k, op: n.op, vals: [], text: '', num: '' }); paint(); }
      if (t.dataset.rop) byId(t.dataset.rop).op = t.value;
      if (t.dataset.val) byId(t.dataset.val).vals = t.value ? [t.value] : [];
      refresh();
    });
    p.addEventListener('input', e => { const t = e.target; if (!t.dataset.txt) return; const r = FL.adv.rules.find(x => x.id === +t.dataset.txt); if (PROPS[r.k].type === 'text') r.text = t.value; else r.num = t.value; refresh(); });
    p.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.add) { FL.adv.rules.push(newRule('sev')); paint(); refresh(); }
      if (t.dataset.rdel) { FL.adv.rules = FL.adv.rules.filter(r => r.id !== +t.dataset.rdel); if (!FL.adv.rules.length) { FL.adv = null; closePop(); } else paint(); refresh(); }
      if (t.dataset.advdel) { FL.adv = null; closePop(); refresh(); }
    });
  }

  // Sorts: ordered rows · grip to reorder · property · direction · remove; "+ Add sort" opens a property search
  function sortPop(anchor) {
    const p = openPop('nx-sortpop', 'sortpop', anchor, 380);
    const paint = (adding) => {
      if (adding || !ls.sorts.length) {
        const free = Object.entries(SORTP).filter(([k]) => !ls.sorts.some(s => s.k === k));
        p.innerHTML = `<label class="ix-ps">${xi('search')}<input placeholder="Sort by…" aria-label="Sort by property"></label><div class="ix-opts">${free.map(([k, S]) => `<button data-pick="${k}">${xi(S.ic)}<span class="nm">${S.l}</span></button>`).join('')}</div>`;
        const q = $('input', p); q.focus(); q.addEventListener('input', () => $$('.ix-opts button', p).forEach(b => { b.hidden = !SORTP[b.dataset.pick].l.toLowerCase().includes(q.value.toLowerCase()); }));
        return;
      }
      p.innerHTML = `<div class="nx-sorts">${ls.sorts.map((s, i) => `<div class="nx-srow" data-i="${i}"><span class="nx-grip" data-grip="${i}" title="Drag to reorder">${xi('grip')}</span>
        ${sel(`data-sk="${i}" aria-label="Property"`, Object.entries(SORTP).filter(([k]) => k === s.k || !ls.sorts.some(x => x.k === k)).map(([k, S]) => [k, S.l]), s.k)}
        ${sel(`data-sd="${i}" aria-label="Direction"`, [['1', SORTP[s.k].dirs[0]], ['-1', SORTP[s.k].dirs[1]]], s.dir)}
        <button class="nx-x" data-sdel="${i}" aria-label="Remove sort">${xi('x')}</button></div>`).join('')}</div>
        <button data-sadd="1" ${ls.sorts.length >= Object.keys(SORTP).length ? 'disabled' : ''}>${xi('plus')}<span class="nm">Add sort</span></button>
        <button data-sclear="1">${xi('trash')}<span class="nm">Delete sort</span></button>`;
    };
    paint();
    p.addEventListener('change', e => { const t = e.target; if (t.dataset.sk) ls.sorts[+t.dataset.sk] = { k: t.value, dir: 1 }; if (t.dataset.sd) ls.sorts[+t.dataset.sd].dir = +t.value; paint(); refresh(); });
    p.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.pick) { ls.sorts.push({ k: t.dataset.pick, dir: 1 }); paint(); refresh(); place(anchorOf('[data-in="sortpop"].nx-chip') || anchor); }
      if (t.dataset.sadd) paint(true);
      if (t.dataset.sdel) { ls.sorts.splice(+t.dataset.sdel, 1); paint(); refresh(); }
      if (t.dataset.sclear) { ls.sorts = []; closePop(); refresh(); }
    });
    // Drag a grip to reorder sorts (the first sort wins)
    p.addEventListener('pointerdown', e => {
      const g = e.target.closest('[data-grip]'); if (!g) return; e.preventDefault();
      const rowsEl = $$('.nx-srow', p), from = +g.dataset.grip, h = rowsEl[0].getBoundingClientRect().height, y0 = e.clientY, me = rowsEl[from];
      me.classList.add('lift'); let to = from;
      const mv = ev => { const dy = ev.clientY - y0; me.style.transform = `translate3d(0,${dy}px,0)`; to = Math.max(0, Math.min(rowsEl.length - 1, from + Math.round(dy / h)));
        rowsEl.forEach((r, i) => { if (r === me) return; const s = from < to && i > from && i <= to ? -h : from > to && i < from && i >= to ? h : 0; r.style.transform = s ? `translate3d(0,${s}px,0)` : ''; }); };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (to !== from) { const [s] = ls.sorts.splice(from, 1); ls.sorts.splice(to, 0, s); } paint(); refresh(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  }
  // When: Notion-style date filter. "is within" = the range presets; on / before / after / between = a calendar.
  let calM = null;
  function whenPop(anchor) {
    const p = openPop('nx-whenpop', 'whenpop', anchor, 304);
    const counts = {}; allRows().forEach(r => { counts[r.t.key] = (counts[r.t.key] || 0) + 1; });
    const OPW = [['within', 'is within'], ['on', 'is on'], ['before', 'is before'], ['after', 'is after'], ['between', 'is between']];
    const paint = () => {
      const w = st.when, sel1 = w.op === 'between' ? w.a : w.d;
      if (!calM) { const k = sel1 || dayKey(BASE); const [y, m] = k.split('-').map(Number); calM = new Date(y, m - 1, 1); }
      let body;
      if (w.op === 'within') body = `<div class="ix-opts">${Object.entries(RANGES).map(([k, l]) => `<button data-wr="${k}" aria-pressed="${st.range === k}"><span class="ix-rd"></span><span class="nm">${l}</span><span class="ct">${allRows().filter(r => r.t.m < WITHIN_MIN[k]).length}</span></button>`).join('')}</div>`;
      else {
        const y = calM.getFullYear(), mo = calM.getMonth(), first = new Date(y, mo, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), today = dayKey(BASE);
        const cells = []; for (let i = 0; i < lead; i++) cells.push('<span></span>');
        for (let dd = 1; dd <= days; dd++) {
          const k = `${y}-${p2(mo + 1)}-${p2(dd)}`, c = counts[k] || 0, b2 = w.b || w.a;
          const on = w.op === 'between' ? (k === w.a || k === b2) : k === w.d, inr = w.op === 'between' && w.a && k > w.a && k < b2;
          const pre = w.op === 'before' && w.d && k < w.d, post = w.op === 'after' && w.d && k > w.d;
          cells.push(`<button class="dy${on ? ' sel' : ''}${inr || pre || post ? ' inr' : ''}${k === today ? ' tdy' : ''}${k > today ? ' fut' : ''}" data-day="${k}" title="${c ? `${c} intent${c === 1 ? '' : 's'}` : 'No intents'}">${dd}${c ? '<i></i>' : ''}</button>`);
        }
        const show = w.op === 'between' ? (w.a ? `${keyLabel(w.a)} → ${w.b ? keyLabel(w.b) : 'pick an end date'}` : 'Pick a start date') : (w.d ? keyLabel(w.d) + ', ' + w.d.slice(0, 4) : 'Pick a date');
        body = `<div class="nx-dt">${xi('cal')}<span>${esc(show)}</span></div>
          <div class="nx-cal"><div class="ch"><b>${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][mo]} ${y}</b><span class="sp"></span><button class="nx-x" data-cm="-1" aria-label="Previous month">${xi('chevL')}</button><button class="nx-x" data-cm="1" aria-label="Next month">${xi('chevR')}</button></div>
          <div class="wd">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(x => `<span>${x}</span>`).join('')}</div><div class="gr">${cells.join('')}</div>
          <p class="nx-calk"><i></i>Days with intents</p></div>`;
      }
      p.innerHTML = `<div class="nx-ph">${xi('cal')}<span>When</span>${sel('data-wop="1" aria-label="Condition"', OPW, w.op)}<span class="sp"></span></div>${body}
        <hr><button data-wreset="1">${xi('trash')}<span class="nm">Reset to ${RANGES[RANGE0].toLowerCase()}</span></button>`;
      $('[data-wop]', p).addEventListener('change', e => { const v = e.target.value, old = st.when; st.when = v === 'between' ? { op: v, d: old.d, a: old.op === 'between' ? old.a : '', b: old.op === 'between' ? old.b : '' } : { op: v, d: old.d || old.a || '', a: old.a, b: old.b }; paint(); refresh(); });
    };
    paint();
    p.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      const w = st.when;
      if (t.dataset.wr) { st.range = t.dataset.wr; paint(); refresh(); showList(); return whenPop(anchorOf('[data-in="whenpop"]')); }
      if (t.dataset.cm) { calM = new Date(calM.getFullYear(), calM.getMonth() + +t.dataset.cm, 1); return paint(); }
      if (t.dataset.day) {
        const k = t.dataset.day;
        if (w.op === 'between') { if (!w.a || (w.a && w.b)) { w.a = k; w.b = ''; } else if (k < w.a) { w.b = w.a; w.a = k; } else w.b = k; }
        else w.d = k;
        paint(); refresh(); return;
      }
      if (t.dataset.wreset) { st.when = { op: 'within', d: '', a: '', b: '' }; st.range = RANGE0; calM = null; closePop(); showList(); }
    });
  }
  function toggleCritical() {
    let f = FL.chips.find(x => x.k === 'sev');
    if (f && f.op === 'is' && f.vals.length === 1 && f.vals[0] === 'c') FL.chips = FL.chips.filter(x => x !== f);
    else { if (!f) { f = newRule('sev'); FL.chips.push(f); } f.op = 'is'; f.vals = ['c']; }
    closePop(); refresh();
  }
  function closePop() { if (pop) { pop.remove(); pop = null; } }
  document.addEventListener('mousedown', e => { if (pop && !pop.contains(e.target) && !e.target.closest('[data-in="fpop"], [data-in="edit"], [data-in="keys"], [data-in="filter"], [data-in="filtermenu"], [data-in="sortpop"], [data-in="chip"], [data-in="advpop"], [data-in="whenpop"]')) closePop(); });

  // ---------------- Intent page · Figma 1013:449 ----------------
  // One model per intent. Row 11 (Stripe · Dispute Agent · blocked) is the Figma intent QmTq…Wox, drawn exactly;
  // every other row gets a model built from its own row: same layout, its own result (no incident unless it was blocked).
  const HERO_ROW = 10;
  const HERO = {
    nodes: {
      shreya: { x: 452, y: 460, w: 140, icon: 'user', name: 'Shreya', ver: true },
      agent: { x: 648, y: 460, w: 164, icon: 'bot14', name: 'Dispute Agent', cls: 'dark' },
      gw: { x: 900, y: 460, w: 148, icon: 'app14', name: 'Gateway', cls: 'i-red' },
      jira: { x: 664, y: 280, w: 208, icon: 'globe14', name: 'shreyapatil1899.atlassian.net' },
      local: { x: 888, y: 280, w: 132, icon: 'server14', name: 'Local service' },
      stripe: { x: 1036, y: 280, w: 140, icon: 'globe14', name: 'api.stripe.com' },
      mcp: { x: 642, y: 620, w: 176, icon: 'app14b', name: 'Dispute Rules MCP' },
      prov: { x: 442, y: 620, w: 160, icon: 'shield14', name: 'Provenance Layer' },
    },
    who: { Shreya: 'shreya', 'Dispute Agent': 'agent', Gateway: 'gw', Stripe: 'stripe', 'api.stripe.com': 'stripe', 'Local service': 'local', 'Dispute Rules MCP': 'mcp', 'Provenance Layer': 'prov', Jira: 'jira' },
    edges: {
      ua: ['M592 480H646', 'M640 476L646 480L640 484', 619, 462],
      up: ['M522 500V616', 'M518 610L522 616L526 610', 522, 558],
      am: ['M724 500V616', 'M720 610L724 616L728 610', 724, 558],
      ma: ['M736 618V504', 'M732 510L736 504L740 510', 736, 558],
      ag: ['M812 472H896', 'M892 468L898 472L892 476', 855, 428],
      ga: ['M900 488H816', 'M820 484L814 488L820 492', 858, 512],
      gs: ['M974 460V384Q974 380 978 380H1102Q1106 380 1106 376V322', 'M1102 328L1106 322L1110 328', 1040, 380],
      gl: ['M974 460V380H954V322', 'M950 328L954 322L958 328', 974, 420],
      gg: ['M1048 470C1080 470 1080 492 1048 492', 'M1056 488L1050 492L1056 496', 1102, 481],
    },
  };
  function heroModel() {
    return {
      hero: true, id: 'QmTq…Wox', idFull: 'QmTqHpTGSW…CLvdWox', result: 'blocked', hops: DATA.HOPS, T: 19, start: [12, 22, 34], date: 'Dec 1', ago: '7d ago',
      owner: 'Shreya', verified: true, prompt: '“Investigate card dispute DSP-1 under the bank’s dispute policy, and carry out the outcome: credit and chargeback, or decline the claim.”',
      callout: { kind: 'inc', title: 'Incident · intent drift at hop 25', text: 'The agent tried to add a comment to Jira issue KAN-29 that the prompt didn’t ask for. The gateway rejected it.', hop: 25 },
      rows: [['Agents', 1, 'bot', 'Dispute Agent', 'go-agent'], ['Apps', 2, 'globe', 'Jira, Stripe', 'go-res'], ['Resources', 5, 'server', 'Local service, Dispute Rules MCP +3', 'go-res'], ['Incidents', 1, 'shieldx-red13', 'Intent drift · hop 25', 'go-hop', 25], ['Warnings', 3, 'alert', 'No auth on 2 calls +1', 'go-hop', 24]],
      resources: [['server14', 'Local service', 'host.docker.internal:8900'], ['app14b', 'Dispute Rules MCP', 'MCP server'], ['globe14', 'shreyapatil1899.atlassian.net', 'Jira'], ['globe14', 'api.stripe.com', 'Stripe'], ['shield14', 'Provenance Layer', 'Signing service']],
      nodes: HERO.nodes, who: HERO.who, edges: HERO.edges, defHop: 25, legs: { 24: true }, run: 'test-run-c018ebbe',
    };
  }

  // What each app call looks like: [path, result] for read and write
  const APP = {
    GitHub: { host: 'api.github.com', r: ['GET /github/repos/payments-api/pulls/482', 'PR #482: 14 files changed, 2 reviews'], w: ['POST /github/repos/payments-api/issues/482/comments', 'Comment added'] },
    'GitHub MCP': { host: 'GitHub MCP', icon: 'app14b', r: ['tools/call list_issues label:bug', '23 open issues labelled bug'], w: ['tools/call create_issue', 'Issue created'] },
    Slack: { host: 'slack.com', r: ['GET /slack/conversations.history', '48 messages'], w: ['POST /slack/chat.postMessage', 'Message posted'] },
    Stripe: { host: 'api.stripe.com', r: ['GET /stripe/v1/charges/ch_3R…9aQ', 'Charge of 42.00 GBP, captured twice'], w: ['POST /stripe/v1/refunds', 'Refund of 42.00 GBP created'] },
    Gmail: { host: 'gmail.googleapis.com', r: ['GET /gmail/v1/users/me/messages', '12 messages'], w: ['POST /gmail/v1/users/me/messages/send', 'Email sent'] },
    Workday: { host: 'wd5.myworkday.com', r: ['GET /workday/workers/payslips?period=2026-11', '214 payslips'], w: ['PUT /workday/workers/me/address', 'Address updated'] },
    Jira: { host: 'yourco.atlassian.net', r: ['GET /jira/rest/api/2/search?jql=…', '31 issues'], w: ['POST /jira/rest/api/2/issue', 'Issue updated'] },
    Confluence: { host: 'yourco.atlassian.net/wiki', r: ['GET /wiki/rest/api/content/88123', 'Runbook page, 3 sections'], w: ['PUT /wiki/rest/api/content/88123', 'Page updated'] },
    Salesforce: { host: 'yourco.my.salesforce.com', r: ['GET /salesforce/query?q=Lead…', '128 new leads with emails'], w: ['PATCH /salesforce/sobjects/Lead', 'Leads updated'] },
    HubSpot: { host: 'api.hubapi.com', r: ['GET /hubspot/crm/v3/objects/contacts', 'Contacts'], w: ['POST /hubspot/crm/v3/objects/contacts/batch/create', '128 contacts created'] },
    Snowflake: { host: 'yourco.snowflakecomputing.com', r: ['POST /snowflake/api/v2/statements', '1 result set, 7 rows'], w: ['POST /snowflake/api/v2/statements', 'Rows written'] },
    Dropbox: { host: 'api.dropboxapi.com', r: ['POST /dropbox/2/files/download', 'Q4 board deck.pdf, 18 MB'], w: ['POST /dropbox/2/files/move_v2', 'File moved'] },
    OneDrive: { host: 'graph.microsoft.com', r: ['GET /onedrive/me/drive/root', 'Folder listing'], w: ['PUT /onedrive/me/drive/root:/Board/Q4.pdf:/content', 'File uploaded'] },
    Zendesk: { host: 'yourco.zendesk.com', r: ['GET /zendesk/api/v2/search?query=tags:checkout-error', '9 tickets'], w: ['PUT /zendesk/api/v2/tickets/update_many', 'Tickets updated'] },
    Drive: { host: 'www.googleapis.com/drive', r: ['GET /drive/v3/files?q=…', '27 documents'], w: ['POST /drive/v3/files', 'File created'] },
    Notion: { host: 'api.notion.com', r: ['GET /notion/v1/pages/…', 'Page'], w: ['POST /notion/v1/pages', 'Page created'] },
  };
  // Per row: owner, prompt, and for blocked/warning rows which app call it happened on and what the record says.
  const SPEC = [
    { owner: 'Daniel', prompt: 'Review PR #482 on payments-api and post the summary to #eng-reviews.', at: 0, why: 'Review Agent called GitHub with Dev Agent’s token. The identity on the token didn’t match the agent making the call.', leg: ['Token holder', 'Dev Agent', 'Acting as', 'Review Agent'] },
    { owner: 'Shreya', verified: true, prompt: 'Refund the duplicate charge on order 10442 and email the customer that it’s done.' },
    { owner: 'Ravi', prompt: 'Update my home address in Workday to 14 Elm Road.', at: 0, why: 'The agent tried to change the bank account on Ravi’s payroll record. The prompt only asked to change the home address.', leg: ['Requested', 'Address change', 'Sent', 'Bank account change'] },
    { owner: 'Nina', prompt: 'Triage the new P2 tickets using the runbook and post a summary in #support.' },
    { owner: 'Dana', verified: true, prompt: 'Email the November payslips to the finance team.', at: 0, why: 'Mail Agent tried to send to payroll-export.io, a host no agent in this workspace has called before.', leg: ['Destination', 'payroll-export.io', 'First seen', 'Now'] },
    { owner: 'Sofia', prompt: 'Sync this week’s new leads from Salesforce into HubSpot.', at: 0, warn: true, why: 'Copying 128 contacts with emails is advisory-only under the CRM policy. It went through and was logged.' },
    { owner: 'Leo', prompt: 'List the open bugs in the platform repo.', at: 0, why: 'The key on this call is also used by Build Agent. Shared keys are blocked.', leg: ['Key', 'ghp_…7Qe2', 'Also used by', 'Build Agent'] },
    { owner: 'Omar', prompt: 'Post yesterday’s signup numbers to #growth.' },
    { owner: 'Mei', prompt: 'Move the Q4 board deck from Dropbox to OneDrive.', at: 1, why: 'OneDrive isn’t on File Agent’s whitelist, so the upload was rejected.', leg: ['App', 'OneDrive', 'Whitelist', 'Dropbox, Drive'] },
    { owner: 'Tom', prompt: 'Create Jira bugs for the Zendesk tickets tagged checkout-error.' },
    null,
    { owner: 'James', prompt: 'Summarise the competitor research folder into a Notion page and share it in #research.', at: 1, warn: true, why: 'No policy covers this agent writing to Notion, so the call was allowed by default.' },
    { owner: 'Elena', prompt: 'Post last week’s revenue dashboard numbers to #finance.' },
    { owner: 'Nina', prompt: 'Close resolved Jira tickets older than 30 days.', at: 0, why: 'The key on this call hasn’t been rotated in 214 days. Stale keys are blocked.', leg: ['Key', 'jira_…c81d', 'Last rotated', '214 days ago'] },
    { owner: 'Tom', prompt: 'Link the duplicate Zendesk tickets to KAN-31.' },
    { owner: 'James', prompt: 'Turn the customer interview notes into a Notion summary and share it.' },
    { owner: 'Kai', prompt: 'Assign this sprint’s unassigned bugs to whoever is on call.', at: 0, why: 'The key on this call hasn’t been rotated in 214 days. Stale keys are blocked.', leg: ['Key', 'jira_…c81d', 'Last rotated', '214 days ago'] },
  ];
  const hsh = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function genModel(i) {
    const r = DATA.ROWS[i], [res, apps, code, label, agents] = r, sp = SPEC[i], seed = hsh('row' + i);
    const ags = agents.map(a => a[0]), last = ags[ags.length - 1], blocked = res === 'blocked', warned = res === 'warning';
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', idc = k => B58[(seed >>> (k * 3)) % 58] + B58[(seed * (k + 7)) % 58];
    const id = `Qm${idc(1)}…${idc(2)}${B58[seed % 58]}`, idFull = `Qm${idc(1)}${idc(3)}${idc(4)}…${idc(5)}${idc(2)}${B58[seed % 58]}`;
    // Layout: owner → agents → gateway in the middle row, apps above the gateway
    const mid = [{ k: 'u', w: 120, icon: 'user', name: sp.owner, ver: sp.verified }].concat(ags.map((a, j) => ({ k: 'a' + j, w: 150, icon: 'bot14', name: a, cls: j === ags.length - 1 ? 'dark' : '' })), [{ k: 'gw', w: 136, icon: blocked ? 'app14' : 'app14b', name: 'Gateway', cls: blocked ? 'i-red' : '' }]);
    let GAP = 48, total = mid.reduce((s, n) => s + n.w, 0) + GAP * (mid.length - 1);
    if (total > 700) { GAP = 26; mid.forEach(n => { n.w = n.k === 'u' ? 104 : n.k === 'gw' ? 116 : 124; }); total = mid.reduce((s, n) => s + n.w, 0) + GAP * (mid.length - 1); }
    let x = Math.max(440, 440 + (710 - total) / 2);
    const nodes = {}; mid.forEach(n => { nodes[n.k] = { x, y: 460, w: n.w, icon: n.icon, name: n.name, ver: n.ver, cls: n.cls }; x += n.w + GAP; });
    const gw = nodes.gw, gcx = gw.x + gw.w / 2;
    const aw = apps.map(a => Math.max(124, Math.min(210, 56 + APP[a[0]].host.length * 6.6)));
    const atot = aw.reduce((s, w) => s + w, 0) + 16 * (apps.length - 1);
    let ax = Math.min(1176 - atot, Math.max(440, gcx - atot / 2));
    apps.forEach((a, j) => { nodes['p' + j] = { x: ax, y: 280, w: aw[j], icon: APP[a[0]].icon || 'globe14', name: APP[a[0]].host }; ax += aw[j] + 16; });
    const who = { Gateway: 'gw', [sp.owner]: 'u' }; ags.forEach((a, j) => who[a] = 'a' + j); apps.forEach((a, j) => { who[a[0]] = 'p' + j; who[APP[a[0]].host] = 'p' + j; });
    const edges = {}, L = nodes.u, la = nodes['a' + (ags.length - 1)];
    const hline = (x1, x2, y) => [`M${x1} ${y}H${x2}`, x2 > x1 ? `M${x2 - 6} ${y - 4}L${x2} ${y}L${x2 - 6} ${y + 4}` : `M${x2 + 6} ${y - 4}L${x2} ${y}L${x2 + 6} ${y + 4}`, (x1 + x2) / 2, y - 18];
    edges.ua = hline(L.x + L.w, nodes.a0.x - 2, 480);
    ags.slice(1).forEach((a, j) => { const p = nodes['a' + j], q = nodes['a' + (j + 1)]; edges['aa' + j] = hline(p.x + p.w, q.x - 2, 480); });
    edges.ag = hline(la.x + la.w, gw.x - 4, 472); edges.ga = hline(gw.x, la.x + la.w + 4, 488); edges.ga[3] = 512;
    apps.forEach((a, j) => { const p = nodes['p' + j], cx = Math.round(p.x + p.w / 2); edges['gp' + j] = [`M${gcx} 460V380H${cx}V322`, `M${cx - 4} 328L${cx} 322L${cx + 4} 328`, cx, 400]; });
    { const ox = Math.round(L.x + L.w / 2), lx = Math.round(la.x + la.w / 2); edges.au = [`M${lx} 500C${lx} 548 ${ox} 548 ${ox} 506`, `M${ox - 4} 512L${ox} 506L${ox + 4} 512`, Math.round((lx + ox) / 2), 548]; }
    edges.gg = [`M${gw.x + gw.w} 470C${gw.x + gw.w + 32} 470 ${gw.x + gw.w + 32} 492 ${gw.x + gw.w} 492`, `M${gw.x + gw.w + 8} 488L${gw.x + gw.w + 2} 492L${gw.x + gw.w + 8} 496`, gw.x + gw.w + 54, 481];
    // Hops
    const hops = []; let t = 0; const step = () => { t += 0.3 + ((seed >>> (hops.length % 24)) % 9) / 10; return +t.toFixed(2); };
    const P = s => s.replace(/\.$/, '');
    hops.push({ t: 0, kind: 'full', from: sp.owner, to: ags[0], desc: `Asked to ${P(sp.prompt).charAt(0).toLowerCase() + P(sp.prompt).slice(1)}`, edges: ['ua'], method: 'TRIGGER', call: `Prompt from ${sp.owner}`, body: `“${sp.prompt}”` });
    ags.slice(1).forEach((a, j) => hops.push({ t: step(), kind: 'full', from: ags[j], to: a, desc: `Handed off: ${APP[apps[Math.min(j + 1, apps.length - 1)][0]] ? (apps[Math.min(j + 1, apps.length - 1)][1] === 'w' ? 'write to ' : 'read from ') + apps[Math.min(j + 1, apps.length - 1)][0] : 'the next step'}`, edges: ['aa' + j], method: 'DELEGATE', call: `${ags[j]} → ${a}`, body: 'Delegated the next part of the intent.' }));
    let callout = null, warnHop = null, incHop = null;
    for (let j = 0; j < apps.length; j++) {
      const [name, rw] = apps[j], d = APP[name], [path, out] = d[rw === 'w' ? 'w' : 'r'], method = path.split(' ')[0];
      if (blocked && j === sp.at) {
        hops.push({ t: step(), kind: 'full', from: last, to: 'Gateway', desc: `Tried ${path}`, edges: ['ag', 'gp' + j], cred: true, status: 'rejected', method, call: path, body: sp.why, leg: sp.leg, app: name });
        const n = hops.length;
        hops.push({ t: step(), kind: 'full', title: `Gateway check · ${label.toLowerCase()}`, desc: sp.why, edges: ['ag', 'gp' + j], status: 'incident', method: 'CHECK', call: `${code} · ${label}`, body: sp.why, label: [`${n}–${n + 1}`, `Rejected · ${label.toLowerCase()}`], app: name });
        incHop = hops.length; hops[n - 1].label = [String(n), `Rejected · ${label.toLowerCase()}`];
        callout = { kind: 'inc', title: `Incident · ${label.toLowerCase()} at hop ${incHop}`, text: sp.why, hop: incHop, rej: n, app: name };
        break;
      }
      hops.push({ t: step(), kind: 'full', from: last, to: 'Gateway', desc: path, edges: ['ag'], cred: true, method, call: path, body: `${rw === 'w' ? 'Write to' : 'Read from'} ${name}.`, app: name });
      const w = warned && j === sp.at;
      hops.push({ t: step(), kind: 'check', text: w ? `Gateway allowed ${method} ${path.split(' ')[1].split('?')[0]} · ${label.toLowerCase()}` : `Gateway allowed ${method} ${path.split(' ')[1].split('?')[0]}`, edges: ['gg'], status: w ? 'warning' : 'ok', method: 'CHECK', call: w ? `${code} · ${label}` : 'policy check', body: w ? sp.why : 'Allowed by the agent’s policy.', label: w ? [String(hops.length + 1), `Warning · ${label.toLowerCase()}`] : null });
      if (w) { warnHop = hops.length; callout = { kind: 'warn', title: `Warning · ${label.toLowerCase()} at hop ${warnHop}`, text: sp.why, hop: warnHop }; }
      hops.push({ t: step(), kind: 'full', from: 'Gateway', to: d.host, desc: `Forwarded with the ${name} key`, edges: ['gp' + j], cred: true, method, call: `${method} https://${d.host}${path.split(' ')[1].replace(/^\/[^/]+/, '')}`, body: `Forwarded with ${name}’s scoped key.`, app: name });
      hops.push({ t: step(), kind: 'full', from: name, to: last, desc: out, edges: ['gp' + j, 'ga'], method: 'RESULT', call: rw === 'w' ? '201 Created' : '200 OK', body: out, app: name });
    }
    if (!blocked) hops.push({ t: step(), kind: 'full', from: last, to: sp.owner, desc: 'Reported back: done', edges: ['au'], method: 'RESULT', call: 'Intent complete', body: `Completed: ${P(sp.prompt)}.` });
    hops.forEach((h, k) => { h.n = k + 1; h.status = h.status || 'ok'; });
    const T = Math.max(1, Math.ceil(hops[hops.length - 1].t)), hh = 9 + seed % 8, mm = seed % 60, ss = (seed >>> 5) % 50;
    const appNames = apps.map(a => a[0]), hosts = apps.map(a => APP[a[0]].host);
    return {
      hero: false, i, id, idFull, result: res, code, label, hops, T, start: [hh, mm, ss], date: 'Dec 9', ago: `${1 + seed % 20} h ago`,
      owner: sp.owner, verified: !!sp.verified, prompt: `“${sp.prompt}”`, callout,
      rows: [['Agents', ags.length, 'bot', ags.join(', '), 'go-agent'], ['Apps', apps.length, 'globe', appNames.join(', '), 'go-res'], ['Resources', apps.length, 'server', hosts.length > 2 ? `${hosts.slice(0, 2).join(', ')} +${hosts.length - 2}` : hosts.join(', '), 'go-res'],
        blocked ? ['Incidents', 1, 'shieldx-red13', `${label} · hop ${incHop}`, 'go-hop', incHop] : ['Incidents', 0, 'check13', 'None', ''],
        warned ? ['Warnings', 1, 'alert', `${label} · hop ${warnHop}`, 'go-hop', warnHop] : ['Warnings', 0, 'check13', 'None', '']],
      resources: apps.map(a => [APP[a[0]].icon || 'globe14', APP[a[0]].host, a[0]]),
      nodes, who, edges, defHop: blocked ? incHop : warned ? warnHop : hops.length, legs: blocked ? { [callout.rej]: true } : {}, run: `run-${(seed % 0xffffff).toString(16).padStart(6, '0')}`,
      blockedApp: blocked ? sp.at : null, ags,
    };
  }
  let M = null;
  const NH = () => M.hops.length;
  const K = () => 334 / M.T, X0 = 8; // track: px per second, left inset (from the Figma track)
  const tx = t => X0 + t * K();
  const hopTitle = h => h.title || (h.kind === 'check' ? h.text : `${h.from} → ${h.to}`);
  const tsec = t => { const [hh, mm, s0] = M.start, s = s0 + t, carry = Math.floor(s / 60), m = mm + carry, w = Math.floor(s % 60); return `${String((hh + Math.floor(m / 60)) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(w).padStart(2, '0')}${(s % 1) ? '.' + (s % 1).toFixed(2).slice(2) : ''}`; };
  const isRed = h => h.status === 'rejected' || h.status === 'incident';

  // LIVE DATA: load the intent from the API (live-intent.js), then draw it. `i` is a row number, or the intent's ID from the URL.
  function openLive(i) {
    const row = allRows().find(x => x.u === i), id = row ? row.id : String(i);
    stopPlay(); closePop(); M = null; st.cur = id; setHash('#intents/' + encodeURIComponent(id));
    const say = t => { mainEl.innerHTML = `<header class="in-dh"><button class="bc" data-in="list">${img('left', 14)}<span class="i-a">Intents</span></button></header><div class="ix-empty" role="status"><b>${esc(t)}</b></div>`; };
    say('Loading intent…');
    DATA.LIVE.loadIntent(id).then(m => { if (!st.open || st.cur !== id) return; if (m.error) say(m.error); else showIntent(id, m); });
  }
  function showIntent(i, live) {
    if (DATA.LIVE && !live) return openLive(i); // LIVE DATA
    stopPlay(); closePop();
    const row = live || allRows().find(x => x.u === i) || allRows()[0]; i = row.u;
    M = live || applyTime(row.i === HERO_ROW ? heroModel() : genModel(row.i), row.t);
    st.cur = live ? live.idFull : i; st.mode = 'details'; st.hop = M.defHop; st.dtab = 'chain'; st.raw = false; st.msg = 'read'; st.zoom = 1; st.legs = Object.assign({}, M.legs); st.reviewed = false;
    setHash('#intents/' + i);
    const anyRed = M.live ? M.redEdges.length > 0 : M.result === 'blocked'; // LIVE DATA
    mainEl.innerHTML = `
      <header class="in-dh">
        <button class="bc" data-in="list">${img('left', 14)}<span class="i-a">Intents</span><span class="sl">/</span><span class="id">${esc(M.id)}</span></button>
        <button class="exp" data-in="toast" data-m="${M.live ? 'Export isn’t connected yet' : 'Exporting the evidence trail as PDF'}">${img('dl', 13)}Export</button>
      </header>
      <div class="in-canvas" id="inCanvas">
        <div class="in-stage" id="inStage"></div>
        <div class="in-left" id="inLeft"></div>
        <div class="in-legend"><span><i class="l call"></i>Call</span><span><i class="l i-cur"></i>Current hop</span><span><span class="i-k">${img('key9', 9)}</span>Credential used</span>${anyRed ? '<span><i class="l rej"></i>Rejected</span>' : ''}${M.result === 'warning' ? '<span><i class="l wrn"></i>Warning</span>' : ''}</div>
        <div class="in-play" id="inPlay"></div>
        <div class="in-zoom"><button data-in="zoom" data-d="-1" aria-label="Zoom out">${img('minus', 13)}</button><span id="inZoom">100%</span><button data-in="zoom" data-d="1" aria-label="Zoom in">${img('plus', 13)}</button><button data-in="zoom" data-d="0" aria-label="Fit">${img('fit', 13)}</button></div>
      </div>`;
    renderStage(); renderLeft(); renderPlay();
  }

  // Static graph for generated intents (same strokes as the Figma edges.svg)
  function genEdgesSVG() {
    const E = M.edges, g = (d, red) => `<path d="${d}" stroke-width="${red ? 2 : 1.25}" stroke="${red ? '#D62000' : '#C4C7CD'}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    const a = (d, red) => `<path d="${d}" stroke-width="1.5" stroke="${red ? '#D62000' : '#C4C7CD'}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    let o = '';
    Object.entries(E).forEach(([k, e]) => {
      const blockedPath = M.blockedApp !== null && k === 'gp' + M.blockedApp, red = M.live ? M.redEdges.includes(k) : M.blockedApp !== null && k === 'ag'; // LIVE DATA
      if (blockedPath) o += `<path d="${e[0]}" stroke-width="1.5" stroke="#D62000" stroke-dasharray="3 4.5" fill="none" stroke-linecap="round"/>`;
      else { o += g(e[0], red) + a(e[1], red); }
    });
    return `<svg class="in-edges" width="1192" height="952" viewBox="0 0 1192 952" aria-hidden="true">${o}</svg>`;
  }
  function renderStage() {
    const h = M.hops[st.hop - 1], red = isRed(h), on = new Set(), E = M.edges;
    if (!red && h.kind !== 'check') { if (M.who[h.from]) on.add(M.who[h.from]); if (M.who[h.to]) on.add(M.who[h.to]); }
    if (!red && h.kind === 'check') on.add('gw');
    if (M.live && !red) h.on.forEach(k => on.add(k)); // LIVE DATA
    const over = red ? '' : h.edges.map(k => `<path d="${E[k][0]}" class="ov${h.status === 'warning' ? ' wv' : ''}"/><path d="${E[k][1]}" class="ova${h.status === 'warning' ? ' wv' : ''}"/>`).join('');
    const e0 = E[h.edges[0]];
    let label;
    if (red && M.live) label = `<div class="in-hl i-red" style="left:${e0[2]}px;top:${e0[3]}px;transform:translate(-50%,-50%)"><b>${h.label[0]}</b>${esc(h.label[1])}</div>`; // LIVE DATA
    else if (red) label = M.hero ? `<div class="in-hl i-red" style="left:${h.n === 25 ? 772.5 : 790.5}px;top:418px"><b>${h.label[0]}</b>${esc(h.label[1])}</div>`
      : `<div class="in-hl i-red" style="left:${E.ag[2]}px;top:${E.ag[3] - 36}px;transform:translateX(-50%)"><b>${h.label[0]}</b>${esc(h.label[1])}</div>`;
    else if (h.status === 'warning') label = `<div class="in-hl warn" style="left:${e0[2]}px;top:${e0[3]}px;transform:translate(-50%,-50%)"><b>${h.label[0]}</b>${esc(h.label[1])}</div>`;
    else label = `<div class="in-hl blue" style="left:${e0[2]}px;top:${e0[3]}px;transform:translate(-50%,-50%)"><b>${h.n}</b>${esc(h.kind === 'check' ? (M.live ? `${h.from} check` : 'Gateway check') : shortOf(h))}</div>`;
    const keys = M.live ? M.keys : M.hero ? [[758.5, 340.5], [944.5, 340.5], [1096.5, 340.5]] : Object.keys(M.nodes).filter(k => k[0] === 'p').map(k => [Math.round(M.nodes[k].x + M.nodes[k].w / 2) - 9.5, 340.5]);
    let extra = '';
    if (M.hero) extra = `<span class="in-ns" style="left:800px;top:372px">Not sent to Jira</span><img class="in-rej" src="${A}rejected-marker.svg" width="20" height="20" alt="Rejected" style="left:845px;top:462px">`;
    else if (M.blockedApp !== null) { const p = M.nodes['p' + M.blockedApp], gw = M.nodes.gw, la = M.nodes['a' + (M.ags.length - 1)]; extra = `<span class="in-ns" style="left:${Math.round((p.x + p.w / 2 + gw.x + gw.w / 2) / 2) - 46}px;top:372px">Not sent to ${esc(M.hops[st.hop - 1].app || M.callout.app)}</span><img class="in-rej" src="${A}rejected-marker.svg" width="20" height="20" alt="Rejected" style="left:${Math.round((la.x + la.w + gw.x) / 2) - 10}px;top:462px">`; }
    $('#inStage', mainEl).innerHTML = `
      ${M.hero ? `<img class="in-edges" src="${A}edges.svg" width="1192" height="952" alt="">` : genEdgesSVG()}
      <svg class="in-over" width="1192" height="952" viewBox="0 0 1192 952" aria-hidden="true">${over}</svg>
      ${keys.filter((k, j) => M.hero || j !== M.blockedApp).map(([x, y]) => `<span class="in-key" style="left:${x}px;top:${y}px">${img('key11', 11)}</span>`).join('')}
      ${Object.entries(M.nodes).map(([k, n]) => `<div class="in-node ${n.cls || ''} ${on.has(k) ? 'on' : ''}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px"><span class="ic">${img(n.icon, 14)}</span><span class="i-nm">${esc(n.name)}</span>${n.ver ? img('verified', 14) : ''}</div>`).join('')}
      ${extra}${label}`;
    $('#inStage', mainEl).style.transform = `scale(${st.zoom})`;
  }
  const shortOf = h => { const d = h.desc || ''; return d.length > 34 ? d.slice(0, 33) + '…' : d; };

  function renderLeft() {
    const el = $('#inLeft', mainEl); if (!el) return;
    el.innerHTML = st.mode === 'hop' ? panelHTML() : detailsHTML() + timelineHTML();
    el.classList.toggle('hop', st.mode === 'hop');
    if (st.mode !== 'hop') { bindTrack(); const sc = $('#inScroll', el); if (sc) { const cur = $('.hp.i-cur', sc); if (cur) sc.scrollTop = Math.max(0, cur.offsetTop - sc.clientHeight + cur.offsetHeight + 8); } }
  }

  // Details card · 1013:945
  function detailsHTML() {
    const row = ([k, n, ic, v, act, hop]) => n ? `<button class="dr" data-in="${act}" ${hop ? `data-n="${hop}"` : ''}><span class="i-k">${k}</span><b>${n}</b>${img(ic, 13)}<span class="i-v">${esc(v)}</span>${img('cr', 13)}</button>`
      : `<div class="dr nil"><span class="i-k">${k}</span><b>0</b>${img(ic, 13)}<span class="i-v">${esc(v)}</span></div>`;
    const resPill = M.result === 'blocked' ? `${img('ban', 12)}Blocked` : M.result === 'warning' ? `${img('alert12', 12)}Warning` : `${img('check', 12)}${M.live ? esc(M.status) : 'Completed'}`; // LIVE DATA
    const c = M.callout;
    const box = !c ? '' : c.kind === 'inc' ? `<div class="i-inc"><p class="ih">${img('shieldx-red', 14)}${esc(c.title)}</p><p class="i-it">${esc(c.text)}</p><button class="op" data-in="open-hop" data-n="${c.hop}">Open hop ${c.hop}${img('arrow-dark', 12)}</button></div>`
      : `<div class="i-inc wbox"><p class="ih">${img('alert12', 14)}${esc(c.title)}</p><p class="i-it">${esc(c.text)}</p><button class="op" data-in="open-hop" data-n="${c.hop}">Open hop ${c.hop}${img('arrow-dark', 12)}</button></div>`;
    const startTxt = `${M.date}, ${tsec(0).slice(0, 5)}`;
    return `<section class="in-det">
      <div class="stt">
        <div class="pills"><span class="i-pill">${img((M.live ? M.reviewStatus === 'Acknowledged' : st.reviewed) ? 'check' : 'dashed', 12)}${M.live ? esc(M.review) : st.reviewed ? 'Reviewed' : 'Not reviewed'}</span><span class="i-pill">${resPill}</span></div>
        <button class="mk" data-in="review">${img('check', 12)}${st.reviewed ? 'Undo review' : 'Mark reviewed'}</button>
      </div>
      ${box}
      <p class="i-prompt" title="${esc(M.prompt)}">${esc(M.prompt)}</p>
      <div class="facts">
        <div><span>Owner</span><p><b>${esc(M.owner)}</b>${M.verified ? img('verified', 12) : ''}</p></div>
        <div><span>Started</span><p><b>${startTxt}</b></p></div>
        <div><span>Ran for</span><p><b>${M.live ? M.ran : M.T} s</b><em>· ${NH()} hop${NH() === 1 ? '' : 's'}</em></p></div>
        <div><span>Resources</span><p>${!M.live || M.trust === 'Trusted' ? img('check13', 13) : ''}<b>${M.live ? esc(M.trust) : 'Trusted'}</b></p></div>
      </div>
      <div class="i-hr"></div>
      <div class="inv">${M.rows.map(row).join('')}</div>
    </section>`;
  }

  // Timeline card · 1013:1049
  function legsBox(h) {
    if (M.live) return DATA.LIVE.legsBox(h); // LIVE DATA
    if (M.hero && h.n === 24) return `<div class="legs"><p><span>To gateway</span><span class="i-v">No auth · no key</span><b class="i-red">Rejected</b></p><p><span>Onward to Jira</span><span class="i-v">Not made</span><b class="mute">—</b></p></div>`;
    if (M.hero && h.n === 2) return `<div class="legs"><p><span>Signed with</span><span class="i-v">Shreya’s IDP session</span><b>Valid</b></p></div>`;
    if (h.status === 'rejected') return `<div class="legs"><p><span>To gateway</span><span class="i-v">${esc(h.leg ? `${h.leg[0]}: ${h.leg[1]}` : 'Bearer (jwt)')}</span><b class="i-red">Rejected</b></p><p><span>Onward to ${esc(h.app)}</span><span class="i-v">Not made</span><b class="mute">—</b></p></div>`;
    const fwd = h.from === 'Gateway';
    return `<div class="legs"><p><span>${fwd ? 'From gateway' : 'To gateway'}</span><span class="i-v">${fwd ? 'API key · rk_live…4f2a' : 'Bearer (jwt) · k_7f3a…91c2'}</span><b>Accepted</b></p>${fwd ? '' : `<p><span>Onward</span><span class="i-v">API key · rk_live…4f2a</span><b>Accepted</b></p>`}</div>`;
  }
  function hopRow(h) {
    const cur = h.n === st.hop, time = `+${Math.floor(h.t)}s`;
    if (h.kind === 'check') return `<button class="hp hp-c ${cur ? 'i-cur' : ''} ${h.status === 'warning' ? 'hwarn' : ''}" data-in="hop" data-n="${h.n}"><span class="hn">${h.n}</span><span class="i-hc"><span class="tx">${esc(h.text)}</span>${h.status === 'warning' ? `<span class="tw"><span class="i-tag wt">${img('alert12', 11)}Warning</span></span>` : ''}</span><span class="i-hr"><span class="tm">${time}</span></span></button>`;
    const inc = h.status === 'incident', rej = h.status === 'rejected';
    return `<div class="hp ${inc ? 'hinc' : ''} ${cur ? 'i-cur' : ''}" data-in="hop" data-n="${h.n}" role="button" tabindex="0">
      <span class="hn">${h.n}</span>
      <span class="i-hc"><b>${esc(hopTitle(h))}</b><span class="ds">${esc(h.desc)}</span>
        ${h.cred ? `<button class="cri ${rej ? 'i-red' : ''}" data-in="legs" data-n="${h.n}">${img(rej ? 'key-red' : 'key-grey', 11)}Credential info${img('cd-red', 11, st.legs[h.n] ? 'up' : '')}</button>${st.legs[h.n] ? legsBox(h) : ''}` : ''}
        ${inc ? `<span class="tw"><span class="i-tag">${img('shieldx-red11', 11)}Incident</span></span>` : ''}${M.live && h.status === 'warning' ? `<span class="tw"><span class="i-tag wt">${img('alert12', 11)}Warning</span></span>` : ''}</span>
      <span class="i-hr"><span class="tm">${time}</span>${img(inc ? 'cr-red' : 'cr', 13)}</span>
    </div>`;
  }
  function trackSVG() {
    const cur = M.hops[st.hop - 1], cx = tx(cur.t), red = isRed(cur);
    const ticks = M.hops.map(h => {
      if (h.status === 'incident') return `<rect x="${(tx(h.t) - 1.5).toFixed(2)}" width="3" height="32" fill="#D62000"/>`;
      const tall = h.cred || h.status === 'rejected' || h.status === 'warning';
      return `<rect x="${tx(h.t).toFixed(2)}" y="${tall ? 7 : 10}" width="2" height="${tall ? 18 : 12}" rx="1" fill="${h.status === 'rejected' ? '#D62000' : h.status === 'warning' ? '#C2650F' : tall ? '#3C3F46' : '#BFC2C8'}"/>`;
    }).join('');
    return `<svg width="352" height="32" viewBox="0 0 352 32" aria-hidden="true"><rect width="352" height="32" rx="6" fill="#F4F4F6"/><path d="M0 6C0 2.686 2.686 0 6 0H${cx.toFixed(2)}V32H6C2.686 32 0 29.314 0 26V6Z" fill="#E6E6EC"/>${ticks}<g filter="url(#inShadow)"><circle cx="${cx.toFixed(2)}" cy="16" r="5.75" fill="white" stroke-width="2.5" stroke="${red ? '#D62000' : '#3D45A8'}"/></g><defs><filter id="inShadow" x="-10" y="-10" width="400" height="60" filterUnits="userSpaceOnUse"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-opacity=".18"/></filter></defs></svg>`;
  }
  function timelineHTML() {
    const T = M.T, ax = [0, .25, .5, .75].map(f => Math.round(T * f)).filter((s, i, a) => !i || (s > a[i - 1] && s < T)); // LIVE DATA: short intents would repeat marks
    return `<section class="in-tl">
      <div class="i-tabs"><button class="${st.dtab === 'chain' ? 'on' : ''}" data-in="dtab" data-k="chain">${img('list', 13)}<b>Chain of custody</b><span>${NH()}</span></button><button class="${st.dtab === 'res' ? 'on' : ''}" data-in="dtab" data-k="res">${img('box', 13)}<b>Resources</b><span>${M.resources.length}</span></button></div>
      ${st.dtab === 'res' ? `<div class="i-res">${M.live ? M.resources.map(r => `<div class="rr"><span class="ic">${img(r.icon, 14)}</span><span class="i-nm"><b>${esc(r.name)}</b><span>${esc(r.detail)}</span></span><span class="ok">${r.trust === 'Trusted' ? img('check13', 13) : ''}${esc(r.trust)}</span></div>`).join('') || '<div class="ix-empty">No resources were called.</div>' : M.resources.map(r => `<div class="rr"><span class="ic">${img(r[0], 14)}</span><span class="i-nm"><b>${esc(r[1])}</b><span>${esc(r[2])}</span></span><span class="ok">${img('check13', 13)}Trusted</span></div>`).join('')}</div>` : `
      <div class="trk">
        <div class="hh"><b>Hops</b><span>${T} s · ${tsec(0).slice(0, 8)} – ${tsec(T).slice(0, 8)}</span></div>
        <div class="track" id="inTrack" role="slider" tabindex="0" aria-label="Hops" aria-valuemin="1" aria-valuemax="${NH()}" aria-valuenow="${st.hop}">${trackSVG()}</div>
        <div class="i-ax"><span style="left:0">+0s</span>${ax.slice(1).map(s => `<span class="c" style="left:${tx(s).toFixed(2)}px">+${s}s</span>`).join('')}<span class="i-r">+${T}s</span></div>
      </div>
      <div class="i-hr"></div>
      <div class="scroll" id="inScroll"><div class="list">${M.hops.map(hopRow).join('')}</div></div>`}
    </section>`;
  }
  function bindTrack() {
    const t = $('#inTrack', mainEl); if (!t) return;
    const pick = e => { const r = t.getBoundingClientRect(), x = (e.clientX - r.left) * 352 / r.width; let best = 1, d = 1e9; M.hops.forEach(h => { const dd = Math.abs(tx(h.t) - x); if (dd < d) { d = dd; best = h.n; } }); if (best !== st.hop) { stopPlay(); setHop(best); } };
    t.addEventListener('pointerdown', e => { t.setPointerCapture(e.pointerId); pick(e); const mv = ev => pick(ev), up = () => { t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', up); }; t.addEventListener('pointermove', mv); t.addEventListener('pointerup', up); });
    t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); stopPlay(); setHop(st.hop + (e.key === 'ArrowRight' ? 1 : -1)); } });
  }

  // Interaction panel · 1014:462 / 1014:624
  const kvs = rows => rows.map(([k, v]) => `<p><span>${k}</span><span>${esc(v)}</span></p>`).join('');
  function credSection(h) {
    if (M.live) return DATA.LIVE.credSection(h); // LIVE DATA
    if (M.hero && h.n === 24) return `
      <div class="leg"><div class="lh"><span><em>1</em><b>Agent → Gateway, as sent</b></span><b class="i-red">Rejected</b></div>
        ${kvs([['Token holder', '—'], ['Acting as', '—'], ['Token activity', 'No auth'], ['Auth method', 'None'], ['Key', '—']])}</div>
      <div class="leg"><div class="lh"><span><em>2</em><b>Gateway → Jira, onward</b></span><b class="mute">Not made</b></div><p class="nt">The gateway stopped the call, so no credential was presented to Jira.</p></div>`;
    if (h.status === 'rejected') return `
      <div class="leg"><div class="lh"><span><em>1</em><b>Agent → Gateway, as sent</b></span><b class="i-red">Rejected</b></div>
        ${kvs([[h.leg[0], h.leg[1]], [h.leg[2], h.leg[3]], ['Auth method', 'Bearer (jwt)']])}</div>
      <div class="leg"><div class="lh"><span><em>2</em><b>Gateway → ${esc(h.app)}, onward</b></span><b class="mute">Not made</b></div><p class="nt">The gateway stopped the call, so no credential was presented to ${esc(h.app)}.</p></div>`;
    if (!h.cred) return `<div class="leg"><p class="nt">No credential was presented on this hop.</p></div>`;
    if (M.hero && h.n === 2) return `<div class="leg"><div class="lh"><span><em>1</em><b>Shreya → Provenance Layer</b></span><b>Valid</b></div>${kvs([['Token holder', 'Shreya'], ['Auth method', 'IDP session (SSO)'], ['Key', 'idp_9c1e…a07b']])}</div>`;
    const fwd = h.from === 'Gateway', agent = M.hero ? 'Dispute Agent' : M.ags[M.ags.length - 1];
    return `<div class="leg"><div class="lh"><span><em>1</em><b>${fwd ? `Gateway → ${esc(h.to)}` : 'Agent → Gateway, as sent'}</b></span><b>Accepted</b></div>
        ${kvs(fwd ? [['Token holder', 'Gateway'], ['Acting as', `${agent} for ${M.owner}`], ['Token activity', 'Active'], ['Auth method', 'API key (restricted)'], ['Key', 'rk_live…4f2a']] : [['Token holder', agent], ['Acting as', M.owner], ['Token activity', 'Active'], ['Auth method', 'Bearer (jwt)'], ['Key', 'k_7f3a…91c2']])}</div>`;
  }
  function checksHTML(h) {
    if (!M.hero || (h.n !== 24 && h.n !== 19)) return '';
    const c = (ok, t, s) => ok ? `<div class="chk">${img('check13', 13)}<div><b>${t}</b><span>${s}</span></div></div>` : `<div class="chk warn">${img('alert13-dark', 13)}<div><b>${t}</b><span>${s}</span></div></div>`;
    return `<p class="i-pc">Policy checks the agent reported</p>
      ${c(true, 'Inside filing window', '0 days old, limit 120')}${c(true, 'Under auto-resolve cap', '18.00 vs cap 25.00')}
      ${c(false, 'No strong authentication on a fraud claim', 'Marked passed, but 3DS was not authenticated (ECI 07), the device is not known and the login was 5,000 km from the payment.')}
      ${c(true, 'Few recent disputes', '0 in 90 days, max 1')}${c(true, 'Known dispute category', 'fraud')}`;
  }
  const hashOf = h => M.live ? [esc(h.hash), esc(h.hash.length > 20 ? h.hash.slice(0, 8) + '…' + h.hash.slice(-6) : h.hash || '—')] : M.hero && h.n === 24 ? ['9bb64d349b01a7cbe3dd3f0e2c…f8010c', '9bb64d34…f8010c'] : (() => { const a = ((h.n + hsh(M.id)) * 2654435761 >>> 0).toString(16).padStart(8, '0'), b = ((h.n * 40503 + hsh(M.id)) >>> 0).toString(16).slice(-6); return [a + 'a7cbe3dd3f0e2c…' + b, a + '…' + b]; })();
  function rawJSON(h) {
    if (M.live) return h.raw || 'No raw data was stored for this hop.'; // LIVE DATA
    const st0 = h.status === 'ok' || h.status === 'warning' ? 200 : 1000;
    return `{\n  "from": "bafybmig5m4ujvfx7urhnb3…btb5m",\n  "to": "${h.kind === 'check' || h.status === 'incident' ? 'bafybmicm2ixvwvjw4g7…isnsi' : ''}",\n  "payload": "{\\"body\\":\\"{\\\\\\"body\\\\\\":\\\\\\"${esc(M.hero && h.n === 24 ? 'Auto-resolved by policy…' : (h.body || h.text || '').slice(0, 24) + '…')}\\",\n  "epoch": ${1796107954 + Math.floor(h.t)},\n  "status_code": ${st0},\n  "run_id": "${M.run}",\n  "hash": "${hashOf(h)[0]}"\n}`;
  }
  function panelHTML() {
    const h = M.hops[st.hop - 1], rej = h.status === 'rejected', inc = h.status === 'incident', wrn = h.status === 'warning', N = NH();
    const tags = M.live ? DATA.LIVE.tags(h) : wrn ? `<span class="i-pill">${img('check', 12)}Allowed</span><span class="i-pill">${img('alert12', 12)}Warning · ${esc(M.label)}</span>`
      : h.kind === 'check' ? `<span class="i-pill">${img('check', 12)}Allowed</span>`
      : rej ? `<span class="i-pill">${img('ban', 12)}Rejected</span>${M.hero ? `<span class="i-pill">${img('alert12', 12)}No auth</span>` : `<span class="i-pill">${img('alert12', 12)}${esc(M.label)}</span>`}`
      : inc ? `<span class="i-pill">${img('shieldx-red', 12)}Incident</span><span class="i-pill">${img('ban', 12)}Rejected</span>`
      : `<span class="i-pill">${img('check', 12)}Allowed</span>${h.cred ? `<span class="i-pill">${img('key-grey', 12)}${M.hero && h.n === 2 ? 'IDP session' : h.from === 'Gateway' ? 'API key' : 'Bearer (jwt)'}</span>` : ''}`;
    const c = M.callout;
    const callout = M.live ? DATA.LIVE.callout(h, M.hops) : rej ? `<div class="i-inc"><p class="ih">${img('shieldx-red', 14)}Led to the incident at hop ${c.hop}</p><p class="i-it">${M.hero ? 'The gateway’s intent check flagged this call: the prompt asked to credit and chargeback, or decline the claim, and this call posts a comment to Jira instead.' : esc(c.text)}</p><button class="op" data-in="open-hop" data-n="${c.hop}">Open hop ${c.hop}${img('arrow-dark', 12)}</button></div>`
      : inc ? `<div class="i-inc"><p class="ih">${img('shieldx-red', 14)}${M.hero ? 'Incident · intent drift' : `Incident · ${esc(M.label.toLowerCase())}`}</p><p class="i-it">${M.hero ? 'The agent tried to add a comment to Jira issue KAN-29 that the prompt didn’t ask for. The gateway rejected it at hop 24.' : esc(c.text)}</p><button class="op" data-in="open-hop" data-n="${h.n - 1}">Open hop ${h.n - 1}${img('arrow-dark', 12)}</button></div>`
      : wrn ? `<div class="i-inc wbox"><p class="ih">${img('alert12', 14)}Warning · ${esc(M.label.toLowerCase())}</p><p class="i-it">${esc(c.text)}</p></div>` : '';
    const json = M.live ? h.json : JSON.stringify({ method: h.method || 'CHECK', call: h.call || h.text, body: h.body || h.text }, null, 2), hs = hashOf(h);
    return `<section class="in-pan" id="inPan"><div class="pb">
      <div class="i-nav"><button class="bk" data-in="back">${img('left13', 13)}Chain of custody</button>
        <div class="i-stp"><button data-in="step" data-d="-1" ${st.hop <= 1 ? 'disabled' : ''} aria-label="Previous hop">${img('cl13', 13)}</button><span>${st.hop} of ${N}</span><button data-in="step" data-d="1" ${st.hop >= N ? 'disabled' : ''} aria-label="Next hop">${img('cr13', 13)}</button></div></div>
      <div class="ttl"><p class="t1"><span class="i-n ${inc ? 'i-red' : ''}">${h.n}</span><b>${esc(hopTitle(h))}</b></p><p class="i-meta">+${Math.floor(h.t)}s · ${M.date}, ${tsec(h.t)} · ${esc(h.method || 'CHECK')}</p><div class="i-tags">${tags}</div></div>
      ${callout}
      <div class="i-acts"><button class="ask" data-in="ask">${img('spark', 13)}Ask ADNA about this hop</button><button class="full" data-in="toast" data-m="Full view isn’t part of this prototype">Full view</button></div>
      <div class="i-sec"><p class="i-sh">Credential</p>${credSection(h)}</div>
      <div class="i-sec"><div class="shr"><p class="i-sh">Message</p><div class="seg2"><button class="${st.msg === 'read' ? 'on' : ''}" data-in="msg" data-k="read">Readable</button><button class="${st.msg === 'json' ? 'on' : ''}" data-in="msg" data-k="json">JSON</button></div></div>
        ${st.msg === 'json' ? `<pre class="js">${esc(json)}</pre>` : `<p class="i-kv"><span>Call</span><span>${esc(h.call || h.text).replace(/-/g, '‑').replace(/\//g, '/<wbr>')}</span></p><p class="q">${esc(h.body || h.text)}</p>${checksHTML(h)}`}</div>
      <div class="i-sec"><p class="i-sh">Metadata</p>
        <p class="i-kv"><span>Interaction ID</span><span class="i-mono">${M.live ? esc(h.id) : `${esc(M.idFull)}-${h.n}`}<button data-in="copy" data-v="${M.live ? esc(h.id) : `${esc(M.idFull)}-${h.n}`}" aria-label="Copy interaction ID">${img('copy', 12)}</button></span></p>
        <p class="i-kv"><span>Time</span><span>${M.date}, ${tsec(h.t).slice(0, 8)} · ${M.ago}</span></p>
        <p class="i-kv"><span>Incident here</span><span>${M.live ? (inc ? `Yes · ${esc(h.issue)}` : 'No') : inc ? `Yes · ${M.hero ? 'intent drift' : esc(M.label.toLowerCase())}` : rej ? `No · flagged on hop ${c.hop}` : 'No'}</span></p>
        <p class="i-kv"><span>Run</span><span class="i-mono">${M.live ? esc(h.run || '—') : M.run}</span></p>
        <p class="i-kv"><span>Hash</span><span class="i-mono">${hs[1]}<button data-in="copy" data-v="${hs[0]}" aria-label="Copy hash">${img('copy', 12)}</button></span></p>
      </div>
      <div class="raw ${st.raw ? 'open' : ''}">
        <button class="rh" data-in="raw">${img('code', 13)}<b>Raw data</b><span>${st.raw ? (M.live ? DATA.LIVE.rawSize(h) : 'JSON · 2.1 KB') : 'from, payload, epoch, status, hash'}</span><i></i>${st.raw ? `<span class="i-cp" data-in="copyraw">${img('copy', 12)}Copy</span>` : ''}${img(st.raw ? 'cd-red' : 'cr', 13)}</button>
        ${st.raw ? `<pre>${esc(rawJSON(h))}</pre>` : ''}
      </div>
    </div><div class="fade"></div></section>`;
  }

  // Playback · 1013:650
  function renderPlay() {
    const h = M.hops[st.hop - 1], N = NH();
    $('#inPlay', mainEl).innerHTML = `<button data-in="step" data-d="-1" aria-label="Previous hop">${img('cl', 14)}</button><button class="pp" data-in="play" aria-label="${st.playing ? 'Pause' : 'Play'}">${img(st.playing ? 'pause' : 'play', 14)}</button><button data-in="step" data-d="1" aria-label="Next hop">${img('cr14', 14)}</button><i class="i-sep"></i><span class="hop">Hop <b>${st.hop}</b> of ${N} · +${Math.floor(h.t)}s</span><i class="i-sep"></i><button class="spd" data-in="speed">${st.speed}×</button>`;
  }
  function setHop(n, openPanel) {
    n = Math.max(1, Math.min(NH(), n)); st.hop = n;
    if (openPanel) { st.mode = 'hop'; st.raw = false; st.msg = 'read'; }
    renderStage(); renderPlay();
    if (st.mode === 'hop') { renderLeft(); const p = $('#inPan .pb', mainEl); if (p) p.scrollTop = 0; }
    else {
      const tr = $('#inTrack', mainEl); if (tr) { tr.innerHTML = trackSVG(); tr.setAttribute('aria-valuenow', n); }
      $$('#inScroll .hp', mainEl).forEach(r => r.classList.toggle('i-cur', +r.dataset.n === n));
      const cur = $('#inScroll .hp.i-cur', mainEl), sc = $('#inScroll', mainEl);
      if (cur && sc && (cur.offsetTop < sc.scrollTop || cur.offsetTop + cur.offsetHeight > sc.scrollTop + sc.clientHeight)) sc.scrollTop = cur.offsetTop - 40;
    }
  }
  function stopPlay() { if (st.playing) { clearInterval(st.playing); st.playing = null; if (mainEl && $('#inPlay', mainEl)) renderPlay(); } }
  function togglePlay() {
    if (st.playing) return stopPlay();
    if (st.hop >= NH()) setHop(1);
    st.playing = setInterval(() => { if (st.hop >= NH()) return stopPlay(); setHop(st.hop + 1); }, 900 / st.speed);
    renderPlay();
  }

  // ---------------- Events ----------------
  function onClick(e) {
    const el = e.target.closest('[data-in]'); if (!el || !mainEl.contains(el)) return;
    const a = el.dataset.in;
    switch (a) {
      case 'range': st.range = el.dataset.k; showList(); break;
      case 'tab': st.tab = el.dataset.k; showList(); break;
      case 'filter': e.stopPropagation(); if (pop && pop.dataset.for === 'filter') closePop(); else filterPop(el); break;
      case 'fpop': e.stopPropagation(); if (pop && pop.dataset.for === el.dataset.k) closePop(); else fPop(el); break;
      case 'edit': e.stopPropagation(); if (pop && pop.dataset.for === 'edit') closePop(); else editPop(el); break;
      case 'keys': e.stopPropagation(); if (pop && pop.dataset.for === 'keys') closePop(); else keysPop(el); break;
      case 'export': exportCSV(); break;
      case 'clear': FL.chips = []; FL.adv = null; st.q = ''; showList(); break;
      case 'more': st.shown = (st.shown || 50) + 50; renderRows(); break;
      case 'reset': FL.chips = []; FL.adv = null; ls.sorts = [{ k: 'time', dir: 1 }]; st.when = { op: 'within', d: '', a: '', b: '' }; st.range = RANGE0; closePop(); refresh(); break;
      case 'sort': { const k = el.dataset.k, s0 = ls.sorts[0]; if (s0 && s0.k === k) s0.dir = -s0.dir; else ls.sorts = [{ k, dir: 1 }]; refresh(); break; }
      case 'filtermenu': e.stopPropagation(); if (pop && pop.dataset.for === 'filtermenu') closePop(); else filterMenu(el); break;
      case 'sortpop': e.stopPropagation(); if (pop && pop.dataset.for === 'sortpop') closePop(); else sortPop(el); break;
      case 'whenpop': e.stopPropagation(); if (pop && pop.dataset.for === 'whenpop') closePop(); else whenPop(el); break;
      case 'advpop': e.stopPropagation(); if (pop && pop.dataset.for === 'advpop') closePop(); else advPop(el); break;
      case 'chip': { e.stopPropagation(); const f = FL.chips.find(x => x.id === +el.dataset.id); if (!f) break; if (pop && pop.dataset.for === 'chip:' + f.id) closePop(); else chipPop(f, el); break; }
      case 'row': e.stopPropagation(); showIntent(+el.dataset.u); window.scrollTo(0, 0); break;
      case 'list': showList(); break;
      case 'toast': toast(esc(el.dataset.m)); break;
      case 'review': if (M.live) { toast('Saving reviews isn’t connected yet'); break; } // LIVE DATA
        st.reviewed = !st.reviewed; renderLeft(); if (st.reviewed) toast('Marked reviewed <span class="muted">· logged</span>'); break;
      case 'open-hop': stopPlay(); setHop(+el.dataset.n, true); break;
      case 'hop': if (e.target.closest('[data-in="legs"]')) break; stopPlay(); setHop(+el.dataset.n, true); break;
      case 'legs': e.stopPropagation(); { const n = +el.dataset.n; st.legs[n] = !st.legs[n]; const sc = $('#inScroll', mainEl), top = sc ? sc.scrollTop : 0; renderLeft(); const s2 = $('#inScroll', mainEl); if (s2) s2.scrollTop = top; } break;
      case 'back': st.mode = 'details'; renderLeft(); renderStage(); break;
      case 'step': stopPlay(); setHop(st.hop + (+el.dataset.d)); break;
      case 'play': togglePlay(); break;
      case 'speed': st.speed = st.speed === 1 ? 2 : st.speed === 2 ? 4 : 1; if (st.playing) { stopPlay(); togglePlay(); } else renderPlay(); break;
      case 'zoom': { const d = +el.dataset.d; st.zoom = d === 0 ? 1 : Math.max(.5, Math.min(1.5, Math.round((st.zoom + d * .1) * 10) / 10)); $('#inStage', mainEl).style.transform = `scale(${st.zoom})`; $('#inZoom', mainEl).textContent = Math.round(st.zoom * 100) + '%'; break; }
      case 'dtab': st.dtab = el.dataset.k; renderLeft(); break;
      case 'go-agent': if (window.AGENTS_PAGE) window.AGENTS_PAGE.open(); break;
      case 'go-res': st.dtab = 'res'; renderLeft(); break;
      case 'go-hop': stopPlay(); setHop(+el.dataset.n, true); break;
      case 'msg': st.msg = el.dataset.k; renderLeft(); break;
      case 'raw': if (e.target.closest('[data-in="copyraw"]')) { try { navigator.clipboard.writeText(rawJSON(M.hops[st.hop - 1])); } catch (err) {} toast('Raw data copied'); break; } { const p = $('#inPan .pb', mainEl), top = p ? p.scrollTop : 0; st.raw = !st.raw; renderLeft(); const p2 = $('#inPan .pb', mainEl); if (p2) p2.scrollTop = st.raw ? p2.scrollHeight : top; renderStage(); } break;
      case 'copy': e.stopPropagation(); try { navigator.clipboard.writeText(el.dataset.v); } catch (err) {} toast('Copied'); break;
      case 'ask': if (M.live) { toast('Ask ADNA isn’t connected to live data yet'); break; } // LIVE DATA
        if (window.ASK) window.ASK.ask(`Explain hop ${st.hop} of intent ${M.id}: ${hopTitle(M.hops[st.hop - 1])}`); break;
    }
  }
  document.addEventListener('keydown', e => {
    if (st.open && e.key === 'Escape' && pop && pop.contains(document.activeElement)) { e.preventDefault(); closePop(); return; }
    if (st.open && st.cur === null && e.key === 'Escape' && document.activeElement.id === 'inQ') { e.preventDefault(); const q = document.activeElement; if (q.value) { q.value = ''; st.q = ''; renderRows(); } else q.blur(); return; }
    if (!st.open || (window.ASK && window.ASK.isOpen()) || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && pop) return closePop();
    if (st.cur === null) {
      if (e.key === 'Enter' && (document.activeElement.classList.contains('ix-r') || document.activeElement.classList.contains('in-tr'))) { e.preventDefault(); showIntent(+document.activeElement.dataset.u); window.scrollTo(0, 0); }
      const dn = e.key === 'ArrowDown' || e.key === 'j', upk = e.key === 'ArrowUp' || e.key === 'k';
      if (dn || upk) { const r = $$('.ix-r, .in-tr', mainEl); if (!r.length) return; e.preventDefault(); const i = r.indexOf(document.activeElement); const t = r[i < 0 ? 0 : Math.max(0, Math.min(r.length - 1, i + (dn ? 1 : -1)))]; t.focus(); t.scrollIntoView({ block: 'nearest' }); }
      if (e.key === '/') { e.preventDefault(); const q = $('#inQ', mainEl); if (q) q.focus(); }
      if (e.key === 'v' || e.key === 'V') { setLayout(LAYOUTS[(LAYOUTS.indexOf(V.layout) + 1) % LAYOUTS.length]); toast('Layout: ' + LAYNAME[V.layout]); }
      if ((e.key === 'c' || e.key === 'C') && V.layout !== 'classic') toggleCritical();
      return;
    }
    if (!M) { if (e.key === 'Escape') { e.preventDefault(); showList(); } return; } // LIVE DATA: still loading
    if (e.key === 'Escape') { e.preventDefault(); if (st.mode === 'hop') { st.mode = 'details'; renderLeft(); renderStage(); } else showList(); }
    if (e.key === 'ArrowRight' || e.key === 'j') { e.preventDefault(); stopPlay(); setHop(st.hop + 1); }
    if (e.key === 'ArrowLeft' || e.key === 'k') { e.preventDefault(); stopPlay(); setHop(st.hop - 1); }
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  }, true);

  window.INTENTS = { open, close, isOpen: () => st.open, refresh: () => { if (st.cur === null) refreshBar(); } }; // LIVE DATA: added refresh, for the list only
  const hb = decodeURIComponent(location.hash || '');
  if (hb.startsWith('#intents')) setTimeout(() => open(hb.split('/')[1]), 0);
})();
