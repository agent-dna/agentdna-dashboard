// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiGet }));

const { getAllPages } = await import("./pages");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("keeps an item once when the API has it on two pages, and logs what is missing", async () => {
  const pages = [["a", "b"], ["b"]];
  apiGet.mockImplementation(async (_path, { page }: { page: number }, schema: z.ZodType) => ({
    ok: true,
    receivedAt: 0,
    data: schema.parse({ total: 3, totalPages: 2, list: pages[page - 1] }),
  }));

  const result = await getAllPages("/tools-list", "list", z.string(), { idOf: (item) => item });

  expect(result).toMatchObject({ ok: true, data: { items: ["a", "b"], total: 3 } });
  expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("1 of 3 missing"));
});
