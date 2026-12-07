import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * The phone audit's acceptance checks (design/mobile/AUDIT.md §5), as their
 * own Playwright project: `npx playwright test --project=mobile-audit`.
 *
 * Each check is a measurement of the rendered page rather than a snapshot of
 * its markup, so it holds whichever component drew the screen:
 *
 *   1. One left edge   – headings and row titles start on at most two edges.
 *   2. No nesting      – no bordered, rounded box inside another below lg.
 *   3. Targets         – every control a finger uses is at least 44 × 44.
 *   4. Contrast        – axe's colour-contrast rule, both themes.
 *   5. Dock            – the end of the page clears the dock (app-shell.spec.ts
 *                        covers it at every scroll position on Home).
 *   6. No sideways scroll at 320px, nor at 390px with text at 200%.
 *   7. Screenshots     – key screens at three widths and two themes, compared
 *                        with `toHaveScreenshot` (update with
 *                        `--update-snapshots` after a deliberate change).
 *
 * Runs against demo mode, like the rest of the suite (playwright.config.ts).
 */

const ORG = "demo";

const PAGES: { name: string; path: string }[] = [
  { name: "home", path: `/${ORG}/dashboard` },
  { name: "needs-you", path: `/${ORG}/needs-you` },
  { name: "opportunities", path: `/${ORG}/opportunities` },
  { name: "opportunity", path: `/${ORG}/opportunities/alphio-ai` },
  { name: "pipeline", path: `/${ORG}/pipeline` },
  { name: "inbox", path: `/${ORG}/inbox` },
  { name: "learn", path: `/${ORG}/learn` },
  { name: "settings", path: `/${ORG}/settings` },
];

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator("main").first().waitFor();
  // Entrance motion settles before anything is measured.
  await page.waitForTimeout(400);
}

/** Visible, laid-out, and not inside a closed sheet, the dock or the top bar. */
const VISIBLE_IN_MAIN = `
  (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
    if (el.closest("dialog:not([open]), [inert], [aria-hidden=true], nav[data-hl-dock], .sr-only")) return false;
    // Inside a visually hidden (1px, clipped) ancestor such as a phone's table header.
    for (let up = el.parentElement; up && up.tagName !== "MAIN"; up = up.parentElement) {
      const ur = up.getBoundingClientRect();
      if (ur.width <= 1 && ur.height <= 1) return false;
    }
    return Boolean(el.closest("main"));
  }
`;

