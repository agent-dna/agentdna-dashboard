// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

import { signIn } from "@/lib/api/session";
import { registerUser, resetPassword, sendResetCode } from "@/lib/api/sign-up";

import { confirmAccount, createAccount } from "./actions";

vi.mock("@/lib/api/session", () => ({ signIn: vi.fn() }));
vi.mock("@/lib/api/sign-up", () => ({
  registerUser: vi.fn(),
  resetPassword: vi.fn(),
  sendResetCode: vi.fn(),
  sendSignInCode: vi.fn(),
}));

const ann = { name: "Ann", email: "ann@example.com" };
const confirmation = { email: ann.email, code: "012345", password: "long-enough-password" };

beforeEach(() => void vi.resetAllMocks());

it("creates an account nobody can sign in to yet, and emails a code", async () => {
  vi.mocked(sendResetCode).mockResolvedValue({ retryAfter: 60 });
  expect(await createAccount(ann)).toEqual({ isSent: true, retryAfter: 60 });
  await createAccount(ann);
  const [first, second] = vi.mocked(registerUser).mock.calls.map(([user]) => user.password);
  expect(first).toHaveLength(43);
  expect(second).not.toBe(first);
  expect(signIn).not.toHaveBeenCalled();
});

it("sends no code for a taken email, and says when the code didn't go out", async () => {
  vi.mocked(registerUser).mockResolvedValueOnce("taken");
  expect(await createAccount(ann)).toEqual({ error: "taken" });
  expect(sendResetCode).not.toHaveBeenCalled();

  vi.mocked(sendResetCode).mockResolvedValue({ error: "unavailable" });
  expect(await createAccount(ann)).toEqual({ isSent: false, retryAfter: 0 });
});

it("signs in only with the right code", async () => {
  vi.mocked(resetPassword).mockResolvedValueOnce("invalid");
  expect(await confirmAccount(confirmation)).toBe("invalid");
  expect(signIn).not.toHaveBeenCalled();

  expect(await confirmAccount(confirmation)).toBeUndefined();
  expect(signIn).toHaveBeenCalledExactlyOnceWith({
    email: ann.email,
    password: confirmation.password,
  });
});
