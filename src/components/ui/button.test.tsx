import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button, IconButton } from "./button";

describe("Button", () => {
  it("renders a plain .btn with type=button", () => {
    render(<Button>Export</Button>);
    const button = screen.getByRole("button", { name: "Export" });
    expect(button).toHaveAttribute("class", "btn");
    expect(button).toHaveAttribute("type", "button");
  });

  it.each(["primary", "danger", "destructive", "ghost", "dark"] as const)(
    "adds the %s variant class",
    (variant) => {
      render(<Button variant={variant}>Go</Button>);
      expect(screen.getByRole("button")).toHaveAttribute("class", `btn ${variant}`);
    },
  );

  it("adds on and sm", () => {
    render(
      <Button variant="ghost" on size="sm">
        Go
      </Button>,
    );
    expect(screen.getByRole("button")).toHaveAttribute("class", "btn ghost on sm");
  });

  it("puts icons before and after the label", () => {
    render(
      <Button icon="pause" iconEnd="ext">
        Pause agent
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Pause agent" });
    const icons = button.querySelectorAll("svg.i");
    expect(icons).toHaveLength(2);
    expect(button.firstChild).toBe(icons[0]);
    expect(button.lastChild).toBe(icons[1]);
  });

  it("calls onClick, but not when disabled", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();

    rerender(
      <Button onClick={onClick} disabled>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("IconButton", () => {
  it("is a .btn.icon named by its label", () => {
    render(<IconButton icon="x" label="Close" variant="ghost" />);
    const button = screen.getByRole("button", { name: "Close" });
    expect(button).toHaveAttribute("class", "btn ghost icon");
    expect(button.querySelector("svg.i")).not.toBeNull();
  });
});
