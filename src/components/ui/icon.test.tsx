import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Icon } from "./icon";

function svgOf(ui: React.ReactElement) {
  const svg = render(ui).container.querySelector("svg");
  if (!svg) throw new Error("no <svg> rendered");
  return svg;
}

describe("Icon", () => {
  it("renders the prototype's markup: class i, 24×24 viewBox, hidden from screen readers", () => {
    const svg = svgOf(<Icon name="userPlus" />);
    expect(svg).toHaveAttribute("class", "i");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.innerHTML).toBe(
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M19 8v6M22 11h-6"></path>',
    );
  });

  it("renders the Intents class and drawing with family ix-i", () => {
    const svg = svgOf(<Icon name="filter" family="ix-i" className="cv" />);
    expect(svg).toHaveAttribute("class", "ix-i cv");
    expect(svg.innerHTML).toBe('<path d="M4 6h16M7 12h10M10 18h4"></path>');
  });

  it("uses each family's own drawing where the prototype files differ", () => {
    expect(svgOf(<Icon name="filter" />).innerHTML).toBe(
      '<path d="M3 6h18M7 12h10M10 18h4"></path>',
    );
    expect(svgOf(<Icon name="flag" family="ix-i" />).innerHTML).toBe(
      '<path d="M4 21V4M4 4h12l-2 4 2 4H4"></path>',
    );
    expect(svgOf(<Icon name="agentsFilter" />).innerHTML).toBe(
      '<path d="M3 5h18l-7 8v6l-4 2v-8z"></path>',
    );
    expect(svgOf(<Icon name="askList" />).innerHTML).toBe(
      '<path d="M4 6h16M4 12h16M4 18h16"></path>',
    );
  });

  it("keeps the names used before the prototype names", () => {
    expect(svgOf(<Icon name="sort-up" family="ix-i" />).innerHTML).toBe(
      '<path d="m8 14 4-4 4 4"></path>',
    );
    expect(svgOf(<Icon name="chevron-down" />).innerHTML).toBe('<path d="m6 9 6 6 6-6"></path>');
  });

  it("draws the Ask ADNA icon on its 16×16 grid with a thinner line", () => {
    const svg = svgOf(<Icon name="ask" />);
    expect(svg).toHaveAttribute("viewBox", "0 0 16 16");
    expect(svg.style.strokeWidth).toBe("1.25");
  });
});
