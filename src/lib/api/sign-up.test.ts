// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { registerUser, resetPassword, sendResetCode, sendSignInCode } from "./sign-up";

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, message: string, data?: unknown) =>
  fetchMock.mockResolvedValueOnce(
    Response.json({ status: status < 400, message, data }, { status }),
  );
const user = { name: "Ann", email: "ann@example.com", password: "example-password", orgID: "ORG" };

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("sends a sign-in code, and says when another can go out", async () => {
  answer(200, "OTP sent");
  expect(await sendSignInCode(user.email)).toEqual({ retryAfter: 60 });
  expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/\/login\/send-otp$/);

  // One was sent a moment ago: it still works, so this is no error.
  answer(429, "an OTP was just sent", { retryAfterSeconds: 42 });
  expect(await sendSignInCode(user.email)).toEqual({ retryAfter: 42 });

  answer(404, "this email is not registered", { registered: false });
  expect(await sendSignInCode(user.email)).toEqual({ error: "unregistered" });
});

it("creates an account, and tells a taken email from a broken API", async () => {
  answer(200, "", { email: user.email });
  expect(await registerUser(user)).toBeUndefined();
  expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(JSON.stringify(user));

  answer(500, "failed to register user: pq: duplicate key value violates unique constraint");
  expect(await registerUser(user)).toBe("taken");

  answer(500, "failed to hash password");
  expect(await registerUser(user)).toBe("unavailable");

  fetchMock.mockRejectedValueOnce(new Error("connection refused"));
  expect(await registerUser(user)).toBe("unavailable");
});

it("doesn't say whether an email has an account when resetting a password", async () => {
  answer(404, "no account found with that email");
  expect(await sendResetCode(user.email)).toEqual({ retryAfter: 60 });
});

it("sets a new password, unless the code is wrong", async () => {
  answer(200, "password updated successfully");
  expect(await resetPassword(user.email, "123456", "new-password-1")).toBeUndefined();
  expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
    email: user.email,
    otp: "123456",
    new_password: "new-password-1",
  });

  answer(400, "invalid or expired OTP");
  expect(await resetPassword(user.email, "123456", "new-password-1")).toBe("invalid");
});
