import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { Sidebar } from "./sidebar";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

it("marks the current page, and shows counts and custom items", () => {
  render(
    <Sidebar
      workspace="AgentDNA"
      sections={[
        { items: [{ label: "Search", render: <button>Search</button> }] },
        {
          label: "Workspace",
          items: [
            { label: "Home", icon: "home", href: "/" },
            { label: "Incidents", icon: "alert", href: "/incidents", count: <span>3</span> },
          ],
        },
      ]}
    />,
  );

  expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Incidents 3" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
});
