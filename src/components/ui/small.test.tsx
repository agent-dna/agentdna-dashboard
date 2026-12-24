import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Avatar } from "./avatar";
import { EntityChip } from "./entity-chip";
import { Pill } from "./pill";

describe("Pill", () => {
  it("renders a coloured dot before its text", () => {
    const { container } = render(<Pill dot="#1F9D55">Resolved</Pill>);
    const pill = container.firstElementChild;
    expect(pill).toHaveAttribute("class", "pill");
    expect(pill).toHaveTextContent("Resolved");
    expect(pill?.querySelector(".d")).toHaveStyle({ background: "#1F9D55" });
  });
});

describe("Avatar", () => {
  it("renders initials", () => {
    const { container } = render(<Avatar initials="HK" />);
    expect(container.firstElementChild).toHaveAttribute("class", "avatar");
    expect(container.firstElementChild).toHaveTextContent("HK");
  });

  it("renders a clock for a scheduled job", () => {
    const { container } = render(<Avatar job />);
    expect(container.firstElementChild).toHaveAttribute("class", "avatar job");
    expect(container.querySelector("svg.i")).not.toBeNull();
  });
});

describe("EntityChip", () => {
  it("is a .chip button with the kind's icon that reports clicks", async () => {
    const onClick = vi.fn();
    render(<EntityChip kind="apps" name="Stripe" onClick={onClick} />);
    const chip = screen.getByRole("button", { name: "Stripe" });
    expect(chip).toHaveAttribute("class", "chip");
    expect(chip).toHaveAttribute("type", "button");
    expect(chip.querySelector("svg.i")).not.toBeNull();
    await userEvent.click(chip);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
