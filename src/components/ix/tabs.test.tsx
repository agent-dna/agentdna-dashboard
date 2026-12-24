import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it } from "vitest";

import { Tabs } from "./tabs";

const tabs = [
  { value: "all", label: "All", count: 1200 },
  { value: "blocked", label: "Blocked" },
  { value: "warning", label: "Warning", disabled: true },
] as const;

function Example() {
  const [value, setValue] = useState<"all" | "blocked" | "warning">("all");
  return <Tabs label="Result" tabs={tabs} value={value} onValueChange={setValue} panelId="panel" />;
}

it("selects by click and wraps around with the arrow keys, skipping disabled tabs", async () => {
  render(<Example />);
  const all = screen.getByRole("tab", { name: /All/ });
  const blocked = screen.getByRole("tab", { name: "Blocked" });
  expect(all).toHaveTextContent("1,200");

  await userEvent.click(blocked);
  expect(blocked).toHaveAttribute("aria-selected", "true");

  await userEvent.keyboard("{ArrowRight}");
  expect(all).toHaveAttribute("aria-selected", "true");
  expect(all).toHaveFocus();
});
