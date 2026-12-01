import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { MetricTile } from "../components/MetricTile";
import { Tabs } from "../components/Tabs";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { InfoStat } from "../components/InfoStat";
import { LedgerTable } from "../components/LedgerTable";
import { Pagination } from "../components/Pagination";
import { useDrawer } from "../context/DrawerContext";
import { IntentIdChip } from "../context/IntentNumbersContext";
import { initials, timeAgo } from "../lib/format";
import { useResolveName } from "../context/DirectoryContext";
import { ThreatPill } from "../components/ThreatPill";
import { usePresentedCredentials, useUserInfo } from "../data/hooks";
import { PresentedCredentialsTable } from "../components/PresentedCredentialsTable";
import { UserApplicationsTable } from "../components/UserApplicationsTable";
import { RevokeUserModal } from "../components/forms/RevokeUserModal";
import { useAuth } from "../context/AuthContext";
import type { DeployedAgent } from "../data/api";
import { ApiError } from "../api/client";
import type { Intent } from "../types";

type Tab = "intents" | "threats" | "agents" | "credentials" | "applications";

/**
 * A user's page (/users/:userId, from /user-info), or with `kind="admin"` an admin's
 * (`:userId` is the user's email, or a DID where only that is known; see lib/userLinks),
 * (/admins/:adminId, from /admins/:id, which returns the same shape). An admin's page has no
 * Users list to go back to and no revoke/whitelist (/admins/:id doesn't return `status`).
 */
