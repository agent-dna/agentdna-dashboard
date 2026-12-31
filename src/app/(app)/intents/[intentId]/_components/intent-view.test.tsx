import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import { toIntentFlow } from "@/lib/intent-page/from-api";
import { testInfo } from "@/lib/intent-page/test-info";

import { IntentView } from "./intent-view";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  unstable_rethrow: () => undefined,
}));
const reviewIntent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/actions", () => ({ reviewIntent }));

beforeEach(() => {
  push.mockClear();
  Element.prototype.scrollTo = vi.fn();
  // Reduced motion.
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

/** Each test uses its own intent, so each one is a first visit. */
const show = (intentID: string) =>
  render(
    <OverlayProvider>
      <IntentView flow={toIntentFlow({ ...testInfo, intentID })} />
    </OverlayProvider>,
  );
const row = (name: RegExp) => screen.getByRole("button", { name, expanded: false });

describe("IntentView", () => {
  it("opens a hop, and Escape steps back out of the page", async () => {
    show("a");
    await userEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();

    await userEvent.click(row(/Sam → Pay Agent/));
    const details = within(screen.getByRole("region", { name: "Hop 1" }));
    expect(details.getByText("No credential was presented on this hop.")).toBeInTheDocument();
    await userEvent.click(details.getByRole("button", { name: "JSON" }));
    expect(details.getByRole("button", { name: "JSON" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Hop 1" })).toBeNull();
    expect(push).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(push).toHaveBeenCalledWith("/intents");
  });

  it("steps through the hops with the arrow keys", async () => {
    show("b");
    const position = () => screen.getByRole("group", { name: "Playback" }).textContent;
    await userEvent.keyboard("{ArrowRight}");
    expect(position()).toContain("Hop 2 of 4");
    await userEvent.keyboard("k");
    expect(position()).toContain("Hop 1 of 4");
  });

  it("goes to the incident from the status", async () => {
    show("c");
    await userEvent.click(screen.getByTitle("Open hop 3"));
    expect(screen.getByRole("region", { name: "Hop 3" })).toBeInTheDocument();
  });

  it("opens the card of the incident with what went wrong, and GRADE on other hops", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly onResize: () => void) {}
        observe() {
          this.onResize();
        }
        disconnect() {}
      },
    );
    show("e");
    await userEvent.click(screen.getByTitle("Open hop 3"));
    const incident = within(screen.getByRole("button", { name: /^Gateway, / }));
    expect(incident.getByText("Failed · CBAC")).toBeInTheDocument();
    expect(incident.getByText("Policy Deny Rule (Pattern)")).toBeInTheDocument();
    expect(incident.getByText("Not what was asked")).toBeInTheDocument();

    await userEvent.click(row(/Sam → Pay Agent/));
    const agent = within(screen.getByRole("button", { name: /^Pay Agent, Agent/ }));
    expect(agent.getByText("Hop 1 · GRADE")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("saves that the intent is reviewed", async () => {
    reviewIntent.mockResolvedValue(null);
    show("d");
    await userEvent.click(screen.getByRole("button", { name: "Mark reviewed" }));
    expect(reviewIntent).toHaveBeenCalledExactlyOnceWith("d", true);
    expect(await screen.findByText("Marked reviewed")).toBeInTheDocument();
  });
});
