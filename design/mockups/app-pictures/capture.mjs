// Mockup only: capture the app's pictures as they are today, at three widths, from the demo server.
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:3101";
const out = process.argv[3] ?? "design/mockups/app-pictures/current";
const sizes = { desktop: [1440, 900], tablet: [820, 1180], phone: [390, 844] };
// name, path, selector of the picture; the card around it is captured
const shots = [
  ["home-loop", "/demo/dashboard", "[data-testid=loop-picture]"],
  ["pipeline-shape", "/demo/pipeline", "[data-testid=pipeline-shape], [role=tablist][aria-label='Pipeline stages']"],
  ["performance-funnel", "/demo/performance", "[data-testid=funnel]"],
  ["evidence-by-company", "/demo/intelligence", "[data-testid=evidence-by-company]"],
  ["opportunity-timeline", "OPP", "[data-testid=trigger-timeline]"],
  ["opportunity-score", "OPP", "[data-testid=score-parts]"],
];
const browser = await chromium.launch();
for (const theme of ["dark", "light"]) {
  for (const [size, [w, h]] of Object.entries(sizes)) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, isMobile: size === "phone", hasTouch: size === "phone" });
    await ctx.addCookies([{ name: "hl-theme", value: theme, url: base }]);
    await ctx.addInitScript((t) => { try { localStorage.setItem("hl-theme", t); document.cookie = `hl-theme=${t};path=/`; } catch {} }, theme);
    const page = await ctx.newPage();
    await page.goto(base + "/demo/opportunities", { waitUntil: "networkidle" });
    const opp = await page.locator("a[href^='/demo/opportunities/']").first().getAttribute("href");
    for (const [name, path, sel] of shots) {
      await page.goto(base + (path === "OPP" ? opp : path), { waitUntil: "networkidle" });
      const el = page.locator(sel).first();
      if (!(await el.count())) { console.log("missing", name, size); continue; }
      // widen to the nearest card so the picture is seen in its setting
      const card = name === "pipeline-shape" ? el.locator("xpath=..") : el.locator("xpath=ancestor::*[contains(@class,'rounded-lg')][1]");
      const target = (await card.count()) ? card : el;
      for (let k = 0; k < 3; k++) { try { await target.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await target.screenshot({ path: `${out}/${name}-${size}-${theme}.png` }); break; } catch { await page.waitForTimeout(1500); } }
    }
    await ctx.close();
  }
}
await browser.close();
console.log("done");
