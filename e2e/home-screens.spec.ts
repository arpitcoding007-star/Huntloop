import { expect, test } from "@playwright/test";

/**
 * The home page's screens (apps/web/app/(marketing)/_home-v2/). The hero is
 * the loop (LoopHero.tsx), which replaced the self-playing tour on 9 Dec
 * 2026. The hero fills the first screen; the sections below it are as tall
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
  const over = await hero.locator(".lp-box").evaluate((el) => el.getBoundingClientRect().right - innerWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test("reduced motion shows the loop still: no pulses ride", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(1500);
  const names = await page.locator("#top .lp-pulse").evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  for (const n of names) expect(n).toBe("none");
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
