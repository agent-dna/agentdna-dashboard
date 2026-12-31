import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import type { ToolDetail, ToolIntent } from "@/lib/api/tools";

import { ToolView } from "./tool-view";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const passed: ToolIntent = {
  id: "int_ok",
  prompt: "Find invoice 12",
  startedBy: "Dana Kim",
  interactions: 2,
  minutesAgo: 3,
  incidents: [],
};
const broken: ToolIntent = {
  ...passed,
  id: "int_bad",
  prompt: "Pay the supplier",
  incidents: [
    {
      check: "grade",
      severity: "C",
      error: { code: 2003, name: "Chain check failed", level: "c" },
    },
  ],
};
const points = [1, 0].map((value, i) => ({ value, label: `Day ${i}`, axis: `D${i}` }));
const counts = { grade: 1, cbac: 0, safe: 0, other: 0 };
const detail: ToolDetail = {
  tool: {
    id: "did:mail",
    name: "Mail MCP",
    agents: [{ id: "did:bot", name: "Invoice Reader", calls: 4 }],
    calls: 4,
    intents: 2,
    incidentRate: 50,
    incidents: 1,
    byCheck: counts,
    previousByCheck: counts,
    topError: null,
  },
  trends: { grade: points, cbac: points },
  position: { index: 0, total: 1, previous: null, next: null },
  lastUsedMinutesAgo: 3,
  intents: [passed, broken],
  scores: new Promise(() => {}),
  isWholeOrganization: true,
};

it("filters by tab and opens the intent", async () => {
  const user = userEvent.setup();
  render(
    <OverlayProvider>
      <ToolView detail={detail} range={{ range: "30d" }} />
    </OverlayProvider>,
  );
  expect(screen.getByText("Find invoice 12")).toBeInTheDocument();
  expect(screen.queryByRole("tab", { name: /Other incidents/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole("tab", { name: /GRADE incidents/ }));
  expect(screen.queryByText("Find invoice 12")).not.toBeInTheDocument();
  await user.click(screen.getByText("Pay the supplier"));
  expect(push).toHaveBeenCalledWith(expect.stringContaining("int_bad"));
});

it("shows the agents before their scores are there", async () => {
  const user = userEvent.setup();
  const { promise: scores, resolve } = Promise.withResolvers<Awaited<ToolDetail["scores"]>>();
  render(
    <OverlayProvider>
      <ToolView detail={{ ...detail, scores }} range={{ range: "30d" }} />
    </OverlayProvider>,
  );
  await user.click(screen.getByRole("tab", { name: /Agents/ }));
  expect(screen.getByText("Invoice Reader")).toBeInTheDocument();
  expect(screen.queryByText("0.83")).not.toBeInTheDocument();
  resolve([
    {
      agentDID: "did:bot",
      agentName: "Invoice Reader",
      trust: 0.83,
      intentScore: 0.9,
      policyScore: 0.8,
      hallucinationScore: 0.1,
    },
  ]);
  expect(await screen.findByText("0.83")).toBeInTheDocument();
});
