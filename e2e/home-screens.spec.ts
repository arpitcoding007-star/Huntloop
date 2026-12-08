import { expect, test } from "@playwright/test";

/**
 * The home page's screens (apps/web/app/(marketing)/_home-v2/). The hero is
 * the loop (LoopHero.tsx), which replaced the self-playing tour on 9 Dec
 * 2026; every screen fits under the header and the scroll snaps between them.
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

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
] as const)
  test(`every section below the hero fits one screen at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    /* Each section is one screen under the header. */
    const sizes = await page.locator(".hm main > section").evaluateAll((els) =>
      els.map((e) => ({
        h: e.getBoundingClientRect().height,
        gap: parseFloat(getComputedStyle(e).marginTop),
        inner: (e.firstElementChild as HTMLElement).scrollHeight,
      })),
    );
    const screen = height - 56;
    for (const { h, gap } of sizes) expect(Math.round(h + gap)).toBe(screen);
    /* And nothing inside runs past it. */
    for (const { h, inner } of sizes) expect(inner).toBeLessThanOrEqual(Math.ceil(h));
  });
