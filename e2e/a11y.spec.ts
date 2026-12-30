import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ORG_ROUTES, REDIRECT_ROUTES } from "./org-routes";

/**
 * Automated accessibility checks.
 *
 * ── Why this exists ──────────────────────────────────────────────────────
 *
 * The design audit found accessibility quality well above typical, and found
 * that nothing enforced it: contrast measured by hand and written into
 * comments, a focus-ring convention applied by discipline, `aria-hidden` on
 * decorative icons because somebody remembered each time. `eslint-plugin-
 * jsx-a11y` catches what is visible in a single JSX file; it cannot see a
 * computed contrast ratio, a duplicate landmark, or an id referenced by an
 * `aria-labelledby` that was renamed two components away.
 *
 * `axe-core` was already in `node_modules` as a transitive dependency of the
 * lint plugin and nothing imported it. This is that dependency doing the
 * other half of the job.
 *
 * ── What it asserts, and what it deliberately does not ──────────────────
 *
 * WCAG 2.0/2.1 A and AA, which is the level the token file's own contrast
 * notes target. Not AAA: the palette was measured against 4.5:1 on purpose
 * and asserting 7:1 here would fail a design decision rather than a defect.
 *
 * Axe finds roughly a third of accessibility problems. A green run here is
 * not a claim that these pages are accessible — keyboard order, focus
 * management and whether the copy makes sense read aloud are all outside
 * what any automated tool sees. It is a floor, and its job is to stop the
 * floor dropping without anybody noticing.
 */

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/**
 * Every route, not one per layout.
 *
 * This used to be five pages, one per shell, on the argument that the other
 * routes share their structure. Pass 17 (A11Y-301) ran axe on all of them and
 * found every violation on a page this list skipped: an unlabelled file input
 * on Imports, contrast on the Inbox's provenance chip and the Companies table,
 * a scroll region on the report. Components that live on one page are only
 * checked by checking that page. All of them together take about two minutes.
 */
/* Read from the page files (TEST-102): see org-routes.ts. */

const PAGES: { path: string; name: string }[] = [
  { path: "/", name: "the landing page" },
  { path: "/login", name: "sign-in" },
  { path: "/signup", name: "sign-up" },
  { path: "/discover", name: "anonymous research" },
  { path: "/for/founder-led-sales", name: "a use-case page" },
  { path: "/for/account-based", name: "a use-case page with a hot example" },
  { path: "/pricing", name: "the pricing page" },
  { path: "/kitchen-sink", name: "the design-system gallery" },
  ...ORG_ROUTES.map((route) => ({ path: `/demo/${route}`, name: `/demo/${route}` })),
];

/**
 * Rules switched off for one page, each with its reason. Empty is the goal.
 *
 * `scrollable-region-focusable` on the org shell's `<main>`: it scrolls, and
 * it carries `tabIndex={-1}` so the skip link can focus it, after which the
 * arrow keys scroll it. Axe wants `tabIndex={0}`, which would add a tab stop
 * to the frame of every page. Pages with focusable content (all but this
 * one in demo data) pass anyway.
 */
const PAGE_EXCEPTIONS: Record<string, string[]> = {
  "/demo/intelligence": ["scrollable-region-focusable"],
  /* The same, for the screens TEST-102 added: in demo data they hold text
     and no control, so `main` is their only scroll target. */
  "/demo/learn/experiments": ["scrollable-region-focusable"],
  "/demo/settings/projects": ["scrollable-region-focusable"],
  "/demo/whats-new": ["scrollable-region-focusable"],
};

