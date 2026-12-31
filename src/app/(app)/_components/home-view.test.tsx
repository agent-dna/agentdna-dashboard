import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { WorkspaceProviders } from "@/components/workspace/workspace-providers";
import type { HomeIncident, HomeReport } from "@/lib/api/home";

import { HomeView } from "./home-view";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/workspace/actions", () => ({ searchWorkspace: vi.fn() }));

const incident = (id: string, change: Partial<HomeIncident>): HomeIncident => ({
  id,
  intentId: `intent-${id}`,
  error: "Task Misaligned",
  category: "3205",
  severity: "H",
  prompt: "Pay the invoice",
  minutesAgo: 10,
  agents: ["Mail Agent"],
  apps: ["Gmail"],
  ...change,
});
const report: HomeReport = {
  intents: { successful: 9, withIncident: 1 },
  incidents: 3,
  incidentCategories: [
    { key: "3205", label: "Task Misaligned", count: 2 },
    { key: "1001", label: "Whitelist Error", count: 1 },
  ],
  latestIncidents: [
    incident("a", { minutesAgo: 5 }),
    incident("b", {
      minutesAgo: 90,
      severity: "C",
      category: "1001",
      error: "Whitelist Error",
    }),
    incident("c", { minutesAgo: 4000, severity: "M" }),
  ],
  critical: null,
  agents: { active: 4, total: 12, withIncident: 2 },
  apps: { active: null, total: 8, withIncident: null },
  signals: [{ check: "cbac", value: 2, previous: 0, points: [0, 2] }],
  axis: ["09:00", "10:00"],
  pointLabels: ["09:00", "10:00"],
};

beforeEach(() => {
  push.mockClear();
  render(
    <WorkspaceProviders>
      <HomeView report={report} period={{ range: "24h" }} />
    </WorkspaceProviders>,
  );
});

const incidentRows = () =>
  within(screen.getByRole("table", { name: "Latest incidents" }))
    .getAllByRole("row")
    .slice(1);

it("filters the incidents by error and sorts them by severity", async () => {
  await userEvent.click(screen.getByRole("button", { name: /^Whitelist Error/ }));
  expect(incidentRows()).toHaveLength(1);
  expect(screen.getByText("1 of 1 incident")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: /^All/ }));
  await userEvent.click(screen.getByRole("button", { name: "Newest" }));
  await userEvent.click(screen.getByRole("button", { name: "Severity" }));
  expect(incidentRows().map((row) => row.textContent.charAt(0))).toEqual(["C", "H", "M"]);
});

it("opens the intent of an incident", async () => {
  await userEvent.click(incidentRows()[0]!);
  expect(push).toHaveBeenCalledExactlyOnceWith("/intents/intent-a");
});

it("shows the total when it isn't known how many were active", () => {
  const apps = screen.getByRole("region", { name: "Apps" });
  expect(apps).toHaveTextContent("8appsin total");
  expect(apps).not.toHaveTextContent("With incidents");
});
