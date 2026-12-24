import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";

import { DataGrid, type DataGridProps } from "./data-grid";

type Agent = { id: string; name: string; team: string; incidents: number };
const agents: Agent[] = Array.from({ length: 12 }, (_, i) => ({
  id: `a${i}`,
  name: `Agent ${String.fromCharCode(65 + i)}`,
  team: i % 4 === 0 ? "Finance" : "Support",
  incidents: i,
}));

function setup(change: Partial<DataGridProps<Agent>> = {}) {
  const onRowOpen = vi.fn();
  render(
    <OverlayProvider>
      <DataGrid
        storageKey={`test.${Math.random()}`}
        noun={["agent", "agents"]}
        title="All agents"
        rows={agents}
        getRowId={(a) => a.id}
        searchText={(a) => a.name}
        searchLabel="Search agents"
        columns={[
          { id: "name", header: "Agent", width: "200px", locked: true, cell: (a) => a.name },
          { id: "team", header: "Team", width: "100px", cell: (a) => a.team },
          {
            id: "incidents",
            header: "Incidents",
            width: "100px",
            sort: "incidents",
            cell: (a) => a.incidents,
          },
        ]}
        props={{
          team: {
            type: "select",
            label: "Team",
            icon: "team",
            get: (a) => [a.team],
            options: [
              ["Finance", "Finance"],
              ["Support", "Support"],
            ],
          },
        }}
        sorts={{
          incidents: {
            label: "Incidents",
            icon: "hash",
            directions: ["Most first", "Fewest first"],
            key: (a) => -a.incidents,
            descending: true,
          },
        }}
        defaultSort={{ key: "incidents", direction: 1 }}
        groups={{ team: { label: "Team", of: (a) => ({ rank: a.team, label: a.team }) } }}
        onRowOpen={onRowOpen}
        pageSize={10}
        {...change}
      />
    </OverlayProvider>,
  );
  return { user: userEvent.setup(), onRowOpen };
}

const rowNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent);

describe("DataGrid", () => {
  beforeEach(() => localStorage.clear());

  it("shows the first page in the default order, then more", async () => {
    const { user } = setup();
    expect(rowNames()).toHaveLength(10);
    expect(rowNames()[0]).toBe("Agent L");
    await user.click(screen.getByRole("button", { name: "Show 2 more" }));
    expect(rowNames()).toHaveLength(12);
  });

  it("flips the sort when its header is clicked", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Incidents" }));
    expect(rowNames()[0]).toBe("Agent A");
    expect(screen.getByText("Fewest first")).toBeInTheDocument();
  });

  it("searches, and clears from the empty state", async () => {
    const { user } = setup();
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("No agents match")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(rowNames()).toHaveLength(10);
  });

  it("filters from the menu and resets", async () => {
    const { user } = setup();
    await user.click(screen.getAllByRole("button", { name: "Filter" })[0]!);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Team" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Finance/ }));
    expect(rowNames()).toEqual(["Agent I", "Agent E", "Agent A"]);
    expect(screen.getByText("3 of 12")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(rowNames()).toHaveLength(10);
  });

  it("starts with the filters it is given", () => {
    setup({ initialFilters: { team: ["Finance"] } });
    expect(rowNames()).toHaveLength(3);
  });

  it("groups rows, with the rest of a long group behind a button", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /Group by/ }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Team" }));
    expect(rowNames()).toHaveLength(3 + 5);
    await user.click(screen.getByRole("button", { name: /Show 4 more/ }));
    expect(rowNames()).toHaveLength(12);
    await user.click(screen.getByRole("button", { name: "Close all" }));
    expect(screen.queryAllByRole("cell")).toHaveLength(0);
  });

  it("hides a column from Edit view", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Edit view" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Team" }));
    expect(screen.queryByRole("columnheader", { name: /Team/ })).not.toBeInTheDocument();
  });

  it("moves with J and opens with Enter", async () => {
    const { user, onRowOpen } = setup();
    await user.keyboard("jj{Enter}");
    expect(onRowOpen).toHaveBeenCalledWith(expect.objectContaining({ name: "Agent K" }));
  });
});
