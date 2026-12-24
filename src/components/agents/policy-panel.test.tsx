import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import { uploadAgentPolicy } from "@/lib/api/actions";

import { loadPolicyHistory, loadPolicyVersion } from "./policy-actions";
import { PolicyPanel, type PolicyPanelProps } from "./policy-panel";

vi.mock("@/lib/api/actions", () => ({ uploadAgentPolicy: vi.fn() }));
vi.mock("./policy-actions", () => ({ loadPolicyHistory: vi.fn(), loadPolicyVersion: vi.fn() }));

beforeEach(() => {
  vi.mocked(loadPolicyHistory).mockResolvedValue([
    { id: "v2", uploadedAt: "2026-04-18T02:20:25.000Z" },
    { id: "v1", uploadedAt: "2026-03-01T02:20:25.000Z" },
  ]);
  vi.mocked(loadPolicyVersion).mockResolvedValue("- No exports");
  vi.mocked(uploadAgentPolicy).mockReset().mockResolvedValue(null);
});

function setup(props: Partial<PolicyPanelProps> = {}) {
  const onClose = vi.fn();
  render(
    <OverlayProvider>
      <PolicyPanel
        agent={{ id: "did-1", name: "Finance", policy: "- No payouts" }}
        canUpload
        onClose={onClose}
        {...props}
      />
    </OverlayProvider>,
  );
  return { user: userEvent.setup(), onClose };
}

it("loads an older version when it is opened, and goes back to the current one", async () => {
  const { user } = setup();
  expect(screen.getByText("No payouts")).toBeInTheDocument();

  await user.click(await screen.findByRole("button", { name: /v1/ }));
  expect(await screen.findByText("No exports")).toBeInTheDocument();
  expect(loadPolicyVersion).toHaveBeenCalledWith("did-1", "v1");

  await user.click(screen.getByRole("button", { name: "View current" }));
  expect(screen.getByText("No payouts")).toBeInTheDocument();
});

it("still shows the policy when the history can't be read", async () => {
  vi.mocked(loadPolicyHistory).mockResolvedValue(null);
  setup();
  expect(await screen.findByText(/history isn’t available/)).toBeInTheDocument();
  expect(screen.getByText("No payouts")).toBeInTheDocument();
});

it("uploads a file and closes", async () => {
  const { user, onClose } = setup({ agent: { id: "did-1", name: "Finance", policy: "" } });
  const file = new File(["# Policy"], "policy.md");
  await user.upload(screen.getByLabelText("Policy file"), file);
  expect(uploadAgentPolicy).toHaveBeenCalledWith("did-1", file);
  expect(await screen.findByText("Policy of Finance uploaded")).toBeInTheDocument();
  expect(onClose).toHaveBeenCalled();
});

it("has no upload for people who aren't admins", async () => {
  setup({ canUpload: false });
  await screen.findByRole("button", { name: /v1/ });
  expect(screen.queryByRole("button", { name: /Upload/ })).not.toBeInTheDocument();
});
