import { beforeEach, expect, it, vi } from "vitest";

const apiGet = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("./client", () => ({ apiGet }));
vi.mock("@/lib/api/client", () => ({ apiGet }));

const { getActiveUsers, getActivityGraph } = await import("./activity");

const days = { from: "2026-12-01", to: "2026-12-05" } as const;
const answer = (data: object) => apiGet.mockResolvedValue({ ok: true, receivedAt: 0, data });

beforeEach(() => apiGet.mockReset());

it("sends the dates, and takes the answer when it repeats them", async () => {
  answer({ agents: [], ...days });
  expect(await getActivityGraph(days)).toMatchObject({ ok: true });
  expect(apiGet).toHaveBeenCalledWith("/observability-graph", days, expect.anything());
});

it("refuses the last 24 hours in place of the dates", async () => {
  answer({ agents: [] });
  expect(await getActivityGraph(days)).toEqual({ ok: false, error: "no_dates" });
  expect(await getActivityGraph({ range: "7d" })).toMatchObject({ ok: true });
});

it("leaves out people without a DID, who would share one", async () => {
  answer({ usersList: [{ userDID: "default-id" }, { userDID: "did:a" }, { userDID: "none" }] });
  expect(await getActiveUsers({ range: "all" })).toMatchObject({ data: [{ userDID: "did:a" }] });
});
