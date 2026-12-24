import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";

import { TooltipProvider } from "./tooltip";

it("shows a title in our tooltip and puts it back afterwards", async () => {
  const user = userEvent.setup();
  render(
    <TooltipProvider>
      <button title="GRADE: Graph of delegation">Check</button>
      <p>Elsewhere</p>
    </TooltipProvider>,
  );
  const button = screen.getByRole("button");
  await user.hover(button);
  expect(button).not.toHaveAttribute("title");
  expect(await screen.findByText("Graph of delegation")).toBeInTheDocument();

  await user.hover(screen.getByText("Elsewhere"));
  expect(button).toHaveAttribute("title", "GRADE: Graph of delegation");
  expect(screen.queryByText("Graph of delegation")).not.toBeInTheDocument();
});
