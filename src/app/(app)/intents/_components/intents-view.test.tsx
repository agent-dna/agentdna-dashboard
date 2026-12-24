import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import type { Intent } from "@/lib/api/intents";

import { IntentsView } from "./intents-view";
import { defaultView, setTableView } from "./use-table-view";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const loadIntents = vi.hoisted(() => vi.fn());
vi.mock("../actions", () => ({ loadIntents }));

const intent = (intentID: string): Intent => ({
  intentID,
  titleFull: `Prompt ${intentID}`,
  status: "completed",
  threatCount: 0,
  threatDetected: false,
  warnings: [],
  apps: [{ did: "slack", name: "Slack" }],
  agentsCount: 1,
  interactionsCount: 4,
  initiatorDID: "sam",
  initiatorName: "Sam",
  startedAt: "2026-12-01T05:59:00Z",
  lastInteractionAt: "2026-12-01T06:00:00Z",
});
const list = {
  counts: { all: 3, threats: 0, safe: 3 },
  intentsList: [intent("a"), intent("b")],
  page: 1,
  pageSize: 2,
  total: 3,
};

beforeEach(() => {
  push.mockClear();
  setTableView(defaultView);
  render(
    <OverlayProvider>
      <IntentsView list={list} filter="all" loadedAt={Date.parse("2026-12-01T07:00:00Z")} />
    </OverlayProvider>,
  );
});

describe("IntentsView", () => {
  it("opens an intent by click, link and keyboard", async () => {
    await userEvent.click(screen.getByText("Prompt b"));
    expect(push).toHaveBeenLastCalledWith("/intents/b");
    expect(screen.getAllByRole("link", { name: "Open intent" })[0]).toHaveAttribute(
      "href",
      "/intents/a",
    );
    await userEvent.click(document.body);
    await userEvent.keyboard("jjk{Enter}");
    expect(push).toHaveBeenLastCalledWith("/intents/a");
  });

  it("cycles the layouts with V, and rows still open in Classic", async () => {
    await userEvent.keyboard("vv");
    expect(screen.getByText("Layout: Classic")).toBeInTheDocument();
    expect(screen.getAllByText("No code · successful")).toHaveLength(2);
    await userEvent.keyboard("j{Enter}");
    expect(push).toHaveBeenLastCalledWith("/intents/a");
    await userEvent.keyboard("v");
    expect(screen.getByRole("columnheader", { name: /Apps/ })).toBeInTheDocument();
    expect(screen.queryByText("No code · successful")).toBeNull();
  });

  it("adds the next page from the API", async () => {
    loadIntents.mockResolvedValueOnce({
      ok: true,
      data: { ...list, page: 2, intentsList: [intent("c")] },
    });
    await userEvent.click(screen.getByRole("button", { name: "Show 1 more" }));
    expect(loadIntents).toHaveBeenCalledWith({ page: 2, filter: "all" });
    expect(await screen.findByText("Prompt c")).toBeInTheDocument();
    expect(screen.getByText("Showing 3 of 3")).toBeInTheDocument();
  });
});
