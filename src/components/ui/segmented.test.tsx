import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Segmented } from "./segmented";

const ranges = [
  { value: "24h", label: "24h" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
] as const;

describe("Segmented", () => {
  it("renders a labelled .seg group with the current option pressed", () => {
    render(<Segmented label="Date range" options={ranges} value="7d" onChange={() => {}} />);
    const group = screen.getByRole("group", { name: "Date range" });
    expect(group).toHaveAttribute("class", "seg");
    expect(screen.getByRole("button", { name: "24h" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "7d" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "30d" })).toHaveAttribute("aria-pressed", "false");
  });

  it("calls onChange with the clicked option", async () => {
    const onChange = vi.fn();
    render(<Segmented label="Date range" options={ranges} value="24h" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "30d" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("30d");
  });

  it("works from the keyboard", async () => {
    const onChange = vi.fn();
    render(<Segmented label="Date range" options={ranges} value="24h" onChange={onChange} />);
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledExactlyOnceWith("7d");
  });

  it("presses nothing when the value is null, and renders extra buttons and the small size", () => {
    render(
      <Segmented label="Date range" options={ranges} value={null} onChange={() => {}} size="sm">
        <button type="button" aria-pressed="true">
          Custom
        </button>
      </Segmented>,
    );
    expect(screen.getByRole("group")).toHaveAttribute("class", "seg sm");
    for (const { label } of ranges) {
      expect(screen.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "false");
    }
    expect(screen.getByRole("button", { name: "Custom" })).toHaveAttribute("aria-pressed", "true");
  });
});
