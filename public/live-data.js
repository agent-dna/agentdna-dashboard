/*
 * Fills the prototype's Intents table with the signed-in person's real intents.
 * Loaded by prototype/index.html just before intents.js. At /prototype/index.html it does nothing,
 * so that address still shows the original sample data.
 */
(function () {
  if (location.pathname.startsWith("/prototype/")) return;

  const PARALLEL_REQUESTS = 4;
  /** The table searches, filters and sorts in the browser, so it needs every row, up to this many pages. */
  const MAX_PAGES = 100;
  const RANGE_MINUTES = { "24h": 1440, "7d": 10080, "30d": 43200, all: Infinity };
  const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

  const data = window.INTENTS_DATA;
  const live = { rows: [], message: "Loading intents…" };
  const byId = new Map();
  data.LIVE = live;
  updateTotals();

  // Real names can be longer than the sample's first names, and an unknown score must not look green.
  document.head.insertAdjacentHTML(
    "beforeend",
    `<style>
      .ix-r .c-by, .in-tr .c-by { overflow: hidden; }
      .ix-r .lhi, .in-tr .lhi { background: #f4f4f6 !important; color: #9599a0 !important; }
    </style>`,
  );

  const two = (number) => String(number).padStart(2, "0");

  /** Same fields as `timeOf` in intents.js, counted from now instead of the demo's fixed date. */
  function timeOf(at) {
    const d = new Date(at);
    const m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
    const date = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
    const clock = `${two(d.getHours())}:${two(d.getMinutes())}`;
    const ago =
      m < 60
        ? `${m} min ago`
        : m < 1440
          ? `${Math.floor(m / 60)} h ago`
          : `${Math.floor(m / 1440)} d ago`;
    return {
      m,
      d,
      key: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
      date,
      clock,
      sub: m < 1440 ? clock : `${date}, ${clock}`,
      full: `${date}, ${clock}:${two(d.getSeconds())}`,
      ago,
    };
  }

  live.timeOf = timeOf;

  // The API doesn't send agent names or LHI scores yet: show the count, and a dash for the score.
  const noScore = { toFixed: () => "–", valueOf: () => NaN };

  /** Same fields as `rowOf` in intents.js. */
  function toRow(intent, index) {
    const agents = [[`${intent.agentsCount} agent${intent.agentsCount === 1 ? "" : "s"}`, noScore]];
    return {
      id: intent.id,
      i: index,
      u: index + 1,
      n: index + 1,
      res: intent.result,
      apps: intent.apps.map((name) => [name, "r"]),
      code: intent.code,
      label: intent.label,
      sev: intent.severity,
      agents,
      agentsOrig: agents,
      minLhi: NaN,
      owner: intent.owner,
      verified: false,
      prompt: intent.prompt,
      inter: intent.interactions,
      t: timeOf(intent.at),
    };
  }

  /** The numbers on the tabs. */
  function updateTotals() {
    for (const [range, minutes] of Object.entries(RANGE_MINUTES)) {
      const rows = live.rows.filter((row) => row.t.m < minutes);
      const count = (result) => rows.filter((row) => row.res === result).length;
      data.TOTALS[range] = {
        all: rows.length,
        blocked: count("blocked"),
        warning: count("warning"),
        successful: count("successful"),
      };
    }
  }

  function show() {
    live.rows = [...byId.values()].sort((a, b) => b.at.localeCompare(a.at)).map(toRow);
    updateTotals();
    const intents = window.INTENTS;
    if (!intents || !intents.isOpen()) return;

    // Redrawing the list replaces the search box: keep the cursor where it was.
    const search = document.activeElement;
    const isSearching = search && search.id === "inQ";
    intents.refresh();
    if (!isSearching) return;
    const input = document.getElementById("inQ");
    input.focus();
    input.setSelectionRange(search.selectionStart, search.selectionEnd);
  }

  async function loadPage(page) {
    const response = await fetch(`/api/intents?page=${page}`);
    if (response.status === 401) {
      location.replace("/login");
      return new Promise(() => {}); // Nothing more to do: the page is leaving.
    }
    if (!response.ok) throw new Error(String(response.status));
    const body = await response.json();
    // New intents push older ones onto the next page, so pages can overlap.
    for (const row of body.rows) byId.set(row.id, row);
    return body;
  }

  async function load() {
    const first = await loadPage(1);
    live.message = "";
    show();

    const pages = Math.ceil(first.total / first.pageSize);
    const last = Math.min(pages, MAX_PAGES);
    if (last < 2) return;

    let next = 2;
    let failed = 0;
    const worker = async () => {
      while (next <= last) {
        await loadPage(next++).catch(() => failed++);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, worker));
    show();

    if (failed) window.ADNA.toast("Some intents couldn’t be loaded. Refresh to try again.");
    else if (pages > last)
      window.ADNA.toast(`Showing the newest ${byId.size.toLocaleString("en-US")} intents`);
  }

  load().catch((error) => {
    live.message =
      error.message === "403"
        ? "Your account can’t see intents. It needs an API key or admin rights."
        : "Couldn’t load intents. Refresh to try again.";
    show();
  });
})();
