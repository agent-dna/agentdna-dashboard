import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OverlayProvider } from "@/components/overlays/overlay-provider";
import type { ApprovalDetail, ApprovalRequest } from "@/lib/api/approvals";

import { ApprovalChangesProvider } from "./approval-changes";
import { RequestView } from "./request-view";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  unstable_rethrow: () => undefined,
}));
const actions = vi.hoisted(() => ({ decideRequest: vi.fn(), editRequest: vi.fn() }));
vi.mock("@/lib/api/actions", () => actions);

const request: ApprovalRequest = {
  id: "req_1",
  type: "deploy_agent",
  agentId: "agent_1",
  name: "Travel Agent",
  createdBy: "Dana Kim",
  requestedMinutesAgo: 30,
  status: "pending",
  policy: "## Allowed\n\n- Book trips",
  info: "For the sales team",
  isRunning: false,
  canEdit: true,
};
const detail: ApprovalDetail = {
  canDecide: true,
  request,
  queue: [request, { ...request, id: "req_2", name: "Other", requestedMinutesAgo: 60 }],
  knownApps: [],
};

const button = (name: string) => screen.getByRole("button", { name });
const show = (changes: Partial<ApprovalDetail> = {}) =>
  render(
    <OverlayProvider>
      <ApprovalChangesProvider>
        <RequestView detail={{ ...detail, ...changes }} now={0} />
      </ApprovalChangesProvider>
    </OverlayProvider>,
  );

beforeEach(() => {
  push.mockClear();
  actions.decideRequest.mockReset().mockResolvedValue(null);
  actions.editRequest.mockReset().mockResolvedValue(null);
});

describe("RequestView", () => {
  it("sends an approval", async () => {
    show();
    await userEvent.click(button("Approve"));
    expect(actions.decideRequest).toHaveBeenCalledExactlyOnceWith(
      "req_1",
      "deploy_agent",
      "approved",
    );
    expect(await screen.findByText(/Dana Kim gets an email/)).toBeInTheDocument();
  });

  it("says why a decision wasn't saved", async () => {
    actions.decideRequest.mockResolvedValue("The API refused this change.");
    show();
    await userEvent.click(button("Reject"));
    expect(await screen.findByText("The API refused this change.")).toBeInTheDocument();
    expect(button("Approve")).toBeInTheDocument();
  });

  it("shortens long IDs and shows them whole on hover", () => {
    const agentId = "bafybmihfc5wwu4742j7jlqp6r4tq8abcde";
    show({ request: { ...request, id: "4648bbb5-ebe0-4907-9d0a-0370cc312345", agentId } });
    expect(screen.getByText("4648b.....312345")).toBeInTheDocument();
    expect(screen.getByText("bafyb.....8abcde")).toHaveAttribute("title", agentId);
  });

  it("only offers what the person may do", () => {
    show({ canDecide: false, request: { ...request, canEdit: false } });
    for (const name of ["Approve", "Reject", "Edit", "Add restrictions"])
      expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("saves an edited policy", async () => {
    show();
    await userEvent.click(button("Add restrictions"));
    const editor = screen.getByRole("textbox", { name: "Policy as Markdown" });
    expect(editor).toHaveFocus();
    await userEvent.type(editor, "pay cash");
    await userEvent.click(button("Save changes"));
    expect(actions.editRequest).toHaveBeenCalledExactlyOnceWith({
      requestID: "req_1",
      agentName: "Travel Agent",
      policy: expect.stringContaining("- Do not pay cash"),
      requestInfo: "For the sales team",
    });
  });

  it("only saves a real change, and doesn't leave on Escape while editing", async () => {
    show();
    await userEvent.click(button("Edit"));
    expect(button("Save changes")).toBeDisabled();
    await userEvent.click(button("Preview"));
    await userEvent.keyboard("{Escape}");
    expect(push).not.toHaveBeenCalled();

    await userEvent.click(button("Cancel"));
    await userEvent.keyboard("{Escape}");
    expect(push).toHaveBeenCalledWith("/approvals");
  });
});
