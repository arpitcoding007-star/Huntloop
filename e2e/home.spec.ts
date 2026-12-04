import { expect, test } from "@playwright/test";

/** The home page's demonstrations, driven the way a visitor drives them. */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  /* The scatter is placed on hydration, so this also waits for it. */
  await expect(page.locator(".mess[data-ready]")).toBeVisible();
});

test("the dial opens on a reason and moves to the next one", async ({ page }) => {
  const company = page.getByTestId("dial-company");
  await expect(company).toContainText("Northwind Systems");
  await page.getByRole("button", { name: "Next company with a reason" }).click();
  await expect(company).toContainText("Vertex Labs");
  await page.getByRole("slider", { name: "Example companies" }).press("ArrowRight");
  await expect(company).toContainText("No reason yet");
});

test("the dial turns when dragged", async ({ page }) => {
  const dial = page.getByRole("slider", { name: "Example companies" });
  // In How it works since 5 Dec 2026, below the fold.
  await dial.scrollIntoViewIfNeeded();
  const box = (await dial.boundingBox())!;
  const y = box.y + 40;
  await page.mouse.move(box.x + box.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByTestId("dial-company")).not.toContainText("Northwind");
});

test("one wheel gesture lands on the problem, and one returns", async ({ page, isMobile }) => {
  test.skip(isMobile, "touch screens use the browser's own snapping");
  const top = () => page.locator("#problem").evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 120);
  await expect.poll(top).toBe(56);
  await page.waitForTimeout(800); // the gesture's own lock
  await page.mouse.wheel(0, -120);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.waitForTimeout(800);
  await page.mouse.wheel(0, 120);
  await expect.poll(top).toBe(56);
  await page.waitForTimeout(800);
  await page.mouse.wheel(0, 400);
  await expect.poll(top).toBeLessThan(-100);
});

test("finding the reasons keeps three companies, and goes back", async ({ page }) => {
  await page.getByRole("button", { name: "Find the reasons" }).click();
  await expect(page.locator(".mess").getByText("Hiring finance, 3 days ago")).toBeVisible();
  await page.getByRole("button", { name: "Back to the list" }).click();
  await expect(page.locator(".mess").getByText("Hiring finance, 3 days ago")).toBeHidden();
});

test("each benefit responds", async ({ page }) => {
  const tiles = page.locator("#features");
  /* One benefit is on the stage at a time: pressing its name in the list
     brings it there. A demo plays only under a resting mouse, and a press
     holds it for 6s, so a toggle the test presses is never one autoplay
     already pressed. */
  const pick = (name: string) => tiles.getByRole("list", { name: "What you get" }).getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await pick("Scores you can question");
  await tiles.getByRole("button", { name: "Senior Accountant role" }).click();
  await tiles.getByRole("button", { name: "Series B in October" }).click();
  await expect(tiles.getByRole("img", { name: "Score 41" })).toBeVisible();
  await expect(tiles.getByText("Unknown", { exact: true })).toHaveCount(3);

  await pick("You set the limit");
  await tiles.getByRole("radio", { name: /^Level 2/ }).click();
  await expect(tiles.getByText("Approve the first. Follow-ups then send.")).toBeVisible();

  await pick("It learns your edits");
  await tiles.getByRole("button", { name: "Hope you are well." }).click();
  await expect(tiles.getByText(/drafts drop it/)).toBeVisible();

  await pick("Replies become direction");
  await tiles.getByRole("button", { name: /Gather three replies/ }).click();
  await expect(tiles.getByText("Three replies, one theme.")).toBeVisible();

  await pick("Buyers, by consent");
  const consent = tiles.getByRole("slider");
  await expect(tiles.getByText("Fieldnote")).toHaveCount(0);
  await consent.fill("4");
  await expect(tiles.getByText("Fieldnote")).toBeVisible();
});

test("the loop waits for a person, then closes", async ({ page }) => {
  const loop = page.locator("#how");
  for (let i = 0; i < 6; i++) await loop.getByRole("button", { name: "Next stage" }).click();
  await expect(page.getByTestId("loop-status")).toHaveText("Waiting for you");
  await expect(loop.getByRole("button", { name: "Approve to continue" })).toBeDisabled();
  await loop.getByRole("button", { name: "Accept finding" }).click();
  await expect(loop.getByText("Nothing changes yet")).toBeVisible();
  await loop.getByRole("button", { name: "Activate rule" }).click();
  await expect(page.getByTestId("loop-status")).toHaveText("The loop is closed");
  await loop.getByRole("button", { name: "Start the next round" }).click();
  await expect(page.getByTestId("loop-status")).toHaveText("Round 2, with your rule");
});

