import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { WorkspaceProviders } from "./workspace-providers";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./actions", () => ({
  searchWorkspace: (query: string) =>
    Promise.resolve(
      "mail agent".includes(query.toLowerCase())
        ? [
            {
              group: "Agents",
              id: "a1",
              label: "Mail Agent",
              detail: "Agent",
              href: "/agents/Mail%20Agent",
            },
          ]
        : [],
    ),
}));

// jsdom has no layout, so it has no scrolling either.
Element.prototype.scrollIntoView = () => undefined;

it("opens with ⌘K, finds an agent and goes to it", async () => {
  const user = userEvent.setup();
  render(<WorkspaceProviders>Page</WorkspaceProviders>);
  await user.keyboard("{Meta>}k{/Meta}");
  await user.type(screen.getByRole("textbox", { name: "Search" }), "mail");
  await screen.findByText("Mail Agent");
  await user.keyboard("{Enter}");
  expect(push).toHaveBeenCalledExactlyOnceWith("/agents/Mail%20Agent");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("says when nothing matches, and closes on Escape", async () => {
  const user = userEvent.setup();
  render(<WorkspaceProviders>Page</WorkspaceProviders>);
  await user.keyboard("/");
  await user.type(screen.getByRole("textbox", { name: "Search" }), "zzz");
  expect(await screen.findByText("No results for “zzz”")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