for (const p of PAGES) {
  test.describe(p.name, () => {
    test("one left edge for headings and row titles", async ({ page }) => {
      await open(page, p.path);
      const edges = await page.evaluate((visibleSrc) => {
        const visible = new Function(`return (${visibleSrc.trim()})`)() as (el: Element) => boolean;
        const main = document.querySelector("main")!;
        const mainLeft = main.getBoundingClientRect().left;
        const out = new Set<number>();
        for (const el of main.querySelectorAll("h1, h2, h3")) {
          if (!visible(el)) continue;
          // Headings inside a horizontally scrolled strip or a centred state
          // are not on the page's edge by design.
          if (el.closest("[data-hl-scroll-x], [role=tabpanel][inert], .text-center, [role=status]")) continue;
          const cs = getComputedStyle(el);
          if (cs.textAlign === "center") continue;
          out.add(Math.round(el.getBoundingClientRect().left - mainLeft));
        }
        return [...out].sort((a, b) => a - b);
      }, VISIBLE_IN_MAIN);
      expect(edges.length, `heading left edges: ${edges.join(", ")}px`).toBeLessThanOrEqual(2);
    });

    test("no bordered box inside another", async ({ page }) => {
      await open(page, p.path);
      const nested = await page.evaluate((visibleSrc) => {
        const visible = new Function(`return (${visibleSrc.trim()})`)() as (el: Element) => boolean;
        const boxed = (el: Element) => {
          const cs = getComputedStyle(el);
          const border = ["Top", "Right", "Bottom", "Left"].filter(
            (s) => parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`)) > 0 && cs.getPropertyValue(`border-${s.toLowerCase()}-style`) !== "none",
          ).length;
          if (border < 3 || parseFloat(cs.borderTopLeftRadius) <= 2) return false;
          // A box is a panel: block-level and big enough to hold content.
          // Badges, chips and the dots inside a row are marks, not boxes.
          if (cs.display.startsWith("inline")) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 120 && r.height >= 40;
        };
        // Controls are boxes by nature, and a sheet is its own surface.
        const exempt = "input, select, textarea, button, a, [role=button], [role=status], dialog, [data-allow-nest], kbd, code";
        const found: string[] = [];
        for (const el of document.querySelectorAll("main *")) {
          if (!visible(el) || !boxed(el) || el.matches(exempt) || el.closest("dialog")) continue;
          let up = el.parentElement;
          while (up && up.tagName !== "MAIN") {
            if (boxed(up) && !up.matches(exempt)) {
              found.push(`${up.tagName.toLowerCase()}.${String(up.className).split(" ").slice(0, 2).join(".")} > ${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 2).join(".")}`);
              break;
            }
            up = up.parentElement;
          }
        }
        return found.slice(0, 8);
      }, VISIBLE_IN_MAIN);
      expect(nested, "boxes nested inside boxes").toEqual([]);
    });

    test("every control is at least 44 by 44", async ({ page }) => {
      await open(page, p.path);
      const small = await page.evaluate((visibleSrc) => {
        const visible = new Function(`return (${visibleSrc.trim()})`)() as (el: Element) => boolean;
        const out: string[] = [];
        const controls = document.querySelectorAll(
          "main a[href], main button, main [role=button], main [role=tab], main input:not([type=hidden]), main select, main summary",
        );
        for (const el of controls) {
          if (!visible(el)) continue;
          // Inline text links are exempt (WCAG 2.5.8), as are links in a run of prose.
          if (el.matches("a") && (getComputedStyle(el).display === "inline" || el.closest("p, figcaption"))) continue;
          if ((el as HTMLElement).closest("[data-hl-target-exempt]")) continue;
          // The hit area may be larger than the box (a ::before inset or a padded parent label).
          const r = el.getBoundingClientRect();
          const label = el.closest("label");
          const lr = label?.getBoundingClientRect();
          const w = Math.max(r.width, lr?.width ?? 0);
          const h = Math.max(r.height, lr?.height ?? 0);
          // .hl-hit and friends draw a larger, invisible hit area on a pseudo-element.
          const extended = [el, label].filter(Boolean).some((host) => (["::before", "::after"] as const).some((pseudo) => {
            const ps = getComputedStyle(host!, pseudo);
            return ps.content !== "none" && ps.position === "absolute" && parseFloat(ps.width) >= 44 && parseFloat(ps.height) >= 44;
          }));
          if ((w < 44 || h < 44) && !extended) {
            const name = (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30);
            out.push(`${name} (${Math.round(w)}×${Math.round(h)})`);
          }
        }
        return out.slice(0, 12);
      }, VISIBLE_IN_MAIN);
      expect(small, "controls under 44px").toEqual([]);
    });

    for (const scheme of ["light", "dark"] as const) {
      test(`text contrast holds in ${scheme}`, async ({ page }) => {
        await pickTheme(page, scheme);
        await open(page, p.path);
        const result = await new AxeBuilder({ page }).include("main").withRules(["color-contrast"]).analyze();
        const lines = result.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")}: ${n.any[0]?.message ?? v.help}`));
        expect(lines.slice(0, 10), "contrast below 4.5:1").toEqual([]);
      });
    }

    test("the end of the page clears the dock", async ({ page }) => {
      await open(page, p.path);
      // The app scrolls inside <main>, not the window.
      await page.evaluate(() => {
        const main = document.querySelector("main")!;
        main.scrollTop = main.scrollHeight;
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      await page.waitForTimeout(300);
      const gap = await page.evaluate((visibleSrc) => {
        const visible = new Function(`return (${visibleSrc.trim()})`)() as (el: Element) => boolean;
        const dock = [...document.querySelectorAll("nav[data-hl-dock]")].find((d) => d.getBoundingClientRect().height > 0);
        if (!dock) return null;
        const main = document.querySelector("main")!;
        const items = [...main.querySelectorAll("*")].filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.height === 0 || r.right <= 0 || r.left >= window.innerWidth) return false;
          if (getComputedStyle(el).position === "fixed" || el.closest(".sr-only")) return false;
          return el.children.length === 0 && (el.textContent ?? "").trim() !== "" && visible(el);
        });
        const last = Math.max(...items.map((el) => el.getBoundingClientRect().bottom));
        return Math.round(dock.getBoundingClientRect().top - last);
      }, VISIBLE_IN_MAIN);
      if (gap !== null) expect(gap, "the last line of content ends under the dock").toBeGreaterThanOrEqual(0);
    });

    test("no sideways scroll at 320px", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await open(page, p.path);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, "page wider than the screen").toBeLessThanOrEqual(0);
    });

    /* WCAG 1.4.4: text at 200% still fits. Type is in rem, so doubling the
       root size is what a phone's largest text setting does to it. */
    test("no sideways scroll with text at 200%", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, p.path);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      await page.waitForTimeout(100);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, "page wider than the screen at 200% text").toBeLessThanOrEqual(0);
    });
  });
}

/*
 * Visual regression: six key screens × three widths × two themes. The first
 * run writes the baselines (e2e/mobile-audit/audit.spec.ts-snapshots); later
 * runs compare against them. Dynamic text (times, "3 min ago") is masked.
 */
const SHOTS = PAGES.slice(0, 6);
/* The theme is the person's pick (dark by default), not the device's. */
function pickTheme(page: Page, scheme: "light" | "dark") {
  return page.context().addCookies([{ name: "hl-theme", value: scheme, url: test.info().project.use.baseURL! }]);
}

const WIDTHS = [320, 390, 430];
for (const scheme of ["light", "dark"] as const) {
  for (const width of WIDTHS) {
    for (const p of SHOTS) {
      test(`screenshot ${p.name} ${width} ${scheme}`, async ({ page }) => {
        await pickTheme(page, scheme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await open(page, p.path);
        await expect(page).toHaveScreenshot(`${p.name}-${width}-${scheme}.png`, {
          fullPage: false,
          animations: "disabled",
          caret: "hide",
          mask: [page.locator("time"), page.locator("[data-hl-relative-time]")],
          maxDiffPixelRatio: 0.02,
        });
      });
    }
  }
}
