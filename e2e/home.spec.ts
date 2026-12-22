import { expect, test } from "@playwright/test";

/** The home page (design/mockups/landing/PLAN.md), read the way a visitor reads it. */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the funnel narrows the market to the few with a reason", async ({ page }) => {
  const funnel = page.locator("#problem");
  for (const n of ["1,000", "80", "6"]) await expect(funnel.getByText(n, { exact: true })).toBeAttached();
  /* The dots are decoration: the numbers and captions carry the meaning. */
  await expect(funnel.locator(".fn-dots, .fn-six").first()).toHaveAttribute("aria-hidden", "true");
});

test("the six picks each have their own kind of reason, and answer all three whys", async ({ page }) => {
  const reasons = page.locator("#reasons");
  const tabs = reasons.getByRole("tab");
  await expect(tabs).toHaveCount(6);
  const kinds = await reasons.locator(".rs-k").allInnerTexts();
  expect(new Set(kinds).size).toBe(6);

  const height = () => reasons.evaluate((el) => (el as HTMLElement).offsetHeight);
  const before = await height();
  for (let i = 0; i < 6; i++) {
    await tabs.nth(i).click();
    const panel = reasons.getByRole("tabpanel"); // the others are hidden, so there is one
    await expect(panel).toHaveCount(1);
    for (const q of ["Why this company", "Why now", "Why this person"]) await expect(panel.getByText(q, { exact: true })).toBeVisible();
    /* Facts, the conclusion drawn from them, and what is not known: three kinds, never blurred. */
    await expect(panel.getByText("Fact", { exact: true })).toHaveCount(3);
    await expect(panel.getByText("Inference", { exact: true })).toHaveCount(1);
    await expect(panel.getByText("Unknown", { exact: true })).toHaveCount(1);
  }
  /* Choosing another company never moves the page under it. */
  expect(await height()).toBe(before);
  await expect(reasons.getByText("The companies, people and sources are invented.")).toBeVisible();
});

test("the arrow keys move between the six picks", async ({ page }) => {
  const tabs = page.locator("#reasons").getByRole("tab");
  await tabs.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tabs.nth(5)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(tabs.first()).toBeFocused();
});

test("each use-case page works one example through, with its own kind of reason", async ({ page }) => {
  const kinds = new Set<string>();
  for (const slug of ["founder-led-sales", "outbound-teams", "agencies", "account-based"]) {
    await page.goto(`/for/${slug}`);
    const example = page.locator("#example");
    await expect(example.getByText("Why this person", { exact: true })).toBeVisible();
    await expect(example.getByText("The company, the person and the sources are invented.")).toBeVisible();
    kinds.add(await example.locator(".pk-what").innerText());
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(kinds.size).toBe(4);
});

test("How it works shows the loop: six forward stages, the learning engine and both tags", async ({ page }) => {
  const loop = page.locator("#how");
  /* The diagram on a wide screen, the column on a phone: one of them shows. */
  const stages = loop.getByRole("list", { name: "Forward stages" }).getByRole("listitem").filter({ visible: true });
  await expect(stages).toHaveCount(6);
  for (const name of ["Discover", "Research", "Qualify", "Find people", "Reach out", "Track"])
    await expect(stages.getByText(name, { exact: true })).toBeVisible();
  await expect(loop.getByText("Learning engine", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(loop.getByText("Outcomes in", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(loop.getByText(/^Better decisions out/).filter({ visible: true })).toBeVisible();
  await expect(loop.getByText("Tallis Group").filter({ visible: true })).toBeVisible();
  /* Every number on the loop is an example, and the page says so. */
  await expect(loop.getByText("An example workspace. The names and numbers are illustrative.")).toBeVisible();
});

test("everything Huntloop does is listed in six groups", async ({ page }) => {
  const all = page.locator("#features");
  await expect(all.getByRole("heading", { level: 3 })).toHaveText(["Find", "Prove", "Reach", "Work", "Learn", "Trust"]);
  /* What is not switched on says so, in the one place that names it. */
  await expect(all.getByText(/exchange/i)).toHaveCount(0);
  await expect(page.locator("#connects").getByRole("listitem").filter({ hasText: /^Exchange/ })).toContainText("Preview, switched off");
});

test("the draft's buttons are a picture: nothing in it takes focus", async ({ page }) => {
  const draft = page.locator("#approve figure");
  await expect(draft.getByText("Approve and send")).toBeVisible();
  await expect(draft.getByRole("button")).toHaveCount(0);
  expect(await draft.locator("a, button, input, [tabindex]").count()).toBe(0);
});

test("there are no step numbers on the page", async ({ page }) => {
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/(^|\s)0[1-9](\s|$)/m);
});

test("pricing is on neither the page nor the nav: onboarding comes first", async ({ page }) => {
  await expect(page.locator("#pricing")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pricing" })).toHaveCount(0);
});

test("the hero follows the site theme", async ({ page }) => {
  /* Dark by default; the theme is the page's, not the device's. */
  for (const scheme of ["light", "dark"] as const) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), scheme);
    await page.waitForTimeout(400); // the colour transition
    const ink = await page.locator("#top h1").evaluate((el) => {
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g)!.map(Number);
      return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
    });
    /* Dark text on a light page, light text on a dark one. */
    if (scheme === "light") expect(ink).toBeLessThan(0.4);
    else expect(ink).toBeGreaterThan(0.6);
  }
});

test("the hero and the loop are drawn at their final size, so nothing moves once scripts load", async ({ browser, isMobile }) => {
  test.skip(isMobile, "phones stack the pictures and zoom nothing");
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const page = await context.newPage();
    /* The page as painted before any of its files run: only its inline scripts. */
    let hold = true;
    await page.route("**/_next/static/**/*.js*", (route) => (hold ? route.abort() : route.continue()));
    await page.goto("/");
    const top = () => page.locator("#problem").evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    await page.evaluate(() => document.fonts.ready);
    const painted = await top();
    hold = false;
    await page.reload({ waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    expect(Math.abs((await top()) - painted), `${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(2);
    await context.close();
  }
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

test("the funnel's motion lands each of the six on its dot", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#problem").scrollIntoViewIfNeeded();
  /* Where a flyer ends must be where a dot of the last column sits. */
  await expect(page.locator("#problem .fn-fly")).toHaveCount(6);
  const off = await page.locator("#problem .fn-wrap").evaluate((wrap) => {
    const fly = [...wrap.querySelectorAll<HTMLElement>(".fn-fly")];
    const six = [...wrap.querySelectorAll<HTMLElement>(".fn-six i")];
    return Math.max(
      ...fly.map((f, i) => {
        const d = six[i]!;
        return Math.hypot(parseFloat(f.style.getPropertyValue("--x1")) - (d.offsetLeft + d.offsetWidth / 2), parseFloat(f.style.getPropertyValue("--y1")) - (d.offsetTop + d.offsetHeight / 2));
      }),
    );
  });
  expect(off, isMobile ? "phone" : "desktop").toBeLessThanOrEqual(1);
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
    await expect(header.getByRole("link", { name: "Who it's for" })).toHaveAttribute("href", "/for");
    await expect(header.getByRole("link", { name: "How it works" })).toHaveAttribute("href", "#how");
  });

test("the site is dark until a visitor picks light", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
