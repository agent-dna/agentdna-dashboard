import { expect, test } from "@playwright/test";

import { signIn } from "./helpers";

test.describe("signed out", () => {
  for (const path of ["/", "/intents", "/agents"]) {
    test(`${path} redirects to /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL("/login");
      await expect(
        page.getByRole("heading", { level: 1, name: "Sign in to AgentDNA" }),
      ).toBeVisible();
    });
  }

  for (const path of [
    "/login",
    "/signup",
    "/api/health",
    "/assets/logos/stripe.png",
    "/prototype/index.html",
  ]) {
    test(`${path} is not redirected`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(200);
    });
  }
});

test.describe("signed in", () => {
  test.beforeEach(async ({ context }) => {
    await signIn(context);
  });

  test("/prototype-live still shows the HTML prototype", async ({ page }) => {
    await page.goto("/prototype-live");
    await expect(page).toHaveURL("/prototype-live");
    await expect(page).toHaveTitle("AgentDNA · Home");
  });

  test("signing out ends the session", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Alex Admin/ }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");
    await page.goto("/agents");
    await expect(page).toHaveURL("/login");
  });
});

test("an admin signs in with a username, and lands on that form next time", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Sign in as admin/ }).click();
  await page.getByLabel("Username").fill("alex");
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Username or password is wrong.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("right");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: /Alex Admin/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
  // Signing out goes back without loading the page, which must not show the screen as it was left.
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});

test("a member signs in with an emailed code", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("person@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.getByText("person@example.com")).toBeVisible();
  await page.getByLabel("6-digit code").fill("000000");
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await expect(page).toHaveURL("/");
});

test("a member signs in with a password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("person@example.com");
  await page.getByRole("button", { name: "Continue with password" }).click();
  await expect(page.getByLabel("Email")).toHaveValue("person@example.com");
  await page.getByLabel("Password", { exact: true }).fill("right");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/");
});

test("someone without an account creates one", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("new@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByRole("button", { name: "Create an account?" }).click();
  await expect(page).toHaveURL("/signup");
  await expect(page.getByLabel("Email")).toHaveValue("new@example.com");
  await page.getByLabel("Full name").fill("New Person");
  await page.getByLabel("Password", { exact: true }).fill("long-enough-password");
  await page.getByLabel("Confirm password").fill("long-enough-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Confirm your email" })).toBeVisible();
  await page.getByLabel("6-digit code").fill("000000");
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await expect(page).toHaveURL("/");
});

test("a password is reset with an emailed code", async ({ page }) => {
  await page.goto("/login#password");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email").fill("person@example.com");
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByLabel("Password", { exact: true }).fill("long-enough-password");
  await page.getByLabel("Confirm password").fill("long-enough-password");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("Your password is changed. Sign in with the new one.")).toBeVisible();
  await expect(page).toHaveURL("/login#password");
});

test("the Back button goes to the form before", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Sign in to AgentDNA" })).toBeVisible();
});
