import { expect, test } from "@playwright/test";

/**
 * The home hero's product tour (apps/web/app/(marketing)/_home-v2/
 * ProductTour.tsx): three tabs drive a self-playing tour of the workspace,
 * and the draft it ends on waits for a person. It replaced the particle
 * cloud on 6 Dec 2026.
 */

const tabs = (page: import("@playwright/test").Page) => page.getByRole("tablist", { name: "See Huntloop work" });

test("the tour plays by itself and a tab jumps to its scene", async ({ page }) => {
  await page.goto("/");
  const list = tabs(page);
  await expect(list.getByRole("tab", { name: "Needs you" })).toHaveAttribute("aria-selected", "true");
  /* The first scene is about 4.5s long; then Evidence starts by itself. */
  await expect(list.getByRole("tab", { name: "Evidence" })).toHaveAttribute("aria-selected", "true", { timeout: 10_000 });
  await list.getByRole("tab", { name: "Outreach" }).click();
  await expect(list.getByRole("tab", { name: "Outreach" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".t-win .t-wait")).toHaveText("Waiting for you");
});

test("the draft is approved by a person, never sent by the tour", async ({ page }) => {
  await page.goto("/");
  await tabs(page).getByRole("tab", { name: "Outreach" }).click();
  /* Long enough for the scene to reach its end: Approve, then the reply. */
  await expect(page.locator(".t-win .toast")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".t-win")).not.toContainText("Sent");
  await expect(page.locator(".t-win .t-wait")).toHaveText("Waiting for you");
});

test("what the cursor reaches lights up once it is there, not as it sets off", async ({ page }) => {
  await page.goto("/");
  /* Sample in the page, so the moment the row lights up and where the cursor
     is at that moment come from the same frame. */
  const drift = await page.evaluate(async () => {
    const cur = document.querySelector<HTMLElement>(".t-win .cur")!;
    const at = () => {
      const r = cur.getBoundingClientRect();
      return { x: r.x, y: r.y };
    };
    const lit = () => document.querySelector(".t-win .rows li.sel") && document.querySelectorAll(".t-win .rows li").length === 3;
    const t0 = performance.now();
    while (!lit() && performance.now() - t0 < 10_000) await new Promise((r) => requestAnimationFrame(r));
    const then = at();
    await new Promise((r) => setTimeout(r, 300));
    const later = at();
    return Math.hypot(later.x - then.x, later.y - then.y);
  });
  /* Lit as the glide began, the cursor went on travelling ~200px after. */
  expect(drift).toBeLessThan(2);
});

test("the opened score fits the window on a short laptop screen", async ({ page, isMobile }) => {
  test.skip(isMobile, "the phone layout is checked by the section-fit test");
  await page.setViewportSize({ width: 1280, height: 680 });
  await page.goto("/");
  await tabs(page).getByRole("tab", { name: "Evidence" }).click();
  const why = page.locator(".t-win .why");
  await expect(why.locator(".unk")).toBeVisible({ timeout: 5_000 });
  /* Cut off at the bottom before: the window took only what was left under the words. */
  const fit = await why.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(fit).toBeLessThanOrEqual(1);
  const heroBottom = await page.locator(".hzd").evaluate((el) => el.getBoundingClientRect().bottom);
  expect(heroBottom).toBeLessThanOrEqual(681);
});

test("pause holds the scene", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pause the tour" }).click();
  await page.waitForTimeout(6000);
  await expect(tabs(page).getByRole("tab", { name: "Needs you" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Play the tour" })).toBeVisible();
});

test("reduced motion shows each scene finished and leaves the tabs to the visitor", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".t-win .rows li")).toHaveCount(3);
  await page.waitForTimeout(6000);
  await expect(tabs(page).getByRole("tab", { name: "Needs you" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Pause the tour" })).toHaveCount(0);
});

test("every section below the hero fits one screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const heights = await page.locator(".hm main > section").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  const screen = 800 - 56;
  for (const h of heights) expect(Math.round(h)).toBe(screen);
});
