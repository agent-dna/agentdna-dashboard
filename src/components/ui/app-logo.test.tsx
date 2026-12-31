import { existsSync, readFileSync } from "node:fs";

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

  it("falls back to the address", () => {
    const { container } = render(<AppLogo name="Code search" host="api.github.com" />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/assets/logos/github.png");
  });

  it.each([
    ["GitHub MCP", "github.png"],
    ["acme-github-server", "github.png"],
    ["acme.atlassian.net", "atlassian.svg"],
    ["Atlassian Jira", "jira.png"],
    ["gmail.googleapis.com", "gmail.png"],
    ["GoogleDrive", "drive.png"],
    ["Google Sheets", "google.svg"],
    ["OneDrive", "onedrive.svg"],
    ["graph.microsoft.com", "microsoft.svg"],
    ["Microsoft Teams", "teams.svg"],
    ["bucket.s3.amazonaws.com", "s3.svg"],
    ["Dropbox", "dropbox.png"],
  ])("finds the logo of %s", (name, file) => {
    expect(appLogoSrc(name)).toBe(`/assets/logos/${file}`);
  });

  it.each(["Inbox", "Mailbox API", "Nonlinear", "Laws", "toString", ""])(
    "finds none for %s",
    (name) => expect(appLogoSrc(name)).toBeUndefined(),
  );

  it("has a file for every logo", () => {
    const source = readFileSync("src/components/ui/app-logo.tsx", "utf8");
    const files = [...source.matchAll(/", "([\w-]+\.(?:svg|png))"\]/g)].map(([, file]) => file);
    expect(files.length).toBeGreaterThan(70);
    expect(files.filter((file) => !existsSync(`public/assets/logos/${file}`))).toEqual([]);
  });
});
