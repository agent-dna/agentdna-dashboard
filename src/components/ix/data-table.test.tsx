import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { type Column, DataTable } from "./data-table";

type Agent = { name: string; team: string };

const agents: Agent[] = [
  { name: "Build", team: "Platform" },
  { name: "Data", team: "Analytics" },
  { name: "Mail", team: "Platform" },
];

const onPause = vi.fn();

const columns: Column<Agent>[] = [
  { id: "name", header: "Agent", width: "1fr", cell: (agent) => agent.name },
  {
    id: "actions",
    header: "Actions",
    width: "80px",
    cell: () => (
      <button type="button" onClick={onPause}>
        Pause
      </button>
    ),
  },
];

const shared = {
  label: "Agents",
  columns,
  getRowKey: (agent: Agent) => agent.name,
  minWidth: 480,
};

describe("DataTable", () => {
  it("opens rows by click and keyboard, but not from a control inside the row", async () => {
    const onRowOpen = vi.fn();
    render(<DataTable {...shared} groups={[{ rows: agents }]} onRowOpen={onRowOpen} />);

    await userEvent.click(screen.getByText("Build"));
    expect(onRowOpen).toHaveBeenLastCalledWith(agents[0]);

    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onRowOpen).toHaveBeenLastCalledWith(agents[1]);
    expect(onRowOpen).toHaveBeenCalledTimes(2);

    const [pause] = screen.getAllByRole("button", { name: "Pause" });
    await userEvent.click(pause!);
    await userEvent.keyboard("{Enter}");
    expect(onPause).toHaveBeenCalledTimes(2);
    expect(onRowOpen).toHaveBeenCalledTimes(2);
  });

  it("moves between rows across groups", async () => {
    const onRowOpen = vi.fn();
    const groups = [
      { label: "Platform", rows: [agents[0]!] },
      { label: "Analytics", rows: [agents[1]!] },
    ];
    render(<DataTable {...shared} groups={groups} onRowOpen={onRowOpen} />);

    await userEvent.click(screen.getByText("Build"));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onRowOpen).toHaveBeenLastCalledWith(agents[1]);
  });

  it("only offers sorting where a handler is given", async () => {
    const onSort = vi.fn();
    const sortable: Column<Agent>[] = [
      { ...columns[0]!, sort: { direction: "down", onSort } },
      { id: "team", header: "Team", width: "1fr", cell: (agent) => agent.team, sort: {} },
    ];
    render(<DataTable {...shared} columns={sortable} groups={[{ rows: agents }]} />);

    expect(screen.getByRole("columnheader", { name: "Agent" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await userEvent.click(screen.getByRole("button", { name: "Agent" }));
    expect(onSort).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Team" })).toBeDisabled();
  });

  it("moves columns with Alt and the arrow keys, but not past the ends or pinned ones", async () => {
    const onColumnReorder = vi.fn();
    const movable: Column<Agent>[] = [
      columns[0]!,
      { id: "team", header: "Team", width: "1fr", cell: (agent) => agent.team },
      { ...columns[1]!, pinned: true },
    ];
    render(
      <DataTable
        {...shared}
        columns={movable}
        groups={[{ rows: agents }]}
        onColumnReorder={onColumnReorder}
      />,
    );

    screen.getByRole("columnheader", { name: /^Team column/ }).focus();
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}{ArrowLeft}");
    expect(onColumnReorder).not.toHaveBeenCalled();

    await userEvent.keyboard("{Alt>}{ArrowLeft}{/Alt}");
    expect(onColumnReorder).toHaveBeenCalledExactlyOnceWith(["team", "name"]);
    expect(screen.getByRole("columnheader", { name: "Actions" })).not.toHaveAttribute("tabindex");
  });
});
