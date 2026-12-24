import { readdirSync } from "node:fs";
import { join } from "node:path";

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AssetIcon, assetIconNames } from "./asset-icon";

describe("AssetIcon", () => {
  it("renders the prototype's img() markup", () => {
    const { container } = render(<AssetIcon name="check13" size={13} className="x" />);
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("class", "ii x");
    expect(img).toHaveAttribute("src", "/assets/intents/check13.svg");
    expect(img).toHaveAttribute("width", "13");
    expect(img).toHaveAttribute("height", "13");
    expect(img).toHaveAttribute("alt", "");
  });

  it("lists exactly the SVG files in public/assets/intents", () => {
    const files = readdirSync(join(process.cwd(), "public/assets/intents"))
      .filter((file) => file.endsWith(".svg"))
      .map((file) => file.slice(0, -".svg".length))
      .sort();
    expect([...assetIconNames].sort()).toEqual(files);
  });
});
