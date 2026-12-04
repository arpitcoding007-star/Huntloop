import { expect, test } from "@playwright/test";

/**
 * The hero particle engine (design/hero-particles/PLAN.md §12, phase 5).
 *
 * The canvas states its own condition in `data-state` (loading, running,
 * paused, static), `data-mode` (full, reduced) and `data-renderer`, so these
 * specs read the engine's state rather than guessing from pixels.
 */

const canvas = (page: import("@playwright/test").Page) => page.getByTestId("hero-particles");

test("the cloud runs behind the hero and never takes focus or clicks", async ({ page }) => {
  await page.goto("/");
  const c = canvas(page);
  await expect(c).toHaveAttribute("aria-hidden", "true");
  await expect(c).toHaveAttribute("data-state", "running", { timeout: 15_000 });
  await expect(page.locator("section.hz")).toHaveAttribute("data-particles", "on");
  expect(await c.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  expect(await c.evaluate((el) => el.tabIndex)).toBe(-1);
  // The headline stays the hero: the call to action is still the thing you click.
  await expect(page.locator(".hzt .btn").first()).toBeVisible();
  // It names the picture on screen.
  await expect(page.locator(".hzp-cap")).toContainText(/0[1-7] · [A-Z]/);
});

test("it pauses when the hero is scrolled away and resumes on return", async ({ page }) => {
  await page.goto("/");
  const c = canvas(page);
  await expect(c).toHaveAttribute("data-state", "running", { timeout: 15_000 });
  // Let the slow-device check decide first: a machine that cannot keep up
  // (a software GPU under a loaded test run) shows one still picture, and a
  // still picture has nothing to pause.
  await page.waitForTimeout(1500);
  test.skip((await c.getAttribute("data-state")) === "static", "this device went static after its first second");
  await page.locator("#faq").scrollIntoViewIfNeeded();
  await expect(c).toHaveAttribute("data-state", "paused");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(c).toHaveAttribute("data-state", "running");
});

test("reduced motion shows still pictures", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const c = canvas(page);
  await expect(c).toHaveAttribute("data-mode", "reduced", { timeout: 15_000 });
  await expect(c).toHaveAttribute("data-state", "running", { timeout: 15_000 });
});

test("before the engine runs, a still dot field stands in", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".hzp-static")).toBeVisible();
  expect(await page.locator(".hzp-static").evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("radial-gradient");
  await context.close();
});

/*
 * Performance on a throttled phone. Not "no long tasks on the page": the same
 * scroll with the engine stopped shows long tasks of 50–170ms from the other
 * scroll-driven sections (measured 5 Dec 2026), so a page-wide count cannot
 * tell the engine apart. The engine times its own frames instead, and its
 * worst frame must stay a small share of the 16ms budget even at 4× CPU.
 */
test("on a throttled phone, the engine's own frames stay short while the page scrolls", async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== "chromium" || !isMobile, "CPU throttling is a Chromium DevTools feature; the phone profile is the one that matters");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto("/");
  const c = canvas(page);
  await expect(c).toHaveAttribute("data-state", /running|static/, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  const worst: number[] = [];
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(250);
    worst.push(await c.evaluate((el) => (el as HTMLCanvasElement & { particles?: { stats(): { cpuMax: number } } }).particles?.stats().cpuMax ?? -1));
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  // A device too slow to animate stops after its first second and shows one
  // still picture: then the engine does no work at all while the page scrolls.
  if ((await c.getAttribute("data-state")) === "static") {
    test.info().annotations.push({ type: "note", description: "the engine went static on this device; no frames ran during the scroll" });
    return;
  }
  expect(Math.max(...worst), `engine ms per frame: ${worst.map((v) => v.toFixed(1)).join(", ")}`).toBeLessThan(8);
});
