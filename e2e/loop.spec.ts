import { expect, test } from "@playwright/test";

/**
 * Loop, the mascot (design/loop/README.md), in the demo workspace.
 *
 * What matters to a person: Loop is in the corner, the five choices in
 * Settings → You change it everywhere, Hidden leaves nothing behind, and the
 * choice is still there after a reload. The home page has no Loop (the owner
 * kept it inside the product).
 */

const ORG = "demo";
const corner = (page: import("@playwright/test").Page) => page.getByRole("button", { name: /^Loop: / });

test.describe("Loop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("sits in the workspace corner and opens help for the page", async ({ page }) => {
    await page.goto(`/${ORG}/dashboard`);
    await expect(corner(page)).toBeVisible();
    await corner(page).click();
    await expect(page.getByRole("button", { name: "Close help" })).toBeVisible();
  });

  test("offers five choices, and Hidden removes Loop everywhere until shown again", async ({ page }) => {
    await page.goto(`/${ORG}/settings/you#loop`);
    for (const name of ["Full motion", "Reduced motion", "Paused", "Static", "Hidden"]) {
      await expect(page.getByRole("radio", { name, exact: true })).toBeVisible();
    }

    await page.getByRole("radio", { name: "Hidden", exact: true }).check();
    await expect(corner(page)).toHaveCount(0);

    await page.goto(`/${ORG}/dashboard`);
    await expect(page.getByText(/demo|fixture|sample/i).filter({ visible: true }).first()).toBeVisible();
    await expect(corner(page)).toHaveCount(0);
    await expect(page.locator(".hl-loop")).toHaveCount(0);

    await page.goto(`/${ORG}/settings/you#loop`);
    await expect(page.getByRole("radio", { name: "Hidden", exact: true })).toBeChecked();
    await page.getByRole("radio", { name: "Static", exact: true }).check();
    await page.goto(`/${ORG}/dashboard`);
    await expect(corner(page)).toBeVisible();
  });

  test("is not on the home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.locator(".hl-loop")).toHaveCount(0);
  });
});
