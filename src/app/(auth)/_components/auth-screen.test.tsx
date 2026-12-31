import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { confirmAccount, createAccount, sendSignInCode, startSession } from "../_lib/actions";
import { AuthScreen } from "./auth-screen";

vi.mock("../_lib/actions", () => ({
  confirmAccount: vi.fn(),
  createAccount: vi.fn(),
  resetPassword: vi.fn(),
  sendResetCode: vi.fn(),
  sendSignInCode: vi.fn(),
  startSession: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

function open(path: string) {
  window.history.replaceState(null, "", path);
  render(<AuthScreen initialView={path === "/signup" ? "register" : "signin"} />);
  return userEvent.setup();
}

it("offers the admin form to someone who types a username", async () => {
  const user = open("/login");
  await user.type(screen.getByLabelText("Email"), "alex{Enter}");
  await user.click(await screen.findByRole("button", { name: "Sign in as an admin?" }));
  expect(screen.getByLabelText("Username")).toHaveValue("alex");
  expect(sendSignInCode).not.toHaveBeenCalled();
});

it("signs in as soon as the last digit is there, and clears a wrong code", async () => {
  vi.mocked(sendSignInCode).mockResolvedValue({ retryAfter: 60 });
  vi.mocked(startSession).mockResolvedValue("invalid");
  const user = open("/login");
  await user.type(screen.getByLabelText("Email"), "ann@example.com{Enter}");
  const code = await screen.findByLabelText("6-digit code");
  await user.type(code, "012345");
  expect(startSession).toHaveBeenCalledExactlyOnceWith({ email: "ann@example.com", otp: "012345" });
  expect(await screen.findByText("That code is wrong or has expired.")).toBeInTheDocument();
  expect(code).toHaveValue("");
  await user.type(code, "543210");
  expect(startSession).toHaveBeenCalledTimes(2);
});

it("asks again for the email when the code's address is opened directly", () => {
  open("/login#code");
  expect(screen.getByRole("heading", { name: "Sign in to AgentDNA" })).toBeInTheDocument();
});

it("checks a new account before sending it", async () => {
  vi.mocked(createAccount).mockResolvedValue({ error: "taken" });
  const user = open("/signup");
  await user.type(screen.getByLabelText("Full name"), "Ann");
  await user.type(screen.getByLabelText("Email"), "ann@example.com");
  await user.type(screen.getByLabelText("Password"), "short");
  await user.type(screen.getByLabelText("Confirm password"), "other");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getByText("7 more characters needed.")).toBeInTheDocument();
  expect(screen.getByText("The passwords don’t match.")).toBeInTheDocument();
  expect(createAccount).not.toHaveBeenCalled();

  for (const label of ["Password", "Confirm password"]) {
    await user.clear(screen.getByLabelText(label));
    await user.type(screen.getByLabelText(label), "long-enough-password");
  }
  await user.click(screen.getByRole("button", { name: "Create account" }));
  expect(createAccount).toHaveBeenCalledExactlyOnceWith({
    name: "Ann",
    email: "ann@example.com",
  });
  expect(await screen.findByText(/already has an account/)).toBeInTheDocument();
});

it.each([true, false])("confirms a new account's email with a code (sent: %s)", async (isSent) => {
  vi.mocked(createAccount).mockResolvedValue({ isSent, retryAfter: isSent ? 60 : 0 } as Awaited<
    ReturnType<typeof createAccount>
  >);
  vi.mocked(confirmAccount).mockResolvedValue("invalid");
  const user = open("/signup");
  await user.type(screen.getByLabelText("Full name"), "Ann");
  await user.type(screen.getByLabelText("Email"), "ann@example.com");
  await user.type(screen.getByLabelText("Password"), "long-enough-password");
  await user.type(screen.getByLabelText("Confirm password"), "long-enough-password{Enter}");

  expect(await screen.findByRole("heading", { name: "Confirm your email" })).toBeInTheDocument();
  expect(screen.queryByText("Couldn’t send the code. Try again.") === null).toBe(isSent);
  expect(screen.queryByRole("button", { name: "Send again" }) === null).toBe(isSent);

  await user.type(screen.getByLabelText("6-digit code"), "012345");
  expect(confirmAccount).toHaveBeenCalledExactlyOnceWith({
    email: "ann@example.com",
    code: "012345",
    password: "long-enough-password",
  });
  expect(await screen.findByText("That code is wrong or has expired.")).toBeInTheDocument();
});
