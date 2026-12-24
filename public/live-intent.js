/*
 * Connects the prototype's intent page to `/api/intent-info`. Loaded by prototype/index.html after
 * live-data.js and before intents.js, which calls these functions at the lines marked LIVE DATA.
 * The server has already turned the API's answer into hops, nodes and lines: src/lib/intent-page.
 */
(function () {
  const live = window.INTENTS_DATA.LIVE;
  if (!live) return;

  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const img = (name, size) =>
    `<img class="ii" src="assets/intents/${name}.svg" width="${size}" height="${size}" alt="">`;
  const pill = (icon, text) => `<span class="i-pill">${img(icon, 12)}${esc(text)}</span>`;
  const shortId = (id) => (id.length > 16 ? `${id.slice(0, 8)}…${id.slice(-6)}` : id);
  const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

  const messages = {
    403: "Your account can’t see this intent.",
    404: "This intent doesn’t exist.",
  };
  const reviewLabels = { Unreviewed: "Not reviewed", Acknowledged: "Reviewed" };

  /** Resolves to the page's model, or to `{ error }` with a message to show instead. */
  live.loadIntent = async (id) => {
    try {
      const response = await fetch(`/api/intent-info?intentID=${encodeURIComponent(id)}`);
      if (response.status === 401) {
        location.replace("/login");
        return new Promise(() => {}); // Nothing more to do: the page is leaving.
      }
      if (!response.ok) {
        return { error: messages[response.status] ?? "Couldn’t load this intent. Try again." };
      }
      const page = await response.json();
      if (page.hops.length === 0) return { error: "This intent has no interactions yet." };

      const time = live.timeOf(page.startedAt);
      return {
        ...page,
        live: true,
        hero: false,
        u: encodeURIComponent(page.id),
        id: page.id.length > 12 ? `${page.id.slice(0, 4)}…${page.id.slice(-3)}` : page.id,
        idFull: page.id,
        date: time.date,
        ago: time.ago,
        start: [time.d.getHours(), time.d.getMinutes(), time.d.getSeconds()],
        status: capitalize(page.status || "unknown"),
        review: reviewLabels[page.reviewStatus] ?? page.reviewStatus,
        prompt: page.prompt ? `“${page.prompt}”` : "No prompt recorded",
        verified: false,
        blockedApp: null,
        who: {},
        // Show the evidence of rejected calls straight away, as the design does.
        legs: Object.fromEntries(
          page.hops.filter((hop) => hop.status === "rejected").map((hop) => [hop.n, true]),
        ),
      };
    } catch {
      return { error: "Couldn’t load this intent. Try again." };
    }
  };

  const statusHTML = (status) =>
    status === "rejected"
      ? '<b class="i-red">Rejected</b>'
      : status === "accepted"
        ? "<b>Accepted</b>"
        : `<b class="mute">${esc(capitalize(status || "unknown"))}</b>`;

  /** "Credential info" in the list of hops. */
  live.legsBox = (hop) =>
    `<div class="legs">${hop.evidence
      .map(
        (leg) =>
          `<p><span>${esc(leg.short)}</span><span class="i-v">${esc(leg.method)}${leg.credential ? ` · ${esc(shortId(leg.credential))}` : ""}</span>${statusHTML(leg.status)}</p>`,
      )
      .join("")}</div>`;

  /** The Credential section of an opened hop. Shows only what was observed. */
  live.credSection = (hop) => {
    if (hop.evidence.length === 0) {
      return '<div class="leg"><p class="nt">No credential evidence was recorded for this hop.</p></div>';
    }
    return hop.evidence
      .map((leg, index) => {
        const rows = [
          ["Auth method", leg.method],
          ["Credential", leg.credential ? shortId(leg.credential) : "—"],
          ["Identity", leg.identity || "Not identified"],
          ["Destination", leg.destination],
          ["Key version", leg.keyVersion],
          ["Observed", leg.observedAt && live.timeOf(leg.observedAt).full],
        ].filter(([, value]) => value);
        return `<div class="leg"><div class="lh"><span style="min-width:0"><em>${index + 1}</em><b style="overflow:hidden;text-overflow:ellipsis">${esc(leg.title)}</b></span>${statusHTML(leg.status)}</div>
          ${rows.map(([key, value]) => `<p><span>${key}</span><span style="min-width:0;word-break:break-word">${esc(value)}</span></p>`).join("")}</div>`;
      })
      .join("");
  };

  /** The pills under an opened hop's title. */
  live.tags = (hop) => {
    const tags = [];
    if (hop.status === "incident") tags.push(pill("shieldx-red", `Incident · ${hop.issue}`));
    else if (hop.status === "rejected") tags.push(pill("ban", "Rejected"));
    else if (hop.kind === "check") tags.push(pill("check", "Allowed"));
    if (hop.warning) tags.push(pill("alert12", `Warning · ${hop.warning}`));
    if (tags.length === 0) tags.push(pill("check", "No issues"));
    const credential = hop.evidence.find((leg) => leg.credential);
    if (credential) tags.push(pill("key-grey", credential.method));
    return tags.join("");
  };

  /** The box above the Credential section: what went wrong on this hop. */
  live.callout = (hop, hops) => {
    if (hop.status === "incident") {
      return `<div class="i-inc"><p class="ih">${img("shieldx-red", 14)}Incident · ${esc(hop.issue)}</p><p class="i-it">${esc(hop.desc)}</p></div>`;
    }
    if (hop.status !== "rejected") return "";
    const incident = hops.find((other) => other.n > hop.n && other.status === "incident");
    return `<div class="i-inc"><p class="ih">${img("shieldx-red", 14)}Call rejected</p><p class="i-it">${incident ? `An incident followed at hop ${incident.n}.` : "The receiver didn’t accept this call."}</p>${incident ? `<button class="op" data-in="open-hop" data-n="${incident.n}">Open hop ${incident.n}${img("arrow-dark", 12)}</button>` : ""}</div>`;
  };

  live.rawSize = (hop) => `JSON · ${(new Blob([hop.raw]).size / 1024).toFixed(1)} KB`;

  // Real data has longer text than the samples: wrap pills, and break long IDs and URLs to fit their boxes.
  document.head.insertAdjacentHTML(
    "beforeend",
    `<style>
      .in-pan .i-tags { flex-wrap: wrap; }
      .in-pan .leg .lh { gap: 8px; }
      .in-pan .raw pre { max-height: 420px; overflow: auto; }
      .in-main .i-inc .i-it, .in-tl .i-hc .ds, .in-pan .q, .in-pan .ttl b, .in-pan .i-kv > span:last-child, .in-det { overflow-wrap: anywhere; }
    </style>`,
  );
})();
