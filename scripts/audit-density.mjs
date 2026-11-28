/**
 * Density and layout audit of every demo route, at phone (375 × 812) and
 * desktop (1440 × 900) width. Written for the compact redesign
 * (design/compact-redesign/PLAN.md) and kept so the numbers can be re-taken.
 *
 *   node scripts/dev-demo.mjs                     # in one terminal
 *   node scripts/audit-density.mjs http://localhost:3101 ./density-out [--shots] [--only=settings]
 *
 * Per route it prints the page height, the side gutter and top gap before the
 * first text, every card whose text sits more than 28px inside its border
 * (FAT), nested cards, tap targets under 32px, text under 11px, and anything
 * that makes <main> — the shell's only scroller — scroll sideways. With
 * `--shots` it saves a full-page screenshot of each route.
 */
/* global window, document, NodeFilter, getComputedStyle */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3101";
const out = process.argv[3] ?? "./ux-out";
const shots = process.argv.includes("--shots");
const only = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7);
fs.mkdirSync(out, { recursive: true });

const O = "demo";
const staticRoutes = [
  "/", "/compare", "/for", "/find", "/discover", "/privacy", "/terms", "/acceptable-use",
  "/login", "/signup", "/orgs",
  "/welcome", "/welcome/company", "/welcome/goals", "/welcome/icp", "/welcome/review", "/welcome/sources", "/welcome/start", "/welcome/building",
  ...[
    "dashboard", "opportunities", "companies", "analyze", "imports", "needs-you", "outreach", "outreach/log", "inbox", "pipeline",
    "performance", "performance/report", "assistant", "intelligence", "learn", "memory", "demand",
    "exchange", "exchange/new", "exchange/intros", "exchange/updates", "exchange/supplier", "exchange/market", "exchange/privacy", "exchange/notifications",
    "sources", "competitors", "team", "team/assignments", "ops", "analytics",
    "settings", "settings/you", "settings/product", "settings/icp", "settings/scoring", "settings/integrations", "settings/activity", "settings/privacy",
  ].map((p) => `/${O}/${p}`),
];