test("pricing is on neither the page nor the nav: onboarding comes first", async ({ page }) => {
  await expect(page.locator("#pricing")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pricing" })).toHaveCount(0);
});

test("the dial turns by itself, and the pause button stops it", async ({ page }) => {
  const company = page.getByTestId("dial-company");
  await expect(company).toContainText("Northwind Systems");
  /* It plays only while on screen, and it lives in How it works now. */
  await company.scrollIntoViewIfNeeded();
  /* First autoplay step after the idle wait (6s) and one interval (3.2s). */
  await expect(company).not.toContainText("Northwind Systems", { timeout: 15000 });
  await page.getByRole("button", { name: "Pause the examples" }).click();
  const held = await company.textContent();
  await page.waitForTimeout(7000);
  await expect(company).toHaveText(held!);
  await expect(page.getByRole("button", { name: "Play the examples" })).toHaveAttribute("aria-pressed", "true");
});

test("a benefit plays only while the mouse rests on it", async ({ page }) => {
  const tiles = page.locator("#features");
  const scores = tiles.locator("article").first();
  await scores.scrollIntoViewIfNeeded();
  /* On a phone the benefits take turns by themselves; hold them on this one. */
  const pause = tiles.getByRole("button", { name: "Pause the benefits" });
  if (await pause.isVisible()) await pause.click();
  /* On screen but untouched: it holds still. */
  await page.waitForTimeout(3000);
  await expect(scores.getByRole("img", { name: "Score 92" })).toBeVisible();
  /* A resting mouse steps it after half a second, then every 2s. */
  await scores.locator(".ew").hover();
  await expect(scores.getByRole("img", { name: "Score 71" })).toBeVisible({ timeout: 1500 });
  /* Leaving stops it. */
  await page.mouse.move(0, 0);
  const held = await scores.getByRole("img").first().getAttribute("aria-label");
  await page.waitForTimeout(3000);
  await expect(scores.getByRole("img").first()).toHaveAttribute("aria-label", held!);
});

test("the loop walks itself to the approval and never approves", async ({ page }) => {
  const loop = page.locator("#how");
  await loop.locator(".bx").scrollIntoViewIfNeeded();
  const stage = loop.getByTestId("loop-stage");
  await expect(stage).toHaveText("Discover");
  /* Discover's own clock (7s) runs only while the section is on screen. */
  await expect(stage).toHaveText("Research", { timeout: 10000 });
  await loop.getByRole("button", { name: "Pause the loop" }).click();
  await page.waitForTimeout(4500);
  await expect(stage).toHaveText("Research");
  await expect(loop.getByRole("button", { name: "Play the loop" })).toHaveAttribute("aria-pressed", "true");
});

test("the loop follows the site theme", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const ink = await page.locator("#how h2").evaluate((el) => {
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g)!.map(Number);
      return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
    });
    /* Dark text on a light page, light text on a dark one. */
    if (scheme === "light") expect(ink).toBeLessThan(0.4);
    else expect(ink).toBeGreaterThan(0.6);
  }
});

test("the companies sort themselves when the section comes into view", async ({ page }) => {
  await page.locator("#problem").scrollIntoViewIfNeeded();
  await expect(page.locator(".mess").getByText("Hiring finance, 3 days ago")).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("button", { name: "Back to the list" })).toBeVisible();
});

test("a nav link lands its section under the header, and the logo goes back to the top", async ({ page, isMobile }) => {
  test.skip(isMobile, "the section links are in the menu on phones");
  await page.locator("header").getByRole("link", { name: "FAQ" }).click();
  await expect.poll(() => page.locator("#faq").evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(56);
  await page.getByRole("link", { name: "Huntloop, back to the top" }).first().click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("the questions can be searched and filtered by topic", async ({ page }) => {
  const help = page.locator("#faq");
  await help.getByRole("searchbox").fill("unsubscribe link");
  await expect(help.getByText("one-click unsubscribe link")).toBeVisible();
  await help.getByRole("searchbox").fill("zzzz");
  await expect(help.getByText("No answers match")).toBeVisible();
  await help.getByRole("searchbox").fill("");
  await help.getByRole("button", { name: "Teams" }).click();
  await expect(help.getByRole("heading", { name: "Teams" })).toBeVisible();
  await expect(help.getByRole("heading", { name: "Exchange" })).toHaveCount(0);
});

test("nothing overflows sideways", async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

for (const width of [360, 800, 1280])
  test(`section links and sign-in are reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const menu = page.getByRole("button", { name: "Open menu" });
    if (await menu.isVisible()) await menu.click();
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "FAQ" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Sign in" })).toBeVisible();
  });
