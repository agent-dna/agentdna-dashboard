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

test("an admin signs in with a username", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Admin" }).click();
  await page.getByLabel("Username").fill("alex");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("These sign-in details aren’t right.")).toBeVisible();
  await page.getByLabel("Password").fill("right");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: /Alex Admin/ })).toBeVisible();
});
