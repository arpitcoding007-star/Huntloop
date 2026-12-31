import { expect, test } from "@playwright/test";

/**
 * The home page's screens (apps/web/app/(marketing)/_home-v2/), as drawn in
 * design/calm/mock/4: one sentence, one lead with its message, then a piece
 * of the product per section. The page scrolls normally (no snapping).
 */

test("the first screen says what it is, with an example that is only a picture", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("#top");
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Know who needs you before you reach out.");
  const example = hero.getByRole("figure");
  await expect(example.getByText("Halden Health")).toBeVisible();
  await expect(example.getByText("Worth a short call?")).toBeVisible();
  await expect(example.getByRole("button")).toHaveCount(0);
  await expect(page.getByText("Example companies, names and messages.")).toBeVisible();
});

test("what was seen, what was worked out and what is unknown are told apart", async ({ page }) => {
  await page.goto("/");
  const proof = page.locator("#proof");
  for (const kind of ["Fact, company blog", "Inference", "Unknown"]) await expect(proof.getByText(kind, { exact: true })).toBeVisible();
});

test("the loop's picture keeps inside the frame under the hero", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones get the loop as a column");
  await page.setViewportSize({ width: 1280, height: 680 });
  await page.goto("/");
  const over = await page.locator("#how .lp-box").evaluate((el) => el.getBoundingClientRect().right - innerWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test("reduced motion shows the loop still: no pulses ride", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(1500);
  const names = await page.locator("#how .lp-pulse").evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  for (const n of names) expect(n).toBe("none");
});

test("why trust it: memory says who wrote each note, and a change is tested against a held-back group", async ({ page }) => {
  await page.goto("/");
  const trust = page.locator("#trust");
  await trust.scrollIntoViewIfNeeded();
  await expect(trust.getByText("Written by you").first()).toBeVisible();
  await expect(trust.getByText("Concluded by Huntloop")).toBeVisible();
  await expect(trust.getByText("Held back", { exact: true })).toBeVisible();
  /* The bars have grown to their values once the section has been seen. */
  await expect
    .poll(() => trust.locator(".tr-bar.tr-on i").evaluate((el) => el.getBoundingClientRect().width / (el.parentElement as HTMLElement).getBoundingClientRect().width))
    .toBeGreaterThan(0.9);
});

test("the page scrolls normally: nothing snaps", async ({ page }) => {
  await page.goto("/");
  const types = await page.evaluate(() => [document.documentElement, document.body].map((e) => getComputedStyle(e).scrollSnapType));
  for (const t of types) expect(t).toBe("none");
});

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
  [390, 844],
] as const)
  test(`no section below the hero is padded out to a screen at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    /* Each section is its content plus its padding, nothing more. */
    const slack = await page.locator(".hm main > section:not(:first-child)").evaluateAll((els) =>
      els.map((e) => {
        const cs = getComputedStyle(e);
        const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        return Math.round(e.getBoundingClientRect().height - pad - (e.firstElementChild as HTMLElement).getBoundingClientRect().height);
      }),
    );
    for (const s of slack) expect(s).toBeLessThanOrEqual(1);
  });