const measure = () => {
  const vw = window.innerWidth;
  const main = document.querySelector("main") ?? document.body;
  const r = (el) => el.getBoundingClientRect();
  const visibleText = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let minL = Infinity, minT = Infinity, n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      const p = n.parentElement;
      if (!p || p.closest(".sr-only,[aria-hidden=true]")) continue;
      const cs = getComputedStyle(p);
      if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rr = range.getBoundingClientRect();
      if (!rr.width) continue;
      minL = Math.min(minL, rr.left);
      minT = Math.min(minT, rr.top);
    }
    return { minL, minT };
  };
  // Cards: bordered surfaces with radius >= 12
  const cards = [...main.querySelectorAll("section,div,article,aside,li,form")].filter((el) => {
    const cs = getComputedStyle(el);
    return parseFloat(cs.borderTopLeftRadius) >= 12 && parseFloat(cs.borderLeftWidth) >= 1 && r(el).width > 120 && r(el).height > 40;
  });
  const cardInfo = cards.map((el) => {
    const b = r(el);
    const t = visibleText(el);
    const depth = (() => { let d = 0, p = el.parentElement; while (p && p !== main) { if (cards.includes(p)) d++; p = p.parentElement; } return d; })();
    return {
      inset: Math.round(t.minL - b.left),
      top: Math.round(t.minT - b.top),
      depth,
      w: Math.round(b.width),
      label: (el.querySelector("h2,h3,h4")?.textContent ?? el.textContent).trim().slice(0, 40),
    };
  });
  const overflow = [...document.querySelectorAll("body *")].filter((el) => {
    const b = r(el);
    if (!b.width) return false;
    if (b.right <= vw + 1) return false;
    // ignore things inside a horizontal scroller
    let p = el.parentElement;
    while (p) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(cs.overflowX) && r(p).right <= vw + 1) return false; p = p.parentElement; }
    return true;
  }).slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r(el).right)}`);
  // small tap targets (mobile)
  const smallTargets = [...main.querySelectorAll("a[href],button,select,input:not([type=hidden]),[role=button]")].filter((el) => {
    const b = r(el);
    if (!b.width || !b.height) return false;
    if (el.closest("p,li p") && el.tagName === "A") return false; // inline links
    return b.height < 32 && b.width < 120;
  }).length;
  const tiny = [...main.querySelectorAll("*")].filter((el) => {
    if (!el.childNodes.length || ![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) return false;
    return parseFloat(getComputedStyle(el).fontSize) < 11;
  }).length;
  // Only <main> scrolls in the app shell, so the page's own sideways overflow
  // shows up as main being wider inside than out, not as document overflow.
  const mainOverflow = Math.max(0, Math.round(main.scrollWidth - main.clientWidth));
  const first = visibleText(main);
  const mr = r(main);
  return {
    height: Math.round(main.scrollHeight ?? document.body.scrollHeight),
    gutter: Math.round(first.minL - mr.left),
    topSpace: Math.round(first.minT - mr.top),
    cards: cardInfo.length,
    maxInset: Math.max(0, ...cardInfo.map((c) => c.inset)),
    fatCards: cardInfo.filter((c) => c.inset > 28).map((c) => `${c.label}(${c.inset}px,d${c.depth})`).slice(0, 6),
    nested: cardInfo.filter((c) => c.depth > 0).length,
    overflow,
    smallTargets,
    tiny,
    dialogs: document.querySelectorAll("dialog").length,
    mainOverflow,
  };
};

const browser = await chromium.launch();
const results = [];
const widths = [
  { name: "m", width: 375, height: 812 },
  { name: "d", width: 1440, height: 900 },
];
const discovered = new Set();
for (const vp of widths) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: "light" });
  const page = await ctx.newPage();
  const routes = [...staticRoutes];
  if (vp.name === "d") routes.push(...discovered);
  for (const route of routes) {
    if (only && !route.includes(only)) continue;
    try {
      await page.goto(base + route, { waitUntil: "networkidle", timeout: 60000 });
    } catch (e) {
      results.push({ route, vp: vp.name, error: String(e).slice(0, 120) });
      continue;
    }
    if (vp.name === "m" && route.startsWith(`/${O}/`)) {
      for (const seg of ["opportunities", "companies", "competitors", "exchange/intros", "exchange/requests"]) {
        const href = await page.evaluate((s) => {
          const a = [...document.querySelectorAll(`main a[href^="/demo/${s}/"]`)].map((x) => x.getAttribute("href")).find((h) => /^\/demo\/[a-z/-]+\/[^/?#]+$/.test(h) && !h.endsWith("/new"));
          return a ?? null;
        }, seg);
        if (href && !discovered.has(href) && discovered.size < 12) discovered.add(href);
      }
    }
    const m = await page.evaluate(measure);
    results.push({ route, vp: vp.name, ...m });
    if (shots) {
      await page.addStyleTag({ content: ".h-dvh{height:auto!important;overflow:visible!important} main{overflow:visible!important;flex:none!important} nextjs-portal{display:none!important}" });
      const file = path.join(out, `${vp.name}${route.replaceAll("/", "_") || "_home"}.png`);
      await page.screenshot({ path: file, fullPage: true });
    }
  }
  // discovered detail routes on mobile too
  if (vp.name === "m") {
    for (const route of discovered) {
      await page.goto(base + route, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
      const m = await page.evaluate(measure);
      results.push({ route, vp: vp.name, ...m });
      if (shots) {
        await page.addStyleTag({ content: ".h-dvh{height:auto!important;overflow:visible!important} main{overflow:visible!important;flex:none!important} nextjs-portal{display:none!important}" });
        await page.screenshot({ path: path.join(out, `m${route.replaceAll("/", "_")}.png`), fullPage: true });
      }
    }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(out, "results.json"), JSON.stringify(results, null, 1));
const pad = (s, n) => String(s).padEnd(n);
for (const r of results) {
  if (r.error) { console.log(`${r.vp} ${r.route} ERROR ${r.error}`); continue; }
  console.log(`${r.vp} ${pad(r.route, 38)} h=${pad(r.height, 6)} gut=${pad(r.gutter, 4)} top=${pad(r.topSpace, 4)} cards=${pad(r.cards, 3)} maxIn=${pad(r.maxInset, 4)} nest=${r.nested} small=${r.smallTargets} tiny=${r.tiny} ovf=${r.overflow.length}${r.mainOverflow ? ` MAIN-OVERFLOW=${r.mainOverflow}px` : ""}${r.fatCards.length ? " FAT:" + r.fatCards.join(";") : ""}${r.overflow.length ? " OVF:" + r.overflow.join(" | ") : ""}`);
}
