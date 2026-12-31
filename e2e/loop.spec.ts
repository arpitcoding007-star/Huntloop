import { expect, test } from "@playwright/test";

/**
 * Loop, the mascot (design/loop/README.md), in the demo workspace.
 *
 * What matters to a person: Loop is in the assistant with help for the page,
 * the five choices in Settings → You change it everywhere, Hidden leaves
 * nothing behind, and the choice is still there after a reload. The home page has no Loop (the owner
 * kept it inside the product).
 */

const ORG = "demo";
type Page = import("@playwright/test").Page;
const panel = (page: Page) => page.getByRole("complementary", { name: "Assistant" });
const loop = (page: Page) => panel(page).locator(".hl-loop");
const openAssistant = async (page: Page) => {
  /* It opens by itself where it was left open, and then covers its button: look before each press. */
  await expect(async () => {
    if (await panel(page).isVisible()) return;
    await page.getByRole("button", { name: /^AI Assistant/ }).click({ timeout: 1000 });
    await expect(panel(page)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
};

const openHelp = async (page: Page) => {
  await panel(page).getByRole("button", { name: "Conversations and help" }).click();
  await page.getByRole("menuitem", { name: "Help with this page" }).click();
};

test.describe("Loop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("is in the assistant, with help for the page, and nowhere else on it", async ({ page }) => {
    await page.goto(`/${ORG}/dashboard`);
    await expect(page.locator(".hl-loop")).toHaveCount(0);
    await openAssistant(page);
    await expect(loop(page)).toBeVisible();
    await openHelp(page);
    await expect(panel(page).getByRole("region", { name: "Help for Today" })).toBeVisible();
  });

  test("offers five choices, and Hidden removes Loop everywhere until shown again", async ({ page }) => {
    await page.goto(`/${ORG}/settings/you#loop`);
    for (const name of ["Full motion", "Reduced motion", "Paused", "Static", "Hidden"]) {
      await expect(page.getByRole("radio", { name, exact: true })).toBeVisible();
    }

    await page.getByRole("radio", { name: "Hidden", exact: true }).check();
    await expect(page.locator(".hl-loop")).toHaveCount(0);

    await page.goto(`/${ORG}/dashboard`);
    await expect(page.getByText(/demo|fixture|sample/i).filter({ visible: true }).first()).toBeVisible();
    await openAssistant(page);
    await expect(panel(page).getByRole("heading", { name: "What would help?" })).toBeVisible();
    await expect(page.locator(".hl-loop")).toHaveCount(0);

    await page.goto(`/${ORG}/settings/you#loop`);
    await expect(page.getByRole("radio", { name: "Hidden", exact: true })).toBeChecked();
    await page.getByRole("radio", { name: "Static", exact: true }).check();
    await page.goto(`/${ORG}/dashboard`);
    await openAssistant(page);
    await expect(loop(page)).toBeVisible();
  });

  test("is not on the home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.locator(".hl-loop")).toHaveCount(0);
  });
});
