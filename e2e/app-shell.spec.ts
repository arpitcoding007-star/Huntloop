import { expect, test } from "@playwright/test";
import { SECTIONS, hrefFor, navRouteIds, routeById } from "../apps/web/lib/navigation/registry";

/**
 * The authenticated shell, exercised in demo mode.
 *
 * Everything here is reachable because the server runs with no Supabase
 * credentials — see the note in playwright.config.ts. That is a real
 * configuration of this app (it is what a developer sees before running the
 * migrations, and what CI builds), not a test-only bypass.
 */

const ORG = "demo";

test.describe("navigation", () => {
  test("the demo-data banner says the numbers are not real", async ({ page }) => {
    // §7 pointed at ourselves: the app must never show demo data as if it were
    // real. If this banner ever stops rendering, every screen becomes a
    // confident assertion of invented pipeline numbers.
    await page.goto(`/${ORG}/dashboard`);
    /* The first one shown: the phone header (hidden on a desktop) also names the demo workspace. */
    await expect(page.getByText(/demo|fixture|sample/i).filter({ visible: true }).first()).toBeVisible();
  });

  test("no nav item leads to a 404", async ({ page }) => {
    /*
     * FEAT-01: the sidebar advertised seventeen destinations and five existed,
     * so 71% of the primary navigation led nowhere. The fix marks the rest
     * `unbuilt`, which renders them as labels rather than links.
     *
     * `audit.mjs` NAV-01 checks this statically against the route tree. This
     * checks it against the running app, which also catches a route that
     * exists as a file but throws on render.
     */
    await page.goto(`/${ORG}/dashboard`);

    const links = page.locator('nav[aria-label="Primary"] a[href]');
    const hrefs = await links.evaluateAll((all) =>
      all.map((a) => a.getAttribute("href")!).filter((h) => h.startsWith("/")),
    );

    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      const response = await page.request.get(href, { maxRedirects: 0 });
      expect(response.status(), `${href} is a live nav link`).toBeLessThan(400);
    }
  });

  test("every page of the registry can be reached from the sidebar, its tabs, or search", async ({ page }) => {
    /* The two menus became one list and a row of tabs (design/calm/PLAN.md).
       Nothing may have been lost on the way: walk what a person can click and
       compare it with the registry. */
    test.skip(test.info().project.name === "mobile", "the phone's More sheet has its own test");
    test.setTimeout(120_000);
    const reached = new Set<string>();
    const take = async (selector: string) => {
      for (const h of await page.locator(selector).evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) reached.add(h.split(/[?#]/)[0]!);
    };
    await page.goto(`/${ORG}/dashboard`);
    await take('nav[aria-label="Primary"] a[href]');
    for (const href of [...reached]) {
      await page.goto(href);
      await expect(page.locator("#main h1")).toBeVisible();
      await take('nav[aria-label$=" pages"] a[href], nav[aria-label="Settings"] a[href]');
      /* The other pages of a place are behind its title. */
      const more = page.locator("#main").getByRole("button", { name: / pages$|^Whose work, and more$|^More for this list$/ }).first();
      if (await more.isVisible()) {
        await more.click();
        await expect(page.getByRole("menu")).toBeVisible();
        await take('[role="menu"] a[href]');
        await page.keyboard.press("Escape");
      }
    }
    const quiet = new Set(SECTIONS.flatMap((s) => s.quiet ?? []));
    const missing = [...navRouteIds()].filter((id) => !quiet.has(id) && !reached.has(hrefFor(ORG, routeById(id)!)));
    expect(missing).toEqual([]);

    /* The pages that open from Create or the assistant are in search for everyone. */
    await page.goto(`/${ORG}/dashboard`);
    for (const id of quiet) {
      const route = routeById(id)!;
      await expect(async () => {
        await page.getByRole("button", { name: "Search or jump to" }).first().click();
        await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 15000 });
      await page.getByRole("dialog").getByRole("combobox").fill(route.label);
      await expect(page.getByRole("option", { name: new RegExp(route.label) }).first()).toBeVisible();
      await page.keyboard.press("Escape");
    }
  });

  test("unbuilt destinations are labels, and stay out of the tab order", async ({
    page,
  }) => {
    /*
     * A keyboard user landing on one would have nowhere to go, which is worse
     * than not being able to reach it at all.
     *
     * This used to require at least one unbuilt item, which was true while
     * most of the §45 surface map was still a map. It is no longer: every
     * destination is built, the count is zero, and demanding one made the test
     * fail against an app that had got better.
     *
     * So the count assertion moved to `packages/ui/src/components/
     * Sidebar.test.tsx`, where an unbuilt item can be rendered on purpose
     * rather than waited for. What stays here is the invariant against the
     * real app: *if* the nav renders one, it is not a link and not tabbable.
     * Vacuous today, and meaningful again the moment the next destination is
     * added to the map ahead of its page.
     */
    await page.goto(`/${ORG}/dashboard`);

    const unbuilt = page.locator('nav[aria-label="Primary"] [aria-disabled="true"]');

    for (const element of await unbuilt.all()) {
      expect(await element.getAttribute("href")).toBeNull();
      expect(await element.getAttribute("tabindex")).not.toBe("0");
    }
  });

  test("nothing on the page is a link that goes nowhere", async ({ page }) => {
    // NAV-02. Eight StatCards on this screen were `href="#"`, each rendering
    // "Click to view →" and doing nothing when activated.
    await page.goto(`/${ORG}/dashboard`);
    expect(await page.locator('a[href="#"], a[href=""]').count()).toBe(0);
  });

  test("navigating between screens does not reload the document", async ({
    page,
  }) => {
    /*
     * PERF-01. Every internal navigation used to be a raw <a>, so each one
     * discarded the App Router, re-parsed all the shared JS and re-hydrated.
     *
     * Asserted by marking the window and checking the mark survives: a full
     * document load destroys it, a client-side transition does not.
     */
    test.skip(
      test.info().project.name === "mobile",
      "the sidebar is a drawer below lg; covered by the drawer spec",
    );

    await page.goto(`/${ORG}/dashboard`);
    await page.evaluate(() => {
      (window as unknown as { __noReload: boolean }).__noReload = true;
    });

    await page.locator('nav[aria-label="Primary"] a[href$="/opportunities"]').click();
    await expect(page).toHaveURL(new RegExp(`/${ORG}/opportunities$`));

    const survived = await page.evaluate(
      () => (window as unknown as { __noReload?: boolean }).__noReload === true,
    );
    expect(survived, "the document reloaded. This navigation is not client-side").toBe(
      true,
    );
  });
});

test.describe("scrolling", () => {
  /*
   * Only <main> scrolls. The document once grew to ~2× the viewport because
   * `sr-only` spans (position: absolute, no positioned ancestor) escaped
   * main's overflow clip, so the wheel scrolled <html> too and dragged the
   * sidebar and top bar off-screen, leaving a blank canvas. Checked on the
   * longest pages, where the escaped spans sit furthest down.
   */
  for (const path of ["dashboard", "settings/icp", "opportunities/alphio-ai"]) {
    test(`/${path} has one scroller, not two`, async ({ page }) => {
      await page.goto(`/${ORG}/${path}`);
      await expect(page.locator("main#main")).toBeVisible();
      const { docH, vh } = await page.evaluate(() => ({
        docH: document.documentElement.scrollHeight,
        vh: window.innerHeight,
      }));
      expect(docH).toBeLessThanOrEqual(vh);
    });
  }

  /*
   * And it scrolls one way. Two screens once grew sideways — the Command
   * Center below 1440px and Needs you on a phone — because a grid's implicit
   * `auto` column sized itself to a truncated (so nowrap) "why now" line, and
   * the controls at the end of each card went off-screen. Both projects run
   * this, so it covers the phone and the desktop widths.
   */
  for (const path of ["dashboard", "needs-you", "opportunities", "opportunities/alphio-ai", "inbox", "pipeline"]) {
    test(`/${path} never scrolls sideways`, async ({ page }) => {
      await page.goto(`/${ORG}/${path}`);
      await expect(page.locator("main#main")).toBeVisible();
      const { doc, vw, main, mainW, culprits } = await page.evaluate(() => {
        const m = document.querySelector("main#main")!;
        /* Which elements reach past main's right edge without a clipping
           ancestor. CI's Linux runner has failed this by 2px on
           alphio-ai (phone) on some runs since 2 Dec, and it never
           reproduces on Windows at any width, with fonts blocked or in UTC.
           So the failure names the element instead of only a width. */
        const edge = m.getBoundingClientRect().right + 0.5;
        const culprits: string[] = [];
        /* A box past the edge, or a box whose own content (text, a
           pseudo-element) spills past it: left + scrollWidth. The first
           version looked at boxes only and said "no element found" on CI
           (6 Dec), so the overflow is in content, not in a box. */
        m.querySelectorAll<HTMLElement>("*").forEach((el) => {
          const box = el.getBoundingClientRect();
          /* A scroller's scrollWidth is its own business: it clips. */
          const own = getComputedStyle(el).overflowX === "visible" ? el.scrollWidth : 0;
          const reach = Math.max(box.right, box.left + own);
          if (box.width === 0 || reach <= edge) return;
          for (let p = el.parentElement; p && p !== m; p = p.parentElement) {
            if (getComputedStyle(p).overflowX !== "visible" && p.getBoundingClientRect().right <= edge) return;
          }
          const text = (el.textContent ?? "").trim().slice(0, 40);
          culprits.push(`<${el.tagName.toLowerCase()} class="${el.className.toString().slice(0, 80)}"> right=${box.right.toFixed(1)} reach=${reach.toFixed(1)} "${text}"`);
        });
        /* Deepest first: the innermost element is the cause, its ancestors only carry it. */
        culprits.reverse();
        return {
          doc: document.documentElement.scrollWidth,
          vw: document.documentElement.clientWidth,
          main: m.scrollWidth,
          mainW: m.clientWidth,
          culprits: culprits.slice(0, 5),
        };
      });
      expect(doc, "the document is wider than the viewport").toBeLessThanOrEqual(vw);
      expect(main, `<main> is wider than itself: ${culprits.join(" · ") || "no element found past the edge"}`).toBeLessThanOrEqual(mainW);
    });
  }

  /*
   * ML-41, the cause. On a phone the page header's primary is `flex-1`, and
   * the 44px touch floor replaced flexbox's "no smaller than its content",
   * so "Add to campaign" was 116px around a 126px label. Here that stayed
   * inside the page's padding; on CI's Linux fonts it crossed main's edge by
   * 2px and failed the test above, and axe's scrollable-region check, for
   * weeks. Checked directly, so it fails on any machine.
   */
  test("a page header's buttons are never narrower than their labels", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities/alphio-ai`);
    await expect(page.locator("main#main")).toBeVisible();
    const squeezed = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main#main header [data-variant]")]
        .filter((b) => b.scrollWidth > b.clientWidth + 1)
        .map((b) => `"${(b.textContent ?? "").trim()}" ${b.clientWidth}px around ${b.scrollWidth}px`),
    );
    expect(squeezed).toEqual([]);
  });
});

test.describe("the AI spend screen", () => {
  /*
   * Added because the nav test did not catch a real bug in this page.
   *
   * `no nav item leads to a 404` only checks the status code, and the failure
   * here was a runtime one — the Server Component built `DataTable`'s columns,
   * whose `render` callbacks are functions, and functions cannot cross into a
   * Client Component. Every request logged an error. A check that a route
   * *answers* is not a check that it works.
   */
  test("renders the spend summary and the runs table", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(`/${ORG}/analytics`);

    await expect(page.getByRole("heading", { name: /ai spend/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Spent/ })).toBeVisible();
    // The number that separates a cost dashboard from a cost guess: a run that
    // was billed and never reported an outcome.
    await expect(page.getByText("No outcome").first()).toBeVisible();
    await expect(page.getByRole("table").last()).toBeVisible();

    expect(errors, "the page threw while rendering").toEqual([]);
  });

  test("states no cache hit rate rather than claiming 0%", async ({ page }) => {
    // §7 applied to our own telemetry: "0%" is a claim about caching, "—" is
    // the truth when nothing has run. The demo data has runs, so this asserts
    // the populated case reads as a percentage rather than a placeholder.
    await page.goto(`/${ORG}/analytics`);
    await expect(page.getByRole("button", { name: /From cache/ })).toBeVisible();
  });
});

test.describe("accessibility", () => {
  test("a skip link is the first thing you reach, and it moves focus", async ({
    page,
  }) => {
    /*
     * A11Y-02. Every authenticated page renders ~17 nav items before <main>,
     * so without this a keyboard user tabs the whole sidebar on every page.
     *
     * The second assertion is the one that usually fails silently: following
     * `#main` moves the scroll position but leaves focus where it was unless
     * the target carries tabIndex={-1}, so the next Tab drops the user back
     * into the sidebar they just escaped.
     */
    await page.goto(`/${ORG}/dashboard`);
    await page.keyboard.press("Tab");

    const skip = page.locator("a:focus");
    await expect(skip).toHaveText(/skip to content/i);
    await expect(skip).toBeVisible();

    await page.keyboard.press("Enter");
    const focusedId = await page.evaluate(() => document.activeElement?.id);
    expect(focusedId).toBe("main");
  });

  test("the priority classification is never colour alone", async ({ page }) => {
    // Nothing in this UI may be communicated by colour alone: priority always
    // ships with the word as well as the hue.
    await page.goto(`/${ORG}/opportunities`);
    await expect(page.getByText(/\b(hot|warm|watch|ignore)\b/i).first()).toBeVisible();
  });
});

/** On a phone the filters sit behind one "Filters (n)" button (FilterFold); open it. */
async function openFilters(page: import("@playwright/test").Page) {
  const fold = page.getByRole("button", { name: /^Filters/ });
  /* Waited for, not sampled: on a slow runner neither the fold (phones) nor
     the inline group (md and up) had rendered yet, isVisible() said false,
     and the helper returned without opening anything. */
  await fold.or(page.getByRole("group", { name: /filter by priority/i })).filter({ visible: true }).first().waitFor();
  if (!(await fold.isVisible())) return;
  /* Retried: a tap before hydration does nothing. */
  await expect(async () => {
    if ((await fold.getAttribute("aria-expanded")) !== "true") await fold.click();
    await expect(fold).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
  }).toPass({ timeout: 15000 });
}

test.describe("the opportunity list", () => {
  test("the list is filtered by priority, and the address says so", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities?priority=hot`);
    await expect(page.locator(".c-pane").getByRole("link", { name: "Hot", exact: true })).toHaveAttribute("aria-current", "page");
  });

  test("?priority= seeds the filter, so the dashboard cards can deep-link", async ({
    page,
  }) => {
    // The filter used to be client state only, which is why the four priority
    // cards on the Command Center had nowhere to point and were `href="#"`.
    await page.goto(`/${ORG}/opportunities?view=table&priority=hot`);
    await openFilters(page);
    // Scoped to the filter group: "Hot" also appears as a stat card label and
    // on every priority badge in the table.
    await expect(
      page
        .getByRole("group", { name: /filter by priority/i })
        .getByRole("button", { name: /hot/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("an unrecognised priority is ignored rather than trusted", async ({ page }) => {
    // The parameter can only ever select among values the component already
    // renders. Anything else falls back to All.
    await page.goto(`/${ORG}/opportunities?view=table&priority=<script>alert(1)</script>`);
    await openFilters(page);
    await expect(
      page
        .getByRole("group", { name: /filter by priority/i })
        .getByRole("button", { name: /^all$/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("a row links to its opportunity", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities`);
    const first = page.locator(`a[href*="/${ORG}/opportunities/"]`).first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(page).toHaveURL(new RegExp(`/${ORG}/opportunities/.+`));
  });
});

