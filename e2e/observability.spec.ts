import { expect, type Page, test } from "@playwright/test";

import { signIn } from "./helpers";

test.beforeEach(async ({ context }) => {
  await signIn(context);
});

const list = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

/** Compares both ends of every line with the cards as they are on screen. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const scale = document.querySelector(".obs-canvas")!.getBoundingClientRect().width / 1547;
    const cards = [...document.querySelectorAll(".obc")].map((card) => {
      const box = card.getBoundingClientRect();
      const frame = card.closest(".obs-list")!.getBoundingClientRect();
      const inset = 10 * scale;
      const middle = box.top + box.height / 2;
      return {
        left: box.left,
        right: box.right,
        y: Math.max(frame.top + inset, Math.min(frame.bottom - inset, middle)),
        isLit: !card.classList.contains("off"),
        isIntent: card.classList.contains("run"),
      };
    });
    let detached = 0;
    let toIntents = 0;
    const paths = [...document.querySelectorAll<SVGPathElement>(".obs-ln path")];
    for (const path of paths) {
      const matrix = path.getScreenCTM()!;
      const isLit = path.classList.contains("lit");
      for (const side of ["right", "left"] as const) {
        const end = path
          .getPointAtLength(side === "right" ? 0 : path.getTotalLength())
          .matrixTransform(matrix);
        const card = cards.find(
          (item) =>
            Math.abs(item[side] - end.x) < 0.75 &&
            Math.abs(item.y - end.y) < 0.75 &&
            (!isLit || item.isLit),
        );
        if (!card) detached += 1;
        else if (side === "left" && card.isIntent) toIntents += 1;
      }
    }
    const lit = paths.filter((path) => path.classList.contains("lit")).length;
    return { lines: paths.length, lit, toIntents, detached };
  });

async function expectAttached(page: Page) {
  await expect.poll(async () => (await measure(page)).detached).toBe(0);
  const result = await measure(page);
  expect(result.lines).toBeGreaterThan(0);
  return result;
}

/** Scrolls a column and measures in the same frame, so lines that follow late are found. */
async function expectFollows(page: Page, name: string) {
  const worst = await list(page, name).evaluate(async (element) => {
    const paths = () => [...document.querySelectorAll<SVGPathElement>(".obs-ln path")];
    let worst = 0;
    for (const top of [17, 60, 140, 400, 90, 0]) {
      element.scrollTop = top;
      // The scroll event comes before the callbacks of the next frame, and the painting after them.
      await new Promise(requestAnimationFrame);
      const frame = element.getBoundingClientRect();
      const inset = frame.height * (10 / 782);
      const cards = [...element.querySelectorAll(".obc")].map((card) =>
        card.getBoundingClientRect(),
      );
      for (const path of paths()) {
        const matrix = path.getScreenCTM()!;
        for (const side of ["right", "left"] as const) {
          const end = path
            .getPointAtLength(side === "right" ? 0 : path.getTotalLength())
            .matrixTransform(matrix);
          if (Math.abs(cards[0]![side] - end.x) > 1) continue;
          const distances = cards.map((card) => {
            const middle = card.top + card.height / 2;
            const y = Math.max(frame.top + inset, Math.min(frame.bottom - inset, middle));
            return Math.abs(y - end.y);
          });
          worst = Math.max(worst, Math.min(...distances));
        }
      }
    }
    return worst;
  });
  expect(worst).toBeLessThan(0.75);
}

const pickLit = async (page: Page, name: string) => {
  await list(page, name).locator(".obc:not(.off)").first().click();
  await expect(list(page, name).locator('.obc[aria-pressed="true"]')).toHaveCount(1);
};

for (const { start, columns } of [
  { start: "User", columns: ["User", "Agent", "Peer agents", "App"] },
  { start: "App", columns: ["App", "Agent", "Peer agents", "User"] },
])
  test(`lines stay on their cards, starting from ${start}`, async ({ page }) => {
    await page.setViewportSize({ width: 1900, height: 1100 });
    await page.goto("/observability?range=30d");
    await page.getByRole("button", { name: start, exact: true }).click();
    await expectAttached(page);

    // Nothing is picked: every line is drawn, scrolled away or not.
    for (const name of ["User", "Agent", "App"]) await expectFollows(page, name);
    await list(page, "Agent").evaluate((element) => (element.scrollTop = 1e6));
    await expectAttached(page);

    // Not every pair has peers: take the first agent that has.
    await pickLit(page, columns[0]!);
    const agents = list(page, "Agent").locator(".obc:not(.off)");
    const ids = await agents.locator("b").allTextContents();
    for (const id of ids) {
      await list(page, "Agent").locator(`.obc:has(b[title="${id}"])`).click();
      await expect(page.locator(".obs-hd").nth(2)).toContainText(/Worked with|It worked alone/);
      if ((await list(page, "Peer agents").locator(".obc").count()) > 0) break;
      await list(page, "Agent").locator('[aria-pressed="true"]').click();
    }
    await expectAttached(page);
    await pickLit(page, "Peer agents");
    // The last column is narrowed to what the two agents shared.
    await expect(page.locator(".obs-hd").nth(2)).toContainText("Worked with");
    await expectAttached(page);
    await pickLit(page, columns[3]!);
    await expect(page.locator(".obc.run").first()).toBeVisible();
    const picked = await expectAttached(page);
    expect(picked.toIntents).toBeGreaterThan(0);

    // An open intent lights only its own way.
    await page.locator(".obc.run").first().click();
    const opened = await expectAttached(page);
    expect(opened.lit).toBeGreaterThanOrEqual(3);
    await expect(page.locator(".obc.run:not(.off)")).toHaveCount(1);

    for (const width of [1300, 900]) {
      await page.setViewportSize({ width, height: 900 });
      await expectAttached(page);
    }
  });
