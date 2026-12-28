import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { Sidebar } from "./sidebar";

const location = vi.hoisted(() => ({ path: "/", query: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => location.path,
  useSearchParams: () => new URLSearchParams(location.query),
}));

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

it("marks the page an intent was opened from", () => {
  location.path = "/intents/a";
  location.query = "from=%2Fincidents%3Frange%3D7d";
  render(
    <Sidebar
      workspace="AgentDNA"
      sections={[
        {
          items: [
            { label: "Intents", icon: "list", href: "/intents" },
            { label: "Incidents", icon: "alert", href: "/incidents" },
          ],
        },
      ]}
    />,
  );
  expect(screen.getByRole("link", { name: "Incidents" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Intents" })).not.toHaveAttribute("aria-current");
});
