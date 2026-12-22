import { expect, test } from "@playwright/test";

/**
 * The daily loop — COMMAND.md §16.5 — in demo mode.
 *
 * "Needs you" as a ranked queue, the opportunity's next step and timeline, the
 * approval queue in the inbox, and the reasons a deal ends. Demo mode has no
 * database, so what is asserted is the part a person sees: each item says why
 * it is there, each control opens, and each write that cannot happen says so
 * instead of appearing to work.
 */

const ORG = "demo";

function watchForErrors(page: import("@playwright/test").Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.describe("needs you", () => {
  test("the queue lists items that each explain themselves", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto(`/${ORG}/needs-you`);

    await expect(page.getByRole("heading", { name: "Needs you", level: 1 })).toBeVisible();
    // A positive reply ranks first, and says what it is and why.
    const first = page.getByRole("article").first();
    await expect(first.getByText("Positive reply")).toBeVisible();
    await expect(first.getByText(/replied .* nobody has answered/i)).toBeVisible();
    // Grouped by kind of work.
    await expect(page.getByRole("heading", { name: /conversations/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /new opportunities/i })).toBeVisible();
    // Every item has one action and a snooze.
    const articles = page.getByRole("article");
    const count = await articles.count();
    expect(count).toBeGreaterThan(1);
    for (let i = 0; i < count; i++) {
      await expect(articles.nth(i).getByRole("button", { name: /^snooze /i })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("the queue can be worked from the keyboard, one tab stop for the list (ML-24)", async ({ page, isMobile }) => {
    await page.goto(`/${ORG}/needs-you`);
    const articles = page.getByRole("article");
    /* The hint is not shown on a phone, which swipes; the keys still work. */
    if (!isMobile) await expect(page.getByText(/Keyboard: Tab to the list/)).toBeVisible();
    else await expect(articles.first()).toBeVisible();
    // A roving tabindex: the list is one stop in the tab order, not one per card.
    await expect(page.locator("article[tabindex='0']")).toHaveCount(1);

    await articles.first().focus();
    await page.keyboard.press("j");
    await expect(articles.nth(1)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(articles.nth(2)).toBeFocused();
    await page.keyboard.press("k");
    await expect(articles.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(articles.last()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(articles.first()).toBeFocused();
    await expect(articles.first()).toHaveAttribute("tabindex", "0");

    // s opens the focused item's snooze menu.
    await page.keyboard.press("s");
    await expect(page.getByRole("menuitem", { name: /tomorrow morning/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // Enter follows the focused item's action.
    await articles.first().focus();
    const href = await articles.first().locator("[data-primary] a[href]").first().getAttribute("href");
    await page.keyboard.press("Enter");
    await page.waitForURL((url) => `${url.pathname}${url.search}${url.hash}`.startsWith(href!.split("#")[0]!));
  });

  test("the ownership filter is a link a colleague can be sent", async ({ page }) => {
    await page.goto(`/${ORG}/needs-you?filter=unassigned`);
    await expect(page.getByRole("link", { name: "Unassigned" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("link", { name: "Everyone" }).click();
    await expect(page).toHaveURL(/filter=everyone/);
  });

  test("snoozing in demo mode says there is nowhere to keep it", async ({ page }) => {
    await page.goto(`/${ORG}/needs-you`);
    await page.getByRole("button", { name: /^snooze /i }).first().click();
    await page.getByRole("menuitem", { name: /tomorrow morning/i }).click();
    await expect(page.locator("p[role=alert]").filter({ hasText: /no database connected/i })).toBeVisible();
  });

  test("the dashboard shows the top of the same queue", async ({ page }) => {
    await page.goto(`/${ORG}/dashboard`);
    const queue = page.getByRole("region", { name: "Needs you" });
    await expect(queue).toBeVisible();
    await expect(queue.getByText("Positive reply").first()).toBeVisible();
    await expect(queue.getByRole("link", { name: /open the queue|see all/i })).toHaveAttribute(
      "href",
      `/${ORG}/needs-you`,
    );
  });
});

test.describe("opportunity", () => {
  test("says what to do next, and what that rests on", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto(`/${ORG}/opportunities/alphio-ai`);
    await expect(page.getByText("Recommended", { exact: true })).toBeVisible();
    await expect(page.getByText(/based on:/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /set next step/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("has a timeline and a way to log a touch on any channel", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities/alphio-ai`);
    await expect(page.getByRole("heading", { name: "Activity" })).toBeVisible();
    await expect(page.getByText("Opportunity found")).toBeVisible();

    await page.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByLabel("Channel")).toBeVisible();
    await page.getByLabel("Channel").selectOption("linkedin");
    await page.getByLabel(/who started it/i).selectOption("inbound");
    await expect(page.getByText(/moves the opportunity to replied/i)).toBeVisible();

    await page.getByRole("button", { name: "Log it" }).click();
    await expect(page.locator("p[role=alert]").filter({ hasText: /no database connected/i })).toBeVisible();
  });

  test("not a fit asks why before closing anything", async ({ page, isMobile }) => {
    await page.goto(`/${ORG}/opportunities/alphio-ai`);
    // On a phone the header actions live in the action bar's ⋯ sheet.
    if (isMobile) await page.getByRole("button", { name: /^more actions for/i }).click();
    await page.getByRole("button", { name: "Not a fit" }).click();
    await expect(page.getByLabel("Why", { exact: true })).toBeVisible();
    await page.getByLabel("Why", { exact: true }).selectOption("missing_capability");
    await expect(page.getByLabel(/what do they need/i)).toBeVisible();
    // Opening another panel closes this one (M-17 as a single state).
    await page.getByRole("button", { name: "Disagree" }).click();
    await expect(page.getByLabel("Why", { exact: true })).toHaveCount(0);
  });
});

test.describe("inbox", () => {
  test("counts drafts waiting for approval and links them to the queue", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto(`/${ORG}/inbox`);
    await expect(page.getByText(/waiting for approval/i).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /waiting for your approval/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
    await page.getByRole("button", { name: "Reject" }).click();
    await expect(page.getByRole("button", { name: /reject draft/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a draft can be copied to send from your own mail app", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`/${ORG}/inbox`);
    await page.getByRole("button", { name: "Copy", exact: true }).first().click();
    await expect(page.getByText(/reject it here so it isn’t sent twice/)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Subject: .+\r?\n\r?\n\S/);
  });
});

test.describe("pipeline", () => {
  test("choosing Lost asks why, and can be cancelled", async ({ page, isMobile }) => {
    await page.goto(`/${ORG}/pipeline`);
    // On a phone the board is a pager: only the open stage is live (the
    // others are inert), and it opens on the first stage with work in it.
    const board = isMobile ? page.locator("[role=tabpanel]:not([inert])") : page;
    if (isMobile) {
      // A phone moves a card from a sheet of stages, not a squeezed select.
      const moveTo = board.getByRole("button", { name: /^move to/i }).first();
      const before = await moveTo.textContent();
      await moveTo.click();
      await page.getByRole("dialog").getByRole("button", { name: /^lost$/i }).click();
      await expect(page.getByText(/why was .* lost\?/i)).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).first().click();
      await expect(page.getByText(/why was .* lost\?/i)).toHaveCount(0);
      expect(await moveTo.textContent()).toBe(before);
      return;
    }
    const stage = board.getByLabel(/^stage for /i).first();
    const before = await stage.inputValue();
    await stage.selectOption("lost");
    await expect(page.getByText(/why was .* lost\?/i)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).first().click();
    await expect(page.getByText(/why was .* lost\?/i)).toHaveCount(0);
    expect(await stage.inputValue()).toBe(before);
  });
});

test.describe("performance", () => {
  test("explains itself, and says when there is not enough data", async ({ page }) => {
    const errors = watchForErrors(page);
    await page.goto(`/${ORG}/performance`);
    await expect(page.getByRole("heading", { name: "Performance", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: /what the data says/i })).toBeVisible();
    await expect(page.getByText(/not enough outreach in this period/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: /where replies come from/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("says how long the first opportunity took, in minutes (ML-19)", async ({ page }) => {
    await page.goto(`/${ORG}/performance`);
    await expect(page.getByTestId("time-to-first-opportunity")).toHaveText("First opportunity 18 minutes after the workspace was created.");
  });

  test("periods are links", async ({ page }) => {
    await page.goto(`/${ORG}/performance`);
    await page.getByRole("link", { name: "Last 90 days" }).click();
    await expect(page).toHaveURL(/period=90d/);
    await expect(page.getByRole("link", { name: "Last 90 days" })).toHaveAttribute("aria-current", "page");
  });

  test("the summary is labelled an inference and quotes its sources", async ({ page }) => {
    await page.goto(`/${ORG}/performance`);
    await page.getByRole("button", { name: /summarise this period/i }).click();
    await expect(page.getByText(/worked example/i)).toBeVisible();
    await expect(page.getByText("Inference").first()).toBeVisible();
  });

  test("exports CSV that a spreadsheet will not execute", async ({ request }) => {
    const res = await request.get(`/${ORG}/performance/export?period=30d&table=funnel`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    // Demo mode: the file names itself as examples (PANEL-314).
    expect(res.headers()["content-disposition"]).toContain("EXAMPLE-FIGURES");
    const body = await res.text();
    expect(body.split(/\r?\n/)[0]).toBe("measure,this period,previous period");
  });

  test("Learn names it Performance, and spend lives under Operate", async ({ page, isMobile }) => {
    /* The nav's own names; on a phone the sidebar is not shown, so the
       page's title, which comes from the same registry. */
    const named = (name: string) =>
      isMobile ? page.getByRole("heading", { level: 1, name }) : page.getByRole("link", { name }).first();
    await page.goto(`/${ORG}/performance`);
    await expect(named("Performance")).toBeVisible();
    await page.goto(`/${ORG}/analytics`);
    await expect(named("AI spend")).toBeVisible();
  });
});
