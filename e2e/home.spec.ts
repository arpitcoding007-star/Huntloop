import { expect, test } from "@playwright/test";

/** The home page's demonstrations, driven the way a visitor drives them. */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  /* The scatter is placed on hydration, so this also waits for it. */
  await expect(page.locator(".mess[data-ready]")).toBeVisible();
});

test("each differentiator responds", async ({ page }) => {
  const tiles = page.locator("#features");
  /* One benefit is on the stage at a time: pressing its name in the list
     brings it there. A demo plays only under a resting mouse, and a press
     holds it for 6s, so a toggle the test presses is never one autoplay
     already pressed. */
  /* Reduced motion: a pick jumps instead of gliding, and nothing plays by
     itself, so the stage cannot move on under a click. With motion, a click
     that lands mid-glide hits the next benefit. */
  await page.emulateMedia({ reducedMotion: "reduce" });
  const pick = async (name: string) => {
    await tiles.getByRole("list", { name: "What you get" }).getByRole("button", { name: new RegExp(`^${name}`) }).click();
    await expect(tiles.locator(".fxp.on")).toHaveAttribute("aria-label", name);
  };
  await pick("Scores you can question");
  await tiles.getByRole("button", { name: "Senior Accountant role" }).click();
  await tiles.getByRole("button", { name: "Series B in October" }).click();
  await expect(tiles.getByRole("img", { name: "Score 41" })).toBeVisible();
  await expect(tiles.getByText("Unknown", { exact: true })).toHaveCount(3);

  await pick("Nothing goes out without you");
  await tiles.getByRole("radio", { name: /^Level 2/ }).click();
  await expect(tiles.getByText("Approve the first. Follow-ups then send.")).toBeVisible();

  await pick("It remembers your business");
  await tiles.getByRole("radio", { name: "Nothing" }).click();
  await expect(tiles.getByText("No memory. A plain draft from the evidence alone.")).toBeVisible();
  await expect(tiles.getByText("Not used")).toHaveCount(3);

  await pick("Replies become direction");
  await tiles.getByRole("button", { name: /Gather three replies/ }).click();
  await expect(tiles.getByText("Three replies, one theme.")).toBeVisible();

  await pick("Learning it can prove");
  await tiles.getByRole("radio", { name: "A writing habit" }).click();
  await expect(tiles.getByText("Switched off by itself", { exact: true })).toBeVisible();
});

test("the loop waits for a person, then closes", async ({ page }) => {
  const loop = page.locator("#how");
  /* No bar: a card is pressed to open it. */
  await loop.getByRole("button", { name: "Show Learn, stage 7 of 7" }).click();
  await expect(page.getByTestId("loop-status")).toHaveText("Waiting for you");
  await loop.getByRole("button", { name: "Accept finding" }).click();
  await expect(loop.getByText("Nothing changes yet")).toBeVisible();
  await loop.getByRole("button", { name: "Activate rule" }).click();
  await expect(page.getByTestId("loop-status")).toHaveText("The loop is closed");
  /* The next round starts by itself once nobody is holding the loop. */
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("loop-status")).toHaveText("Round 2, with your rule", { timeout: 15000 });
});

test("pricing is on neither the page nor the nav: onboarding comes first", async ({ page }) => {
  await expect(page.locator("#pricing")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pricing" })).toHaveCount(0);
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
  /* Dark by default; the theme is the page's, not the device's. */
  for (const scheme of ["light", "dark"] as const) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), scheme);
    await page.waitForTimeout(400); // the colour transition
    const ink = await page.locator("#how h2").evaluate((el) => {
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g)!.map(Number);
      return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
    });
    /* Dark text on a light page, light text on a dark one. */
    if (scheme === "light") expect(ink).toBeLessThan(0.4);
    else expect(ink).toBeGreaterThan(0.6);
  }
});

test("the companies sort themselves in a loop while the section is on screen", async ({ page }) => {
  const reason = page.locator(".mess").getByText("Hiring finance, 3 days ago");
  await page.locator("#problem").scrollIntoViewIfNeeded();
  /* The list, a sweep, then the three with a reason; then round again. */
  await expect(page.locator(".mess-cap p")).toContainText("match the search");
  await expect(reason).toBeVisible({ timeout: 8000 });
  await expect(page.locator(".mess-cap p")).toContainText("Three have one");
  await expect(reason).toBeHidden({ timeout: 8000 });
  await expect(page.getByRole("button", { name: /Find the reasons|Back to the list/ })).toHaveCount(0);
  /* Readers get the outcome as one sentence rather than the moving list. */
  await expect(page.locator("#problem .sr-only")).toContainText("Northwind Systems, Hiring finance, 3 days ago");
});

test("with reduced motion the companies stay sorted", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.locator("#problem").scrollIntoViewIfNeeded();
  await expect(page.locator(".mess").getByText("Hiring finance, 3 days ago")).toBeVisible();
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

test("each audience tab shows its own page, by mouse and by keys", async ({ page }) => {
  const forWhom = page.locator("#for");
  const tabs = forWhom.getByRole("tab");
  await expect(tabs).toHaveCount(4);
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await expect(forWhom.getByRole("tabpanel").getByRole("link", { name: /agenc/i })).toBeVisible();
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

test("the site is dark until a visitor picks light", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
