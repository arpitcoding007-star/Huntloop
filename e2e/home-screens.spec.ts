import { expect, test } from "@playwright/test";

/**
 * The home page's screens (apps/web/app/(marketing)/_home-v2/). The hero is
 * the catch (CatchHero.tsx, 10 Dec 2026): one lead caught, written, approved
 * and answered. The loop (LoopHero.tsx), the hero from 9 Dec, is now the
 * "How it works" section under it. The hero fills the first screen; the sections below it are as tall
 * as what they hold, and the page scrolls normally (no snapping).
 */

test("the hero fits a short laptop screen", async ({ page, isMobile }) => {
  test.skip(isMobile, "the phone layout is checked by the section-fit test");
  await page.setViewportSize({ width: 1280, height: 680 });
  await page.goto("/");
  const hero = page.locator("#top");
  const fit = await hero.evaluate((el) => (el.firstElementChild as HTMLElement).scrollHeight - el.getBoundingClientRect().height);
  expect(fit).toBeLessThanOrEqual(1);
  /* And the picture keeps inside the frame. */
  const over = await hero.locator(".ch-stage").evaluate((el) => el.getBoundingClientRect().right - innerWidth);
  expect(over).toBeLessThanOrEqual(0);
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

test("reduced motion shows the hero's whole story, still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(1500);
  const stage = page.locator("#top .ch-stage");
  await expect(stage).not.toHaveAttribute("data-run");
  await expect(stage.locator(".ch-typed")).toContainText("Worth a short call?");
  await expect(stage.locator(".ch-reply")).toBeVisible();
  await expect(stage.locator(".ch-ok-b")).toBeVisible();
});

test("the hero's story plays while it is on screen", async ({ page }) => {
  await page.goto("/");
  const stage = page.locator("#top .ch-stage");
  await expect(stage).toHaveAttribute("data-run", "");
  /* The card lands and the fit counts up to 92. */
  await expect(stage.locator("[data-ss-n]")).toHaveText("92", { timeout: 8000 });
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
