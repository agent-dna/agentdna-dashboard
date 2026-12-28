import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { RankedBars } from "./ranked-bars";

it("draws the bars to one round scale and says what each one is made of", async () => {
  const onPick = vi.fn();
  render(
    <RankedBars
      unit="Incidents"
      bars={[
        {
          id: "a",
          title: "Mail Agent",
          parts: [
            { label: "GRADE", count: 6, color: "blue" },
            { label: "CBAC", count: 3, color: "green" },
          ],
          action: onPick,
        },
        {
          id: "b",
          title: "Build Agent",
          parts: [{ label: "CBAC", count: 3, color: "green" }],
          facts: [{ label: "Of all", value: "25%" }],
          action: onPick,
        },
      ]}
    />,
  );
  const first = screen.getByRole("button", { name: "Mail Agent: GRADE 6, CBAC 3, Incidents 9" });
  // The axis ends at 9: 3 steps of 3.
  expect(first.querySelector(".tb-s")).toHaveStyle({ "--w": "1.0000" });
  const second = screen.getByRole("button", { name: "Build Agent: Incidents 3, Of all 25%" });
  expect(second.querySelector(".tb-s")).toHaveStyle({ "--w": "0.3333" });

  await userEvent.click(second);
  expect(onPick).toHaveBeenCalledOnce();
});
