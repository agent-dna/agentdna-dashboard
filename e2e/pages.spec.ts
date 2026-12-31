import { expect, test } from "@playwright/test";

import { signIn } from "./helpers";

const pages = [
  { path: "/", heading: "Home" },
  { path: "/intents", heading: "Intents" },
  { path: "/incidents", heading: "Incidents" },
  { path: "/agents", heading: "Agents" },
  { path: "/tools", heading: "Services" },
  { path: "/observability", heading: "Observability" },
  { path: "/apps", heading: "Apps" },
  { path: "/approvals", heading: "Approvals" },
  { path: "/users", heading: "Users" },
];

test.beforeEach(async ({ context }) => {
  await signIn(context);
});

for (const { path, heading } of pages) {
  test(`${path} opens from the sidebar without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(path === "/" ? "/incidents" : "/");
    await page
      .getByRole("navigation", { name: "Primary" })
      .locator(`a[href="${path}"]`)
      .first()
      .click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText(/^Couldn’t load/)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("Home starts with all time, and Custom goes back to it", async ({ page }) => {
  await page.goto("/");
  const range = page.getByRole("group", { name: "Date range" });
  await expect(range.getByRole("button", { name: "All time" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await range.getByRole("button", { name: "7d" }).click();
  await expect(page).toHaveURL("/?range=7d");
  await range.getByRole("button", { name: "Custom" }).click();
  await page.getByRole("button", { name: "All time" }).click();
  await expect(page).toHaveURL("/");
  await expect(range.getByRole("button", { name: "All time" })).toBeVisible();
});

test("the bars on Agents and Incidents lead to an agent and filter the table", async ({ page }) => {
  await page.goto("/incidents");
  const code = page.getByRole("button", { name: /^\d{4} .+: Incidents \d/ }).first();
  await code.hover();
  await expect(code.locator(".pt-rd")).toBeVisible();
  await code.click();
  await expect(page.locator(".nx-chip", { hasText: "Incident code" })).toBeVisible();

  await page.goto("/agents");
  await page.locator(".tb-r").first().click();
  await expect(page).toHaveURL(/\/agents\/.+/);
});

test("⌘K finds a user and opens their page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("textbox", { name: "Search" }).fill("Maya Singh");
  await page
    .getByRole("button", { name: /^Maya Singh/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/users\/.+/);
});

test("a user's page shows their charts, and an intent leads back to it", async ({ page }) => {
  await page.goto("/users");
  await page.getByRole("row").nth(1).click();
  await expect(page).toHaveURL(/\/users\/.+/);
  await expect(page.getByRole("region", { name: "Incidents over time" })).toBeVisible();
  const name = await page.getByRole("heading", { level: 1 }).innerText();

  const combos = page.getByRole("region", { name: "Agents and apps used together" });
  for (const style of ["Matrix", "List", "Flow", "Hubs", "Cards", "Quadrants"]) {
    await combos.getByRole("button", { name: style }).click();
    await expect(combos.locator("[data-hl]").first()).toBeVisible();
  }

  await page.getByRole("tab", { name: /^Incidents/ }).click();
  await page.getByRole("row").nth(1).click();
  await expect(page).toHaveURL(/\/intents\/.+/);
  await expect(
    page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Users" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: new RegExp(`^${name}`) }).click();
  await expect(page).toHaveURL(/\/users\/.+/);
  await expect(page.getByRole("tab", { name: /^Incidents/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("a reviewed intent stays reviewed after a reload", async ({ page }) => {
  await page.goto("/incidents");
  await page.getByRole("row").nth(1).click();
  await expect(page).toHaveURL(/\/intents\/.+/);
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByRole("button", { name: "Undo review" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Undo review" })).toBeVisible();
});

test("approving a request takes it off the pending list", async ({ page }) => {
  await page.goto("/approvals");
  const pending = page.getByRole("tab", { name: /^Pending/ });
  const before = Number((await pending.textContent())?.match(/\d+/)?.[0]);
  await page.getByRole("row").nth(1).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("button", { name: /Next request|Back to the list/ })).toBeVisible();
  await page.goto("/approvals");
  await expect(pending).toHaveText(new RegExp(`${before - 1}$`));
});

test("a member can't decide on requests", async ({ context, page }) => {
  await context.clearCookies();
  await signIn(context, "member");
  await page.goto("/approvals");
  await page.getByRole("row").nth(1).click();
  await expect(page.getByText(/^Requested by/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("Profile opens the admin's own page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Alex Admin/ }).click();
  await page.getByRole("button", { name: "Profile" }).click();
  await expect(page).toHaveURL("/users/admin%40example.com");
  await expect(page.getByRole("heading", { level: 1, name: "Alex Admin" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(2);
});

test("a member has a profile but no Users page", async ({ context, page }) => {
  await context.clearCookies();
  await signIn(context, "member");
  await page.goto("/");
  await page.getByRole("button", { name: /Maya Singh/ }).click();
  await page.getByRole("button", { name: "Profile" }).click();
  await expect(page).toHaveURL("/users/maya%40example.com");
  await expect(page.getByRole("heading", { level: 1, name: "Maya Singh" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next user" })).toHaveCount(0);

  await page.goto("/users?range=7d");
  await expect(page).toHaveURL("/users/maya%40example.com?range=7d");

  await page.getByRole("button", { name: "Search" }).click();
  const search = page.getByRole("textbox", { name: "Search" });
  await search.fill("Dana Kim");
  await expect(page.getByText(/^No results for/)).toBeVisible();
});

for (const path of ["/incidents", "/agents", "/tools", "/users", "/observability"])
  test(`${path} takes all time and two dates`, async ({ page }) => {
    await page.goto(path);
    const range = page.getByRole("group", { name: "Date range" });
    // All time is the default. After a preset, Custom goes back to it.
    await range.getByRole("button", { name: "7d" }).click();
    await expect(page).toHaveURL(`${path}?range=7d`);
    await range.getByRole("button", { name: "Custom" }).click();
    await page.getByRole("button", { name: "All time" }).click();
    await expect(page).toHaveURL(path);
    await expect(range.getByRole("button", { name: "All time" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByText(/all time/).first()).toBeVisible();
    await expect(page.getByText(/vs previous/)).toHaveCount(0);

    await range.getByRole("button", { name: "All time" }).click();
    await page.getByRole("button", { name: "Last 14 days" }).click();
    await page.getByRole("button", { name: "Apply range" }).click();
    await expect(page).toHaveURL(/\?from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d$/);
    await expect(page.getByText(/from \d+ \w+ – \d+ \w+/).first()).toBeVisible();
    await expect(page.getByText(/^Couldn’t load|^Custom dates don’t/)).toHaveCount(0);
  });

test("a profile takes all time and two dates, and shows who started an intent", async ({
  context,
  page,
}) => {
  await context.clearCookies();
  await signIn(context, "member");
  await page.goto("/users/maya%40example.com");
  const range = page.getByRole("group", { name: "Date range" });
  await expect(range.getByRole("button", { name: "All time" })).toBeVisible();
  // Maya deployed agents that other people use.
  await expect(page.getByText("Started by").first()).toBeVisible();
  const names = page.getByRole("tabpanel", { name: "Intents" }).getByRole("row");
  await expect(names.filter({ hasText: /Dana Kim|Tom Becker|Ines Costa/ }).first()).toBeVisible();

  await range.getByRole("button", { name: "All time" }).click();
  await page.getByRole("button", { name: "Last 14 days" }).click();
  await page.getByRole("button", { name: "Apply range" }).click();
  await expect(page).toHaveURL(/maya%40example\.com\?from=.+&to=.+/);
  await expect(page.getByRole("heading", { level: 1, name: "Maya Singh" })).toBeVisible();
});
