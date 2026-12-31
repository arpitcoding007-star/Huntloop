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

/** The rows of the list, each opening beside it (on a phone, over it). */
const rows = (page: import("@playwright/test").Page) => page.locator("[data-work-row]");

test.describe("needs you", () => {
  test("the queue lists items that each say why, and opens each beside the list", async ({ page, isMobile }) => {
    const errors = watchForErrors(page);
    await page.goto(`/${ORG}/needs-you`);

    await expect(page.getByRole("heading", { name: "Needs you", level: 1 })).toBeVisible();
    // A positive reply ranks first, and says what it is.
    await expect(rows(page).first()).toContainText("Positive reply");
    const count = await rows(page).count();
    expect(count).toBeGreaterThan(1);
    // Every item can be put off, whatever kind of work it is.
    for (let i = 0; i < count; i++) {
      await rows(page).nth(i).click();
      await expect(page.getByRole("button", { name: /^snooze /i })).toBeVisible();
      if (isMobile) await page.getByRole("button", { name: "Needs you" }).first().click();
    }
    expect(errors).toEqual([]);
  });

  test("the queue can be worked from the keyboard, one tab stop for the list (ML-24)", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone's list is a screen of its own");
    await page.goto(`/${ORG}/needs-you`);
    // A roving tabindex: the list is one stop in the tab order, not one per row.
    await expect(page.locator("[data-work-row][tabindex='0']")).toHaveCount(1);
    await rows(page).first().focus();
    await page.keyboard.press("j");
    await expect(rows(page).nth(1)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(rows(page).nth(2)).toBeFocused();
    // Moving is choosing: what is open is the row in focus.
    await expect(rows(page).nth(2)).toHaveAttribute("aria-current", "true");
    await page.keyboard.press("k");
    await expect(rows(page).nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(rows(page).last()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(rows(page).first()).toBeFocused();
    await expect(rows(page).first()).toHaveAttribute("tabindex", "0");

    // s opens the open item's Later menu.
    await page.keyboard.press("s");
    await expect(page.getByRole("menuitem", { name: /tomorrow morning/i })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("the ownership filter is a link a colleague can be sent", async ({ page }) => {
    await page.goto(`/${ORG}/needs-you?filter=unassigned`);
    await expect(page.getByText("Nobody’s yet, most urgent first")).toBeVisible();
    await page.getByRole("button", { name: "Whose work, and more" }).click();
    await page.getByRole("menuitem", { name: "Everyone" }).click();
    await expect(page).toHaveURL(/filter=everyone/);
  });

  test("snoozing in demo mode says there is nowhere to keep it", async ({ page }) => {
    await page.goto(`/${ORG}/needs-you`);
    await rows(page).first().click();
    await page.getByRole("button", { name: /^snooze /i }).first().click();
    await page.getByRole("menuitem", { name: /tomorrow morning/i }).click();
    await expect(page.locator("p[role=alert]").filter({ hasText: /no database connected/i })).toBeVisible();
  });

  test("Today shows the top of the same queue", async ({ page }) => {
    await page.goto(`/${ORG}/dashboard`);
    await expect(page.locator("#main").getByText("Positive reply").first()).toBeVisible();
    await expect(page.locator("#main").getByRole("link", { name: /^see all/i })).toHaveAttribute("href", `/${ORG}/needs-you`);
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

  test("not a fit asks why before closing anything", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities/alphio-ai`);
    const more = async (item: string) => {
      await page.getByRole("button", { name: /^more actions for/i }).click();
      await page.getByRole("menuitem", { name: item }).click();
    };
    await more("Not a fit");
    await expect(page.getByLabel("Why", { exact: true })).toBeVisible();
    await page.getByLabel("Why", { exact: true }).selectOption("missing_capability");
    await expect(page.getByLabel(/what do they need/i)).toBeVisible();
    // The button stands clear of the fields above it (owner, 31 Dec 2026: they touched).
    const gap = await page.getByRole("dialog").evaluate((d) => {
      const fields = [...d.querySelectorAll("[data-field]")].map((f) => f.getBoundingClientRect().bottom);
      const act = [...d.querySelectorAll("button")].find((b) => b.textContent === "Mark not a fit")!;
      return act.getBoundingClientRect().top - Math.max(...fields);
    });
    expect(gap).toBeGreaterThanOrEqual(16);
    // It is a sheet: cancelling leaves the deal as it was, and another opens on its own (M-17).
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).first().click();
    await more("I disagree with this score");
    await expect(page.getByRole("dialog", { name: "Disagree" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Not a fit" })).toHaveCount(0);
  });
});

test.describe("inbox", () => {
  const openDraft = async (page: import("@playwright/test").Page) => {
    await page.goto(`/${ORG}/inbox`);
    await page.getByRole("button", { name: "Drafts", exact: true }).click();
    await rows(page).first().click();
  };

  test("a draft is approved, changed or refused where it is read, and sending asks once more", async ({ page }) => {
    const errors = watchForErrors(page);
    await openDraft(page);
    await expect(page.getByText("Draft for your approval")).toBeVisible();
    await expect(page.getByText(/Nothing sends until you approve it/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByRole("alertdialog", { name: "Send this message?" }).or(page.getByRole("dialog", { name: "Send this message?" }))).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(page.getByRole("button", { name: /reject draft/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a draft can be copied to send from your own mail app", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openDraft(page);
    await page.getByRole("button", { name: "More for this draft" }).click();
    await page.getByRole("menuitem", { name: "Copy the words" }).or(page.getByRole("button", { name: "Copy the words" })).click();
    await expect(page.getByText(/reject it here so it isn’t sent twice/)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Subject: .+\r?\n\r?\n\S/);
  });
});

test.describe("pipeline", () => {
  test("choosing Lost asks why, and can be cancelled", async ({ page }) => {
    await page.goto(`/${ORG}/pipeline`);
    const board = page.getByRole("region", { name: "Pipeline stages" });
    const card = board.getByRole("article").first();
    const lane = () => card.evaluate((el) => el.closest("[data-lane]")!.getAttribute("data-lane"));
    const before = await lane();
    await card.getByRole("button", { name: /to another stage$/ }).click();
    await page.getByRole("menuitem", { name: /^lost/i }).or(page.getByRole("dialog").getByRole("button", { name: /^lost/i })).first().click();
    const why = page.getByRole("dialog", { name: /why was .* lost\?/i });
    await expect(why).toBeVisible();
    await why.getByRole("button", { name: "Cancel" }).first().click();
    await expect(why).toHaveCount(0);
    expect(await lane()).toBe(before);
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
    await page.getByRole("link", { name: "90 days" }).click();
    await expect(page).toHaveURL(/period=90d/);
    await expect(page.getByRole("link", { name: "90 days" })).toHaveAttribute("aria-current", "page");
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