export function UserDetailPage({ kind = "user" }: { kind?: "user" | "admin" }) {
  const params = useParams<{ userId: string; adminId: string }>();
  const isAdminPage = kind === "admin";
  const userId = (isAdminPage ? params.adminId : params.userId) ?? "";
  const navigate = useNavigate();
  const resolve = useResolveName();
  // Users go back to the Users list; there is no list of admins, so an admin's page goes back.
  const goBack = () => (isAdminPage ? navigate(-1) : navigate("/users"));
  const backLabel = isAdminPage ? "Back" : "Users";
  const { openDrawer } = useDrawer();
  const { user: me } = useAuth();

  const [tab, setTab] = useState<Tab>("intents");
  const [intentsPage, setIntentsPage] = useState(1);
  const [threatsPage, setThreatsPage] = useState(1);
  const [agentsPage, setAgentsPage] = useState(1);
  const [credentialsPage, setCredentialsPage] = useState(1);

  const [revokeOpen, setRevokeOpen] = useState(false);

  const { data: result, loading, error, refetch } = useUserInfo(
    // The page has no interactions table, so the interactions section always asks for page 1.
    userId, 1, intentsPage, threatsPage, agentsPage, kind,
  );
  // The credentials this user (or admin) presented, paged on their own.
  const creds = usePresentedCredentials({ kind, id: userId }, credentialsPage);

  // ─── Loading ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="page">
        <div className="stub"><h2>Loading…</h2></div>
      </div>
    );
  }

  // ─── Not found / not allowed / timed out ─────────────────────────────────
  if (!result) {
    const status = error instanceof ApiError ? error.status : 0;
    const what = isAdminPage ? "Admin" : "User";
    const failure =
      status === 403
        ? { title: "You can't view this profile", text: "Only admins can open other users' profiles.", retry: false }
        : status === 404 || !error
          ? { title: `${what} not found`, text: `No such ${what.toLowerCase()} in this org.`, retry: false }
          : status === 504
            ? { title: "This is taking too long", text: "The server didn't answer in time.", retry: true }
            : { title: `Couldn't load this ${what.toLowerCase()}`, text: error?.message || "Something went wrong.", retry: true };
    return (
      <div className="page">
        {/* Breadcrumb */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14, fontSize: 13 }}>
          <button className="btn ghost" style={{ padding: "4px 8px", fontSize: 12.5 }} onClick={goBack}>
            <Icon name="arrowRight" size={12} style={{ transform: "rotate(180deg)" }} /> {backLabel}
          </button>
          <span style={{ color: "var(--fg-faint)" }}>/</span>
          <span style={{ color: "var(--fg-muted)", fontFamily: "var(--font-mono)", fontSize: 12 }}>{userId}</span>
        </div>

        <div className="stub">
          <h2>{failure.title}</h2>
          <div style={{ fontSize: 13, marginTop: 6, color: "var(--fg-muted)" }}>{failure.text}</div>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 12.5, marginTop: 6, color: "var(--fg-faint)" }}>{userId}</div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 16 }}>
            {failure.retry && (
              <button className="btn primary" onClick={refetch}>
                <Icon name="refresh" size={14} /> Try again
              </button>
            )}
            <button className="btn" onClick={goBack}>
              <Icon name="arrowRight" size={14} style={{ transform: "rotate(180deg)" }} /> {isAdminPage ? "Go back" : "Back to users"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    user,
    intents, intentsTotal, intentsTotalPages,
    threats, threatsTotal, threatsTotalPages,
    agents, agentsTotal, agentsTotalPages,
  } = result;

  const displayName = user.displayName || user.userName || user.userID?.slice(0, 8) || "?";
  // Revocation state comes from `status`, not the older `isActive`. Only /user-info returns it,
  // and only admins can change it.
  const hasStatus = !isAdminPage && user.status !== undefined;
  const revoked = hasStatus && !user.status;
  const canChangeStatus = hasStatus && !!me?.is_admin;
  const currentPageFor = (t: Tab) =>
    t === "intents" ? intentsPage
    : t === "threats" ? threatsPage
    : t === "credentials" ? credentialsPage
    : agentsPage;
  const setPageFor = (t: Tab, p: number) => {
    if (t === "intents") setIntentsPage(p);
    else if (t === "threats") setThreatsPage(p);
    else if (t === "credentials") setCredentialsPage(p);
    else setAgentsPage(p);
  };
  const totalPagesFor = (t: Tab) =>
    t === "intents" ? intentsTotalPages
    : t === "threats" ? threatsTotalPages
    : t === "credentials" ? creds.data.totalPages
    : agentsTotalPages;
  const totalCountFor = (t: Tab) =>
    t === "intents" ? intentsTotal
    : t === "threats" ? threatsTotal
    : t === "credentials" ? creds.data.total
    : agentsTotal;

  const intentCols: DataTableColumn<Intent>[] = [
    {
      key: "id",
      label: "Intent",
      render: (r) => (
        <IntentIdChip id={r.id} style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--fg)" }} />
      ),
    },
    {
      key: "initiator",
      label: "Initiator",
      render: (r) => <span style={{ fontSize: 13, color: "var(--fg)", fontWeight: 600 }}>{resolve(r.initiator.id, r.initiator.name).name}</span>,
    },
    {
      key: "interactions",
      label: "Interactions",
      render: (r) => <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{r.interactionsCount}</span>,
    },
    {
      key: "tools",
      label: "Apps",
      align: "right",
      render: (r) => <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{r.toolsInteracted}</span>,
    },
    {
      key: "threats",
      label: "Incidents",
      align: "right",
      render: (r) => <ThreatPill threat={r.threats > 0} />,
    },
    {
      key: "started",
      label: "Time",
      align: "right",
      render: (r) => (
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5, color: "var(--fg-muted)" }}>
          {timeAgo(r.started)}
        </span>
      ),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      width: 60,
      render: (r) => (
        <div className="row-actions">
          <button className="btn-mini" onClick={(e) => { e.stopPropagation(); navigate(`/intents/${r.id}`); }}>
            View
          </button>
        </div>
      ),
    },
  ];

  const agentCols: DataTableColumn<DeployedAgent>[] = [
    {
      key: "name",
      label: "Agent",
      render: (r) => <span style={{ fontSize: 13, fontWeight: 600, color: "var(--fg)" }}>{r.name}</span>,
    },
    {
      key: "interactions",
      label: "Interactions",
      align: "right",
      render: (r) => <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{r.interactions.toLocaleString()}</span>,
    },
    {
      key: "threats",
      label: "Incidents",
      align: "right",
      render: (r) => <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{r.threats.toLocaleString()}</span>,
    },
    {
      key: "created",
      label: "Created",
      align: "right",
      render: (r) => <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5, color: "var(--fg-muted)" }}>{timeAgo(r.created)}</span>,
    },
    {
      key: "actions",
      label: "",
      align: "right",
      width: 60,
      render: (r) => (
        <div className="row-actions">
          <button className="btn-mini" onClick={(e) => { e.stopPropagation(); navigate(`/agents/${encodeURIComponent(r.id)}`); }}>
            View
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="page">
      {/* Breadcrumb */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14, fontSize: 13 }}>
        <button className="btn ghost" style={{ padding: "4px 8px", fontSize: 12.5 }} onClick={goBack}>
          <Icon name="arrowRight" size={12} style={{ transform: "rotate(180deg)" }} /> {backLabel}
        </button>
        <span style={{ color: "var(--fg-faint)" }}>/</span>
        <span style={{ color: "var(--fg)", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600 }}>{user.userName}</span>
      </div>

      {/* Hero card */}
      <div className="card" style={{ padding: "24px 28px", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 20 }}>
          {/* Avatar */}
          <div style={{ width: 64, height: 64, borderRadius: 14, background: "linear-gradient(135deg, rgba(37,99,235,0.18), rgba(14,165,233,0.05))", display: "grid", placeItems: "center", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22, color: "var(--accent)", border: "1px solid var(--line-strong)", flexShrink: 0 }}>
            {initials(displayName)}
          </div>

          {/* Info */}
          <div style={{ flex: 1, position: "relative" }}>
            {/* Last active badge */}
            {user.lastActiveMinsAgo > 0 && (
              <div style={{ position: "absolute", top: 0, right: 0, display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--fg)", fontFamily: "var(--font-mono)" }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--safe)", display: "inline-block", flexShrink: 0 }} />
                active · {timeAgo(user.lastActiveMinsAgo)}
              </div>
            )}

            {/* Name + chips */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--fg)" }}>
                {displayName}
              </h1>
              {hasStatus && !user.userID ? (
                // No DID yet: /user-info reports status false, but the user isn't revoked, just not set up.
                <span className="chip warn" title="This user has no DID yet, so they have no activity">
                  <span className="dot-status warn" />
                  no DID yet
                </span>
              ) : hasStatus ? (
                <span
                  className={`chip ${revoked ? "threat" : "safe"}`}
                  // The backend also reports false when it can't reach the admin server.
                  title={revoked ? "Revoked, or the admin server couldn't be reached to check" : "Active (whitelisted)"}
                >
                  <span className={`dot-status ${revoked ? "threat" : "safe"}`} />
                  {revoked ? "revoked" : "active"}
                </span>
              ) : (
                <span className={`chip ${user.isActive ? "safe" : "warn"}`}>
                  <span className={`dot-status ${user.isActive ? "safe" : "warn"}`} />
                  {user.isActive ? "active" : "suspended"}
                </span>
              )}
              <span className="chip info" style={{ fontSize: 10.5, padding: "2px 7px" }}>{kind}</span>
            </div>

            {/* Every DID the user holds: the primary shows, the rest open from the arrow. */}
            {user.dids.length > 0 ? (
              <UserDids dids={user.dids} primary={user.userID || user.dids[user.dids.length - 1]} />
            ) : (
              <div style={{ fontSize: 12.5, color: "var(--fg-muted)", marginBottom: 14 }}>No DID yet, so nothing to show below.</div>
            )}

            {/* Info grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
              <InfoStat label="Email" value={user.email || user.userName} />
              <InfoStat label="Joined" value={timeAgo(user.createdMinsAgo)} />
              <InfoStat label="Agents Deployed" value={user.totalAgentsDeployed} mono />
            </div>
          </div>

          {/* Revoke / whitelist the user (admins only; never on an admin's page) */}
          {canChangeStatus && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button className={revoked ? "btn safe" : "btn danger"} onClick={() => setRevokeOpen(true)}>
              <Icon name="shield" size={14} />
              {revoked ? "Whitelist user" : "Revoke user"}
            </button>
          </div>}
        </div>
      </div>

      {/* Metric tiles */}
      <div className="metrics">
        <MetricTile label="Interactions" value={user.totalInteractions.toLocaleString()} icon="activity" sparkColor="#0EA5E9" spark={[]} />
        <MetricTile label="Incidents" value={user.totalThreats} icon="shield" sparkColor="#DC2626" spark={[]} />
        <MetricTile label="Intents" value={user.totalIntents.toLocaleString()} icon="intents" sparkColor="#0A2240" spark={[]} />
        <MetricTile label="Agents Deployed" value={user.totalAgentsDeployed} icon="box" sparkColor="#2563EB" spark={[]} />
      </div>

      {/* Tabbed table */}
      <div className="card">
        <div style={{ display: "flex", alignItems: "center", borderBottom: "1px solid var(--line)" }}>
          {/* marginBottom: -1 collapses .tabs own border into the wrapper border */}
          <div style={{ flex: 1, marginBottom: -1 }}>
            <Tabs
              active={tab}
              onChange={(k) => setTab(k as Tab)}
              tabs={[
                { key: "intents", label: "Intents", count: intentsTotal },
                { key: "threats", label: "Incidents", count: threatsTotal },
                { key: "agents", label: "Agents Deployed", count: agentsTotal },
                { key: "credentials", label: "Credentials", count: creds.data.total },
                ...(!isAdminPage ? [{ key: "applications", label: "Applications", count: result.applicationsInteracted.length }] : []),
              ]}
            />
          </div>
          {tab !== "applications" && <div style={{ paddingRight: 16, flexShrink: 0 }}>
            <Pagination
              page={currentPageFor(tab)}
              totalPages={totalPagesFor(tab)}
              total={totalCountFor(tab)}
              pageSize={10}
              inline
              onChange={(p) => setPageFor(tab, p)}
            />
          </div>}
        </div>

        {tab === "intents" && (
          <DataTable
            rows={intents}
            columns={intentCols}
            onRowClick={(r) => navigate(`/intents/${r.id}`)}
            emptyText="No intents yet."
          />
        )}

        {tab === "threats" && (
          <LedgerTable
            rows={threats}
            emptyText="No incidents detected."
            onView={(r) => openDrawer("interaction", r)}
          />
        )}

        {tab === "credentials" && (
          <PresentedCredentialsTable rows={creds.data.items} loading={creds.loading} error={creds.error} hideRequests />
        )}

        {tab === "applications" && (
          <UserApplicationsTable applications={result.applicationsInteracted} />
        )}

        {tab === "agents" && (
          <DataTable
            rows={agents}
            columns={agentCols}
            onRowClick={(r) => navigate(`/agents/${encodeURIComponent(r.id)}`)}
            emptyText="No agents deployed yet."
          />
        )}
      </div>

      {canChangeStatus && (
        <RevokeUserModal
          open={revokeOpen}
          userEmail={user.email || user.userName}
          userName={displayName}
          mode={revoked ? "whitelist" : "revoke"}
          onClose={() => setRevokeOpen(false)}
          onSuccess={() => {
            setRevokeOpen(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}

/**
 * The user's DIDs under their name. The primary is always shown; when they hold more, a down
 * arrow opens the rest below it. Each DID has its own copy button.
 */
function UserDids({ dids, primary }: { dids: string[]; primary: string }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const others = dids.filter((d) => d && d !== primary);

  const copy = async (did: string) => {
    try {
      await navigator.clipboard.writeText(did);
      setCopied(did);
      window.setTimeout(() => setCopied((c) => (c === did ? null : c)), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const row = (did: string) => (
    <>
      <span className="did-v">{did}</span>
      <button
        type="button"
        className={`did-copy ${copied === did ? "done" : ""}`}
        onClick={() => copy(did)}
        title={copied === did ? "Copied" : "Copy DID"}
        aria-label={copied === did ? "Copied" : "Copy DID"}
      >
        <Icon name={copied === did ? "check" : "copy"} size={13} />
      </button>
    </>
  );

  return (
    <div className="user-dids">
      <div className="user-dids-head">
        {row(primary)}
        {others.length > 0 && (
          <button
            type="button"
            className="user-dids-toggle"
            aria-expanded={expanded}
            aria-controls="user-dids-rest"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? "Hide other DIDs" : "Show all DIDs"}
          >
            {expanded ? "Hide" : `+${others.length} more`}
            <Icon name="chevronDown" size={13} />
          </button>
        )}
      </div>
      {expanded && others.length > 0 && (
        <ul id="user-dids-rest" className="user-dids-rest">
          {others.map((did) => <li key={did}>{row(did)}</li>)}
        </ul>
      )}
    </div>
  );
}