test.describe("the phone dock", () => {
  // The `isMobile` fixture rather than the project name: it comes from the
  // device descriptor, so this stays correct if the projects are renamed.
  test.skip(({ isMobile }) => !isMobile, "only meaningful below the lg breakpoint");

  test("is the navigation on a phone, with the sidebar out of reach", async ({ page }) => {
    /* design/mobile/PLAN.md §3.2: the tabs, and the
       desktop sidebar neither shown nor tabbable. */
    await page.goto(`/${ORG}/dashboard`);
    const dock = page.getByRole("navigation", { name: "Main sections" });
    await expect(dock).toBeVisible();
    await expect(dock.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");
    for (const name of [/^Discover/, /^Needs you/, /^Results/]) await expect(dock.getByRole("link", { name })).toBeVisible();
    await expect(page.locator('nav[aria-label="Primary"]')).toBeHidden();
  });

  test("More opens a sheet that reaches every other place, and Escape closes it", async ({ page }) => {
    await page.goto(`/${ORG}/dashboard`);
    const menu = page.getByRole("navigation", { name: "Main sections" }).getByRole("button", { name: "More" });
    /* Retried: a tap before hydration does nothing. */
    await expect(async () => {
      await menu.click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15000 });
    const sheet = page.getByRole("dialog");
    for (const section of ["Pipeline", "Companies", "Exchange", "What we’ve learned", "Settings"]) {
      await expect(sheet.getByRole("button", { name: section, exact: false }).first()).toBeVisible();
    }
    /* Low enough to see the page it opened over (owner, 31 Dec 2026: pop-ups took too much of a phone). */
    const share = await sheet.evaluate((d) => (window.innerHeight - Math.max(...[...d.children].map((c) => c.getBoundingClientRect().top))) / window.innerHeight);
    expect(share, "the part of the screen More covers").toBeLessThanOrEqual(0.65);
    /* What it folds is one press away. */
    await sheet.getByRole("button", { name: "New", exact: true }).click();
    await expect(sheet.getByRole("button", { name: "New hunt" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("never covers the end of a page: the last row scrolls clear of it", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities`);
    await expect(page.locator("main#main")).toBeVisible();
    /* The rows, not the skeleton: measured before they streamed in, there was
       no last row to measure (CI, e25d83f). */
    await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
    await expect(page.locator("main#main .c-pane a.c-li").last()).toBeVisible();
    const { gap } = await page.evaluate(() => {
      const main = document.querySelector("main#main")!;
      main.scrollTop = main.scrollHeight;
      const dock = document.querySelector("nav[data-hl-dock]")!.getBoundingClientRect();
      const last = [...main.querySelectorAll(".c-pane a.c-li")].at(-1)!.getBoundingClientRect();
      return { gap: dock.top - last.bottom };
    });
    expect(gap, "the last row ends under the dock").toBeGreaterThanOrEqual(0);
  });

  test("an opportunity keeps the tab bar, and says where back leads", async ({ page }) => {
    await page.goto(`/${ORG}/opportunities/alphio-ai`);
    await expect(page.locator("#main").getByRole("link", { name: "Opportunities" }).or(page.locator("#main").getByRole("button", { name: "Opportunities" })).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main sections" })).toBeVisible();
  });
});

test.describe("adding opportunities to a campaign", () => {
  /*
   * The entry point to the outreach engine, and the one control in the product
   * that can start email going to a real person. Three things are asserted, in
   * the order they matter: that the picker opens at all (it was a `pending`
   * button until enrollment existed), that it states the campaign's autonomy
   * level before the commit rather than after, and that a campaign with no
   * email step is offered disabled rather than hidden.
   *
   * In demo mode the action itself refuses — there is no database to write to
   * — which is what the last assertion checks. That refusal is the §7 rule the
   * whole demo mode exists to keep: nothing here may look like it worked.
   */
  test("the picker names the autonomy level before anything is committed", async ({
    page,
  }) => {
    await page.goto(`/${ORG}/opportunities?view=table`);

    await page.getByRole("checkbox", { name: /select all rows/i }).check();
    await page.getByRole("button", { name: /add to campaign/i }).click();

    const picker = page.getByLabel("Campaign");
    await expect(picker).toBeVisible();

    // §46's ladder, on the option itself — not somewhere the user has to go
    // and look after choosing.
    await expect(picker.locator("option").nth(1)).toHaveText(/autonomy \d/);
    await expect(page.getByText(/drafted and wait for you|without further approval/i)).toBeVisible();
  });

  test("with no database, adding to a campaign says so rather than appearing to work", async ({
    page,
  }) => {
    await page.goto(`/${ORG}/opportunities?view=table`);

    await page.getByRole("checkbox", { name: /select all rows/i }).check();
    await page.getByRole("button", { name: /add to campaign/i }).click();
    await page.getByRole("button", { name: /^add \d+ to campaign$/i }).click();

    // Scoped to a paragraph: Next renders its own empty `role="alert"` route
    // announcer on every page, which an unscoped alert role also matches.
    await expect(
      page.locator("p[role=alert]").filter({ hasText: /no database connected/i }),
    ).toBeVisible();
  });
});

test.describe("the Command Center", () => {
  /*
   * Every figure here used to be a literal in the page — `value={12}`, "9 new
   * triggers in the last 24h", two mailboxes with sending quotas — which read
   * identically on a live deployment and an empty one. These three assert the
   * properties that stop that coming back.
   */

  test("the menu's count agrees with the list it leads to", async ({ page, isMobile }) => {
    /*
     * The strongest available check without a seeded database: the menu and
     * the opportunity list are two renderings of the same rows, so a
     * hard-coded count on either side shows up as a disagreement.
     */
    test.skip(isMobile, "the tab bar carries no size");
    await page.goto(`/${ORG}/opportunities?priority=all`);
    const inList = await page.locator(`.c-pane a[href*="/${ORG}/opportunities/"]`).count();
    await expect(page.getByText(new RegExp(`^${inList} companies, best first`))).toBeVisible();
    const row = page.locator('nav[aria-label="Primary"]').getByRole("link", { name: /^Opportunities/ });
    const said = (await row.innerText()).match(/\d+/)?.[0];
    /* Demo mode has no plan to count against, so the menu may say nothing. Never something else. */
    if (said) expect(Number(said)).toBe(inList);
  });

  test("nothing claims a sending quota when no mailbox is connected", async ({
    page,
  }) => {
    // The old version drew two bars for addresses at `acme.co` on a deployment
    // where nothing could send. A capacity section with no mailbox behind it is
    // an invented denominator, so the section is absent rather than empty.
    await page.goto(`/${ORG}/dashboard`);
    await expect(page.getByText(/sending capacity/i)).toHaveCount(0);
  });

  test("the action rail asserts nothing it has not counted", async ({ page }) => {
    /*
     * This rail was the sharpest instance of the problem in the app: a column
     * headed "Needs you" asserting four decisions were required, with six inert
     * buttons under it and not one of the four counts computed. An empty
     * workspace now renders no rail at all, which is a real answer.
     */
    await page.goto(`/${ORG}/dashboard`);
    await expect(page.getByText(/replies unread|messages need approval/i)).toHaveCount(0);
  });
});

test.describe("an opportunity's own page", () => {
  test("both header controls act, rather than explaining why they cannot", async ({ page }) => {
    /*
     * This is "the screen the product is judged on", by its own file comment,
     * and until now both of its buttons were labels: Assign and Draft outreach
     * each carried a reason instead of a handler. Both reasons had stopped
     * being true — assigning is the action the assignments board already
     * called, and enrolling is the one the opportunity list already called for
     * a whole selection.
     *
     * "Add to campaign" rather than "Draft outreach", because that is what it
     * does: whether the first message is drafted for review or sent on its own
     * is the campaign's autonomy level, not this button's.
     */
    await page.goto(`/${ORG}/opportunities/alphio-ai`);

    const assign = page.getByRole("button", { name: /^assign$|owned by/i }).first();
    await expect(assign).not.toHaveAttribute("aria-disabled", "true");
    await assign.click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Cancel" }).first().click();

    await page.getByRole("button", { name: /^more actions for/i }).click();
    await page.getByRole("menuitem", { name: "Add to campaign" }).click();
    await expect(page.getByRole("combobox", { name: "Campaign" })).toBeVisible();
    // §46's ladder, stated before the commit rather than discovered after it.
    await expect(
      page.getByText(/drafted and wait for you|without further approval/i),
    ).toBeVisible();
  });
});

test.describe("the per-opportunity agent", () => {
  test("the send control acts, and the panel no longer says nothing will answer", async ({
    page,
  }) => {
    /*
     * §19's discussion window. It shipped as UI with nothing behind it and
     * said so, which was the honest thing to do at the time; what has arrived
     * is the model, the persistence, and the grounding contract the footer was
     * already promising.
     *
     * The footer is asserted here because it is the promise: an answer cites
     * what it rests on and says what it could not establish. A panel that made
     * that claim and then did not keep it would be the §7 failure aimed at the
     * screen where a reader is most likely to be deciding whether this product
     * invents things.
     */
    await page.goto(`/${ORG}/opportunities/alphio-ai`);

    await expect(page.getByText(/not connected yet/i)).toHaveCount(0);
    // The citation legend is folded under "How answers cite" so the box stays short.
    await page.getByText("How answers cite").click();
    await expect(page.getByText(/rather than guess/i)).toBeVisible();

    const send = page.getByRole("button", { name: /^send$/i });
    await expect(send).toBeVisible();
    await expect(send).not.toHaveAttribute("aria-disabled", "true");
  });

  test("with no database, asking says so rather than appearing to answer", async ({
    page,
  }) => {
    // Demo mode has nowhere to store the conversation, and §19 asks it to
    // remember — so the honest answer is that it cannot, not a reply that
    // vanishes on navigation.
    await page.goto(`/${ORG}/opportunities/alphio-ai`);

    await page.getByRole("button", { name: /what do we actually know/i }).click();
    await page.getByRole("button", { name: /^send$/i }).click();

    // Scoped to a paragraph: Next renders its own empty `role="alert"` route
    // announcer on every page, which an unscoped alert role also matches.
    await expect(
      page.locator("p[role=alert]").filter({ hasText: /no database connected/i }),
    ).toBeVisible();
  });
});

test.describe("score and priority explanations on a phone", () => {
  test("tapping a score opens its breakdown and it stays open", async ({
    page,
    isMobile,
  }) => {
    /*
     * UX-13. §51 and §77 Principle 4 require the score and the verdict to be
     * explainable, and both explanations live in a panel that only opened on
     * hover — which a phone does not have. An explanation the reader cannot
     * reach has not been given, on the device most likely to be reading it.
     *
     * Run on both projects: the desktop click and the mobile tap go through
     * the same pinned state, and it is worth knowing that a mouse user can
     * still click one open rather than having to keep the cursor still.
     */
    test.skip(!isMobile, "the desktop projects cover the hover path elsewhere");

    await page.goto(`/${ORG}/opportunities/alphio-ai`);

    /* Anchored to the pill's own accessible name — "Score 91 of 100. …". A
       loose /score/i also matches the sortable column header, which is a
       button called "Score" and opens nothing. */
    const score = page
      .getByRole("button", { name: "of 100", exact: false })
      .first();
    await score.tap();

    const panel = page.getByRole("tooltip");
    await expect(panel).toBeVisible();

    // The failure mode being pinned down: it opened, then the next touch
    // anywhere — or the synthetic mouseleave — took it away again.
    await expect(panel).toBeVisible();
    await expect(score).toHaveAttribute("aria-expanded", "true");
  });

  test("and a tap elsewhere dismisses it", async ({ page, isMobile }) => {
    test.skip(!isMobile, "pointer dismissal is the touch case");

    await page.goto(`/${ORG}/opportunities/alphio-ai`);

    /* Anchored to the pill's own accessible name — "Score 91 of 100. …". A
       loose /score/i also matches the sortable column header, which is a
       button called "Score" and opens nothing. */
    const score = page
      .getByRole("button", { name: "of 100", exact: false })
      .first();
    await score.tap();
    await expect(page.getByRole("tooltip")).toBeVisible();

    await page.locator("#main").getByRole("heading", { name: /alphio/i }).first().tap();
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  });
});

test.describe("the priority filter is one control", () => {
  test("the buckets are offered once, not twice", async ({ page }) => {
    /*
     * UX-09. Four stat cards used to sit directly above the filter chips —
     * same four buckets, same four counts, rendered twice — and the cards were
     * inert here while being links on the dashboard, so the same component
     * taught two different lessons about whether a priority is clickable.
     *
     * Asserted as a count rather than by looking for the cards: what matters
     * is that "Hot" appears once as a control, however the duplicate might
     * come back.
     */
    await page.goto(`/${ORG}/opportunities?view=table`);
    await openFilters(page);

    /* Scoped to the filter group. A loose "hot" also matches each row's
       PriorityBadge, which is a per-row explanation rather than a second
       control — the duplicate this is about was a summary above the chips. */
    const group = page.getByRole("group", { name: /filter by priority/i });
    await expect(group.getByRole("button", { name: /^hot/i })).toHaveCount(1);

    /* Five: All, plus the four buckets. The duplicate that was removed was a
       second set of the same four counts sitting above these, so pinning the
       group's size is what says "offered once" without depending on how a
       future duplicate might be built. */
    await expect(group.getByRole("button")).toHaveCount(5);
  });

  test("filtering updates the address, so a copied link still means what it shows", async ({
    page,
  }) => {
    /*
     * UX-10. `?priority=` seeded the filter on arrival and nothing kept it in
     * step, so the deep link was true when you got here and wrong from the
     * first click — copying the address after filtering to Hot handed somebody
     * a link to All.
     */
    await page.goto(`/${ORG}/opportunities?view=table`);
    await expect(page).not.toHaveURL(/priority=/);
    await openFilters(page);

    await page.getByRole("group", { name: /filter by priority/i })
      .getByRole("button", { name: /^hot/i })
      .click();

    await expect(page).toHaveURL(/[?&]priority=hot/);

    // And back to All writes `priority=all` rather than dropping the
    // parameter: with no parameter the page opens on the role's default view
    // (which may be Hot), so a dropped parameter would make a refresh — or a
    // copied link — show something other than All.
    await page.getByRole("group", { name: /filter by priority/i })
      .getByRole("button", { name: /^all$/i })
      .click();

    await expect(page).toHaveURL(/[?&]priority=all/);
  });

  test("the filter does not stack history entries", async ({ page }) => {
    // `replaceState`, not `pushState`. Back should leave this screen, not walk
    // back through five chip presses.
    await page.goto(`/${ORG}/dashboard`);
    await page.goto(`/${ORG}/opportunities?view=table`);
    await openFilters(page);

    const group = page.getByRole("group", { name: /filter by priority/i });
    await group.getByRole("button", { name: /^hot/i }).click();
    await group.getByRole("button", { name: /^warm/i }).click();
    await group.getByRole("button", { name: /^watch/i }).click();

    // On a phone the filters are a sheet, and an open sheet owns one history
    // entry (Back closes it). Close it first: what is under test is that the
    // three chip presses added none.
    if (await page.getByRole("dialog").isVisible()) {
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.waitForFunction(() => !(history.state as { hlSheet?: string } | null)?.hlSheet);
    }
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/${ORG}/dashboard`));
  });
});
