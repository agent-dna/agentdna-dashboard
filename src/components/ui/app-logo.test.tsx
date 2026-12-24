import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppLogo, appLogoSrc } from "./app-logo";

describe("AppLogo", () => {
  it("renders the app's logo", () => {
    const { container } = render(<AppLogo name="Stripe" />);
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("class", "ix-logo");
    expect(img).toHaveAttribute("src", "/assets/logos/stripe.png");
    expect(img).toHaveAttribute("width", "18");
    expect(img).toHaveAttribute("alt", "");
  });

  it("renders the first letter in a tile for an app without a logo", () => {
    const { container } = render(<AppLogo name="Netsuite" size={14} />);
    expect(container.querySelector("img")).toBeNull();
    const tile = container.querySelector("span");
    expect(tile).toHaveAttribute("class", "ix-logo ix-lt");
    expect(tile).toHaveTextContent("N");
    expect(tile).toHaveStyle({ width: "14px", height: "14px" });
  });

  it("finds logos by exact name only", () => {
    expect(appLogoSrc("OneDrive")).toBe("/assets/logos/onedrive.svg");
    expect(appLogoSrc("GitHub MCP")).toBe("/assets/logos/github.png");
    expect(appLogoSrc("stripe")).toBeUndefined();
    expect(appLogoSrc("toString")).toBeUndefined();
  });
});
