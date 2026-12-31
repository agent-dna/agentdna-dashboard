import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import { setAgentRevoked, setCredentialStatus } from "@/lib/api/actions";
import type { AgentDetail } from "@/lib/api/agents";
import type { Period } from "@/lib/routes";

import { AgentView } from "./agent-view";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/actions", () => ({
  setAgentRevoked: vi.fn(),
  setCredentialStatus: vi.fn(),
  uploadAgentPolicy: vi.fn(),
}));
vi.mock("@/components/agents/policy-actions", () => ({
  loadPolicyHistory: vi.fn(async () => []),
  loadPolicyVersion: vi.fn(),
}));

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  push.mockReset();
  vi.mocked(setAgentRevoked).mockReset().mockResolvedValue(null);
  vi.mocked(setCredentialStatus).mockReset().mockResolvedValue(null);
});

const bySeverity = { C: 0, H: 1, M: 0, L: 1 };
const incident = { intentId: "i1", startedBy: "Ana", minutesAgo: 5 };
const detail: AgentDetail = {
  agent: {
    id: "did-finance",
    name: "Finance",
    owner: "Ana",
    createdAt: "2026-01-01T00:00:00Z",
    isRevoked: false,
    policy: "- No payouts",
    score: 96,
    totalInteractions: 100,
    totalIncidents: 4,
    ran: true,
    apps: [{ id: "did-stripe", name: "Stripe", calls: 12 }],
    calls: 12,
    incidents: 2,
    bySeverity,
  },
  canManage: true,
  place: { position: 1, total: 1, previous: null, next: null },
  intentCounts: { all: 1, withIncident: 1 },
  previousIntentCounts: { all: 0, withIncident: 0 },
  intents: [
    { id: "i1", prompt: "Pay it", apps: ["Stripe"], startedBy: "Ana", minutesAgo: 6, incidents: 2 },
  ],
  incidents: [
    { ...incident, id: "t1", title: "Policy violation", severity: "H", target: "Stripe" },
    { ...incident, id: "t2", title: "Bad signature", severity: "L", target: "HR" },
  ],
  trend: [
    { axis: "Mon", label: "Mon", intents: 0, incidents: 0 },
    { axis: "Tue", label: "Tue", intents: 1, incidents: 2 },
  ],
  errors: [{ name: "Policy violation", count: 1 }],
  incidentsByTarget: [
    { target: "Stripe", bySeverity: { C: 0, H: 1, M: 0, L: 0 } },
    { target: "HR", bySeverity: { C: 0, H: 0, M: 0, L: 1 } },
  ],
  credentials: [
    {
      id: "cred-1",
      method: "OAuth",
      status: "active",
      apps: ["Stripe"],
      intents: 3,
      lastUsedMinutesAgo: 5,
    },
  ],
  trust: new Promise(() => {}),
};

function setup(changes: Partial<AgentDetail> = {}, range: Period = { range: "30d" }) {
  render(
    <OverlayProvider>
      <AgentView detail={{ ...detail, ...changes }} range={range} now={Date.now()} />
    </OverlayProvider>,
  );
  return userEvent.setup();
}

it("shows the incidents of what it called in the table, and opens their intent", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: /^Stripe: / }));
  expect(screen.getByRole("tab", { name: /Incidents/ })).toHaveAttribute("aria-selected", "true");
  const panel = within(screen.getByRole("tabpanel", { name: "Incidents" }));
  expect(panel.getByText("Policy violation")).toBeInTheDocument();
  expect(panel.queryByText("Bad signature")).not.toBeInTheDocument();
  await user.click(panel.getByText("Policy violation"));
  expect(push).toHaveBeenCalledWith(expect.stringContaining("i1"));
});

it("compares nothing for all time", () => {
  setup({ previousIntentCounts: null }, { range: "all" });
  expect(screen.getByText("Activity per week")).toBeInTheDocument();
  expect(screen.getByText("intents all time")).toBeInTheDocument();
  expect(screen.queryByText(/previous/)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Stripe" })).toHaveAttribute("href", "/tools/did-stripe");
});

it("asks before it revokes the agent", async () => {
  const user = setup();
  await user.click(screen.getByRole("button", { name: "Revoke agent" }));
  const dialog = within(screen.getByRole("alertdialog"));
  expect(setAgentRevoked).not.toHaveBeenCalled();
  await user.click(dialog.getByRole("button", { name: "Revoke agent" }));
  expect(setAgentRevoked).toHaveBeenCalledWith("did-finance", true);
});

it("marks a credential as compromised, with a way back", async () => {
  const user = setup();
  await user.click(screen.getByRole("tab", { name: /Credentials/ }));
  await user.click(screen.getByRole("button", { name: /^Mark credential/ }));
  await user.click(screen.getByRole("button", { name: "Mark as compromised" }));
  expect(setCredentialStatus).toHaveBeenCalledWith("cred-1", "compromised");
  await user.click(await screen.findByRole("button", { name: "Undo" }));
  expect(setCredentialStatus).toHaveBeenLastCalledWith("cred-1", "active");
});

it("has no changes for people who aren't admins", async () => {
  const user = setup({ canManage: false });
  expect(screen.queryByRole("button", { name: "Revoke agent" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("tab", { name: /Credentials/ }));
  expect(screen.queryByRole("button", { name: /^Mark credential/ })).not.toBeInTheDocument();
});

it("adds the trust scores when they arrive", async () => {
  const score = {
    id: "0",
    target: "Stripe",
    trust: 0.8,
    intent: 0.9,
    policy: 0.7,
    hallucination: 0,
  };
  setup({ trust: Promise.resolve([score]) });
  expect(await screen.findByRole("tab", { name: /Trust scores/ })).toBeInTheDocument();
});
