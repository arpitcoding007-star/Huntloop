import { expect, test } from "@playwright/test";

/** The home page's demonstrations, driven the way a visitor drives them. */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  /* The tour's tabs are placed on hydration, so this also waits for it. */
  await expect(page.locator(".tabs[data-ready]")).toHaveCount(1);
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

test("the benefit on stage plays by itself, and the pause holds it", async ({ page }) => {
  const tiles = page.locator("#features");
  const scores = tiles.locator("article").first();
  await scores.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  /* On stage and untouched: it steps by itself (owner, 6 Dec 2026). */
  await expect(scores.getByRole("img", { name: "Score 71" })).toBeVisible({ timeout: 7000 });
  /* The pause holds the benefits and the example on stage. */
  await tiles.getByRole("button", { name: "Pause the benefits" }).click();
  await page.mouse.move(0, 0);
  const held = await scores.getByRole("img").first().getAttribute("aria-label");
  await page.waitForTimeout(3500);
  await expect(scores.getByRole("img").first()).toHaveAttribute("aria-label", held!);
});

test("the loop walks itself to the approval and never approves", async ({ page }) => {
  const loop = page.locator("#how");
  await loop.locator(".bx").scrollIntoViewIfNeeded();
  const stage = loop.getByTestId("loop-stage");
  await expect(stage).toHaveText("Discover");
  /* Discover's own clock (4.8s) runs only while the section is on screen. */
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

test("the list is read row by row while the section is on screen, round after round", async ({ page }) => {
  await page.locator("#problem").scrollIntoViewIfNeeded();
  const found = page.locator(".sv-kept li").first();
  /* The scan reaches Northwind and it moves to the found column; the
     round ends, and it starts again from the unread list. */
  await expect(found).toHaveAttribute("data-on", "", { timeout: 4000 });
  await expect(found).toContainText("Hiring its first finance lead");
  await expect(page.locator(".sv-kept .sv-head")).toContainText("28 of 28 read", { timeout: 6000 });
  await expect(found).not.toHaveAttribute("data-on", "", { timeout: 8000 });
  /* Readers get the outcome as one sentence rather than the moving list. */
  await expect(page.locator("#problem .sr-only")).toContainText("Northwind Systems, hiring its first finance lead");
});

test("a lit company's dot keeps its whole halo, and the rows have no rules", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#problem").scrollIntoViewIfNeeded();
  const hit = page.locator('.sv-grid li[data-s="hit"]').first();
  await expect(hit).toBeVisible();
  /* The row clips, and the dot sat on its edge: the 4px halo was cut (owner, 7 Dec 2026). */
  const { room, rule } = await hit.evaluate((li) => ({
    room: li.querySelector("i")!.getBoundingClientRect().left - li.getBoundingClientRect().left,
    rule: getComputedStyle(li).borderBottomWidth,
  }));
  expect(room).toBeGreaterThanOrEqual(4);
  expect(rule).toBe("0px");
});

test("with reduced motion the list shows the finished read", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.locator("#problem").scrollIntoViewIfNeeded();
  await expect(page.locator(".sv-kept li[data-on]")).toHaveCount(3);
  await expect(page.locator(".sv-kept .sv-head")).toContainText("28 of 28 read");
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
