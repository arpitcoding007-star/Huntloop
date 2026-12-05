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