test.describe("accessibility", () => {
  for (const { path, name } of PAGES) {
    test(`${name} has no detectable WCAG A/AA violation`, async ({ page }) => {
      /* The public pages fade text in as it scrolls into view and the hero
         tour plays on a loop, so a scan in full motion reads whichever frame
         it lands on: text at 10% opacity below the fold, a list mid-sweep.
         That made the contrast result depend on timing (6 Dec: / passed on
         the phone and failed on the desktop in the same run). Reduced motion
         shows every animation in its finished state, the colours a reader
         actually settles on, and that is what this checks. */
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      /* ML-47: a streamed page can still show its loading skeleton when goto
         returns on a slow runner. The skeleton has nothing to focus, so on a
         phone, where it overflows `main`, axe flagged scrollable-region-focusable
         on a page that, once loaded, passes. Scanned once no skeleton is left.
         Only skeletons (role=status): a button showing its busy state, as the
         gallery's examples do for good, is not a page still loading. */
      await expect(page.locator('main [role="status"][aria-busy="true"]')).toHaveCount(0);
      /* An address that redirects has neither for a moment: an empty `main`,
         which axe flagged now and then on /exchange/updates and /notifications. */
      await expect(page.locator("h1").first()).toBeVisible();

      const { violations } = await new AxeBuilder({ page })
        .withTags(TAGS)
        .disableRules(PAGE_EXCEPTIONS[path] ?? [])
        .analyze();

      /* Reported as a readable list rather than as a bare count. A failure
         saying "expected 0, got 3" sends the next person to go and re-run
         the tool by hand; this one names the rule, the impact and the
         element, which is usually enough to fix it from the CI log. */
      expect(
        violations.map((v) => ({
          rule: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.map((n) => n.target.join(" ")),
        })),
      ).toEqual([]);
    });
  }

  /**
   * The ⌘K palette renders into the top layer only once opened, so the page
   * scan above never sees it. Opened by the shortcut rather than a click, so
   * the binding the search row advertises is exercised at the same time.
   */
  test("the jump-to palette has no detectable WCAG A/AA violation", async ({ page }) => {
    await page.goto("/demo/dashboard");
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("combobox", { name: /search pages/i })).toBeFocused();

    const { violations } = await new AxeBuilder({ page })
      .withTags(TAGS)
      .include("dialog[open]")
      .analyze();

    expect(
      violations.map((v) => ({
        rule: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => n.target.join(" ")),
      })),
    ).toEqual([]);
  });

  /**
   * UX-15: a domain typed into the palette offers "Analyze …" first, and
   * Enter opens Analyze with the box filled and no run started. A page name
   * still wins over every action, so "inbox" plus Enter opens Inbox.
   */
  test("the palette's actions open their screen, and pages still come first", async ({ page }) => {
    await page.goto("/demo/dashboard");
    await page.keyboard.press("Control+k");
    const box = page.getByRole("combobox", { name: /search pages/i });
    await expect(box).toBeFocused();

    await box.fill("stripe.com");
    await expect(page.getByRole("option").first()).toContainText("Analyze stripe.com");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/demo\/analyze\?url=stripe\.com$/);
    await expect(page.getByRole("textbox").first()).toHaveValue("stripe.com");

    await page.keyboard.press("Control+k");
    await box.fill("inbox");
    await expect(page.getByRole("option").first()).toContainText("Inbox");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/demo\/inbox$/);
  });

  /**
   * The palette reopens empty, however it was closed. After a jump the router
   * holds a transition, and an Escape followed quickly by ⌘K used to reach
   * React as one update, so the reset never ran and the last query came back
   * (5 of 6 runs of this loop failed before the fix in JumpTo's `close`).
   */
  test("the palette reopens empty after Escape and after a jump", async ({ page }) => {
    await page.goto("/demo/dashboard");
    const box = page.getByRole("combobox", { name: /search pages/i });
    const seen: string[] = [];
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press("Control+k");
      await expect(box).toBeFocused();
      seen.push(await box.inputValue());
      await page.keyboard.type(`q${i}`);
      if (i % 3 === 2) {
        await box.fill("inbox");
        await box.press("Enter");
        await page.waitForURL(/\/demo\/inbox$/);
        await page.goto("/demo/dashboard");
      } else {
        await page.keyboard.press("Escape");
      }
    }
    expect(seen).toEqual(Array(9).fill(""));
  });

  /**
   * Both themes, because half the contrast tokens only exist in one of them.
   *
   * Light was added later and derives from reference screenshots rather than
   * from inverting Dark, so its ratios are a separate set of measurements —
   * exactly the situation where a colour gets changed in one theme and
   * forgotten in the other.
   */
  /* The landing page too: Meridian's black bands are `data-theme="dark"`
     subtrees inside a light page, and in the dark theme the whole page
     inverts around them — two contrast situations one theme cannot show. */
  const THEMED: { path: string; name: string; themes: readonly ("light" | "dark")[] }[] = [
    { path: "/", name: "the landing page", themes: ["light", "dark"] },
    /* TEST-101: every workspace screen in dark too. Light is the default the
       sweep above already scans with every rule. */
    ...ORG_ROUTES.filter((route) => !REDIRECT_ROUTES.has(route)).map((route) => ({ path: `/demo/${route}`, name: `/demo/${route}`, themes: ["dark"] as const })),
  ];

  for (const { path, name, themes } of THEMED) for (const theme of themes) {
    test(`${name} passes contrast in ${theme}`, async ({ page }) => {
      /* The hero tour loops; in full motion the scan reads whichever frame it
         lands on. Same reason as the page scan above. */
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      /* Colours land at once rather than fading: a scan can start before a
         late transition has, and then reads a colour from neither theme
         (1.05:1, mid-fade, 1 run in 64 on 6 Dec). */
      await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      // Switching theme fades every colour that has a transition. Measure where
      // they land: mid-fade, the ratio belongs to neither theme. Two frames
      // first: read at once, the transitions have not started, the list is
      // empty and nothing is waited for (a 1.01:1 failure, 6 Dec).
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      /* Every animation that ends, not only transitions. On 31 Dec the phone's
         action bar was read once with its text and fill both about 28% dark
         (4.15:1), then passed 40 times in a row. What was part way through was
         not found, so this waits for all of it; one that loops never ends. */
      await page.evaluate(() =>
        Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
            .map((a) => a.finished),
        ),
      );

      const { violations } = await new AxeBuilder({ page })
        .withTags(TAGS)
        .include("body")
        .withRules(["color-contrast"])
        .analyze();

      expect(
        violations.flatMap((v) =>
          v.nodes.map((n) => `${n.target.join(" ")} – ${n.failureSummary ?? v.help}`),
        ),
      ).toEqual([]);
    });
  }
});
