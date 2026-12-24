import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { Main } from "./main";
import { TopBar } from "./top-bar";

it("renders the screen's main class for each variant", () => {
  const { rerender } = render(<Main>Home</Main>);
  expect(screen.getByRole("main")).toHaveAttribute("class", "main");

  rerender(<Main variant="in">Intents</Main>);
  expect(screen.getByRole("main")).toHaveAttribute("class", "main in-main");

  rerender(
    <Main variant="ag" className="extra">
      Agents
    </Main>,
  );
  expect(screen.getByRole("main")).toHaveAttribute("class", "main ag-main extra");
});

it("adds the screen's header class to the top bar", () => {
  render(<TopBar title="Intents" className="in-h" />);
  expect(screen.getByRole("banner")).toHaveAttribute("class", "header in-h");
  expect(screen.getByRole("heading", { level: 1, name: "Intents" })).toBeInTheDocument();
});
