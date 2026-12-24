import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import { setCredentialStatus, setResourceTrust } from "@/lib/api/actions";
import type { AppDetail, Credential } from "@/lib/api/apps";

import { AppView } from "./app-view";

vi.mock("@/lib/api/actions", () => ({
  setCredentialStatus: vi.fn(async () => null),
  setResourceTrust: vi.fn(async () => null),
}));

const now = Date.parse("2026-12-20T12:00:00Z");
const credential = (letter: string, agent: string, more?: Partial<Credential>): Credential => ({
  id: letter.repeat(64),
  method: "API key",
  status: "active",
  intents: 10,
  usage: { agents: 1, people: 2, lastUsedAt: "2026-12-20T10:00:00Z" },
  agents: [{ did: `did-${agent}`, name: agent }],
  ...more,
});
const app: AppDetail = {
  id: "https://api.github.example",
  name: "GitHub",
  host: "api.github.example",
  trust: "Unreviewed",
  intentCount: 20,
  credentialCount: 2,
  credentials: [
    credential("a", "Build Agent"),
    credential("b", "Deploy Agent", { status: "flagged" }),
  ],
};

const show = (canChange: boolean) =>
  render(
    <OverlayProvider>
      <AppView app={app} canChange={canChange} now={now} />
    </OverlayProvider>,
  );
const changeFirst = async (status: string) => {
  await userEvent.click(screen.getByRole("button", { name: /Change status of aaaa/ }));
  const items = await screen.findAllByText(status);
  await userEvent.click(items.map((item) => item.closest("button.mi")).find(Boolean)!);
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("AppView", () => {
  it("lists credentials by status", async () => {
    show(true);
    await userEvent.click(screen.getByRole("tab", { name: /Flagged/ }));
    expect(screen.getByRole("link", { name: "Deploy Agent" })).toHaveAttribute(
      "href",
      expect.stringContaining("did-Deploy%20Agent"),
    );
    expect(screen.queryByRole("link", { name: "Build Agent" })).toBeNull();
  });

  it("saves the trust of the app, and can undo it", async () => {
    show(true);
    await userEvent.click(
      within(screen.getByRole("group", { name: "Trust" })).getByText("Trusted"),
    );
    expect(setResourceTrust).toHaveBeenLastCalledWith(app.id, "Trusted");
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(setResourceTrust).toHaveBeenLastCalledWith(app.id, "Unreviewed"));
  });

  it("asks before marking a credential as compromised", async () => {
    show(true);
    await changeFirst("Compromised");
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(setCredentialStatus).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole("button", { name: "Mark compromised" }));
    await waitFor(() =>
      expect(setCredentialStatus).toHaveBeenCalledWith("a".repeat(64), "compromised"),
    );
  });

  it("offers no changes to members", () => {
    show(false);
    expect(screen.queryByRole("button", { name: /Change status/ })).toBeNull();
    expect(screen.queryByRole("group", { name: "Trust" })).toBeNull();
  });
});
