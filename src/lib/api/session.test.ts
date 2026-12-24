// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { signIn } from "./session";

vi.mock("server-only", () => ({}));

const { setCookie } = vi.hoisted(() => ({ setCookie: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie }) }));

const fetchMock = vi.fn<typeof fetch>();
const credentials = { email: "person@example.com", password: "example-password" };

beforeEach(() => {
  setCookie.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("keeps the API's session in an HttpOnly cookie for as long as the API does", async () => {
  fetchMock.mockResolvedValue(
    Response.json(
      { status: true },
      { headers: { "Set-Cookie": "agentdna_session=abc-123; Path=/; Max-Age=604800; HttpOnly" } },
    ),
  );

  expect(await signIn(credentials)).toBeUndefined();
  expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(JSON.stringify(credentials));
  expect(setCookie).toHaveBeenCalledWith(
    "agentdna_session",
    "abc-123",
    expect.objectContaining({ httpOnly: true, sameSite: "lax", maxAge: 604_800 }),
  );
});

it("tells wrong credentials from a broken API, and sets no cookie for either", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ status: false }, { status: 400 }));
  expect(await signIn(credentials)).toBe("invalid");

  fetchMock.mockResolvedValueOnce(Response.json({ status: false }, { status: 500 }));
  expect(await signIn(credentials)).toBe("unavailable");

  fetchMock.mockResolvedValueOnce(Response.json({ status: true }));
  expect(await signIn(credentials)).toBe("unavailable");

  expect(setCookie).not.toHaveBeenCalled();
});

it("signs in at the endpoint that fits the details", async () => {
  fetchMock.mockImplementation(async () => Response.json({ status: false }, { status: 400 }));
  await signIn(credentials);
  await signIn({ email: "person@example.com", otp: "012345" });
  await signIn({ username: "alex", password: "example-password" });
  expect(fetchMock.mock.calls.map(([url]) => String(url).split("/v1")[1] ?? url)).toEqual([
    expect.stringMatching(/\/login$/),
    expect.stringMatching(/\/login\/verify-otp$/),
    expect.stringMatching(/\/admin-login$/),
  ]);
});
