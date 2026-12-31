import { expect, test } from "@playwright/test";

/**
 * The home page's screens (apps/web/app/(marketing)/_home-v2/), as drawn in
 * design/calm/mock/4: one sentence, one lead with its message, then a piece
 * of the product per section. The page scrolls normally (no snapping).
 */

test("the first screen says what it is, with an example that is only a picture", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hero = page.locator("#top");
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Know who needs you before you reach out.");
  /* With reduced motion the whole path is drawn at once, and there is nothing to pause. */
  const card = hero.locator(".hs-card");
  await expect(card.locator(".hs-head")).toContainText("Halden Health");
  await expect(card.locator(".hs-typed")).toHaveText(/^Hi Maya,.*Worth a short call\?$/);
  await expect(card.locator(".hs-go .hs-b")).toHaveCSS("opacity", "1");
  await expect(hero.locator(".hs-reply")).toBeVisible();
  await expect(hero.locator(".hs-learn")).toBeVisible();
  await expect(hero.getByRole("figure").getByRole("button")).toHaveCount(0);
  await expect(hero.getByRole("button")).toHaveCount(0);
  await expect(hero.getByText("The companies and people are invented, and most first messages get no reply.")).toBeVisible();
});

test("with no script the first screen is the finished picture", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".hs-typed")).toHaveText(/Worth a short call\?$/);
  await expect(page.locator(".hs-reply")).toBeVisible();
  await expect(page.locator("#top").getByRole("button")).toHaveCount(0);
  await context.close();
});

test("the first screen plays the path from the event to the lesson, and moves nothing else", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.locator(".hs-stage").scrollIntoViewIfNeeded();
  const now = page.locator(".hs-step[data-now] .hs-name");
  const below = () => page.locator("#proof").evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
  const before = await below();
  for (const step of ["Watches", "Scores the fit", "Writes", "You approve", "They reply", "Learns"]) {
    await expect(now).toHaveText(step, { timeout: 8000 });
    expect(await below(), step).toBe(before);
  }
  /* The next turn is another company with another kind of reason. */
  await expect(page.locator(".hs-caught")).toContainText("Orbitline", { timeout: 9000 });
  expect(await below()).toBe(before);
});

test("the example can be paused, and waits while it is out of sight", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.locator(".hs-stage").scrollIntoViewIfNeeded();
  const typed = page.locator(".hs-typed");
  const writing = () => expect.poll(async () => (await typed.textContent())!.length, { timeout: 12_000, intervals: [100] });
  await writing().toBeLessThan(5); // the turn has begun
  await writing().toBeGreaterThan(20);
  await page.getByRole("button", { name: "Pause the example" }).click();
  await page.waitForTimeout(100);
  const held = await typed.textContent();
  await page.waitForTimeout(700);
  expect(await typed.textContent()).toBe(held);
  await page.getByRole("button", { name: "Play the example" }).click();
  await writing().toBeGreaterThan(held!.length);
  await page.locator("#faq").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const away = await typed.textContent();
  await page.waitForTimeout(700);
  expect(await typed.textContent()).toBe(away);
});

test("what was seen, what was worked out and what is unknown are told apart", async ({ page }) => {
  await page.goto("/");
  const proof = page.locator("#proof");
  for (const kind of ["Fact, company blog", "Inference", "Unknown"]) await expect(proof.getByText(kind, { exact: true })).toBeVisible();
});

test("the loop's picture keeps inside the frame under the hero", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones get the loop as a column");
  await page.setViewportSize({ width: 1280, height: 680 });
  await page.goto("/");
  const over = await page.locator("#how .lp-box").evaluate((el) => el.getBoundingClientRect().right - innerWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test("reduced motion shows the loop still: no pulses ride", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(1500);
  const names = await page.locator("#how .lp-pulse").evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  for (const n of names) expect(n).toBe("none");
});

test("why trust it: memory says who wrote each note, and a change is tested against a held-back group", async ({ page }) => {
  await page.goto("/");
  const trust = page.locator("#trust");
  await trust.scrollIntoViewIfNeeded();
  await expect(trust.getByText("Written by you").first()).toBeVisible();
  await expect(trust.getByText("Concluded by Huntloop")).toBeVisible();
  await expect(trust.getByText("Held back", { exact: true })).toBeVisible();
  /* The bars have grown to their values once the section has been seen. */
  await expect
    .poll(() => trust.locator(".tr-bar.tr-on i").evaluate((el) => el.getBoundingClientRect().width / (el.parentElement as HTMLElement).getBoundingClientRect().width))
    .toBeGreaterThan(0.9);
});

test("the page scrolls normally: nothing snaps", async ({ page }) => {
  await page.goto("/");
  const types = await page.evaluate(() => [document.documentElement, document.body].map((e) => getComputedStyle(e).scrollSnapType));
  for (const t of types) expect(t).toBe("none");
});

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
  [390, 844],
] as const)
  test(`no section below the hero is padded out to a screen at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    /* Each section is its content plus its padding, nothing more. */
    const slack = await page.locator(".hm main > section.v3").evaluateAll((els) =>
      els.map((e) => {
        const cs = getComputedStyle(e);
        const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        return Math.round(e.getBoundingClientRect().height - pad - (e.firstElementChild as HTMLElement).getBoundingClientRect().height);
      }),
    );
    for (const s of slack) expect(s).toBeLessThanOrEqual(1);
  });

test("a card's words start as near its top as its side, and every heading has the same gap under it", async ({ page, isMobile }) => {
  /* Owner, 31 Dec 2026: "top padding is too much": a tall score ring had pushed the name down. */
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const pick = await page.locator("#reasons .rs-c").evaluate((card) => {
    const k = card.getBoundingClientRect();
    const name = card.querySelector(".rs-p[data-on] .pk-name")!.getBoundingClientRect();
    const logo = card.querySelector(".rs-p[data-on] .pk-logo")!.getBoundingClientRect();
    return { top: name.top - k.top, side: logo.left - k.left };
  });
  expect(pick.top - pick.side).toBeLessThanOrEqual(6);
  for (const [id, head] of [["how", ".lh-top"], ["problem", ".hd"], ["reasons", ".hd"], ["trust", ".hd"], ["features", ".hd"], ["connects", ".hd"]] as const) {
    const gap = await page.locator(`#${id} ${head}`).evaluate((hd) => {
      const next = [...hd.parentElement!.children].slice([...hd.parentElement!.children].indexOf(hd) + 1).find((e) => e.getBoundingClientRect().height > 0)!;
      return (next.matches(".fn-wrap") ? next.querySelector(".fn")! : next).getBoundingClientRect().top - hd.getBoundingClientRect().bottom;
    });
    expect(Math.abs(gap - (isMobile ? 24 : 32)), id).toBeLessThanOrEqual(1);
  }
});
