/**
 * Pictures of every screen, the same way each time.
 *
 *   node scripts/visual/serve.mjs                      # in one terminal
 *   node scripts/visual/shots.mjs <folder> [--seed] [--only=performance,ops]
 *        [--views=desktop,phone] [--themes=light,dark] [--as=viewer]
 *
 * `--seed` makes a fresh invented workspace (seed.mjs) and remembers it in
 * `<out>/workspace.json`, so the pictures before and after a change are of the
 * same data. Pictures go to visual-shots/<folder>, which git ignores; Playwright empties test-results on every run.
 */
/* global window, document */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";

process.env.LIVE_PORT_SHIFT ??= "400";
const { APP: ADDRESS } = await import("../../e2e-live/ports.mjs");
/* By name: the dev server only answers its own page, scripts included, on localhost. */
const APP = ADDRESS.replace("127.0.0.1", "localhost");
const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const folder = args.find((a) => !a.startsWith("--")) ?? "shots";
const root = path.resolve("visual-shots");
const out = path.join(root, folder);
mkdirSync(out, { recursive: true });

const saved = path.join(root, "workspace.json");
let w = existsSync(saved) ? JSON.parse(readFileSync(saved, "utf8")) : null;
if (args.includes("--seed") || !w) {
  const { seed } = await import("./seed.mjs");
  w = await seed();
  writeFileSync(saved, JSON.stringify(w, null, 1));
  console.log(`seeded ${w.slug}`);
}

const IN_APP = ["dashboard", "opportunities", `opportunities/${w.ids.opportunity}`, "matches", "companies", `companies/${w.ids.company}`, "analyze", "imports", "sources", "contacts", `contacts/${w.ids.person}`, "contacts/lists", "needs-you", "outreach", "inbox", "outreach/log", "pipeline", "performance", "performance/report", "intelligence", "competitors", `competitors/${w.ids.competitor}`, "learn", "learn/experiments", "demand", "memory", "assistant", "assistant/knowledge", "updates", "exchange", "exchange/new", "exchange/supplier", "exchange/market", "team", "team/assignments", "ops", "analytics", "settings", "settings/overview", "settings/you", "settings/visibility", "settings/projects", "settings/product", "settings/icp", "settings/scoring", "settings/integrations", "settings/mailboxes", "settings/sending", "settings/usage", "settings/privacy", "settings/activity", "settings/assistants"];
const EMPTY = ["dashboard", "opportunities", "companies", "performance", "pipeline", "inbox", "outreach", "learn", "analytics", "demand", "ops"];
const PUBLIC = ["/", "/find", "/for", "/compare", "/pricing", "/changelog", "/contact", "/discover", "/login", "/signup"];

const name = (r) => r.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "id").replaceAll("/", "_").replace(/^_/, "") || "home";
const list = [
  ...IN_APP.map((r) => ({ name: name(r), url: `/${w.slug}/${r}`, who: opt("as", "owner") })),
  ...EMPTY.map((r) => ({ name: `empty-${name(r)}`, url: `/${w.empty}/${r}`, who: "starter" })),
  ...PUBLIC.map((r) => ({ name: `public-${name(r)}`, url: r, who: null })),
];
const only = opt("only", "").split(",").filter(Boolean);
const routes = only.length ? list.filter((r) => only.includes(r.name)) : list;
const VIEWS = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, phone: { width: 390, height: 844 } };

const themes = opt("themes", "light,dark").split(",");
const views = opt("views", "desktop,phone").split(",");
const jobs = themes.flatMap((theme) => views.flatMap((view) => routes.map((r) => ({ ...r, theme, view }))));
const contexts = new Map();
const browser = await chromium.launch();

/* The public site by number: by name it is the buyers' own host (HUNTLOOP_BUYER_HOST). */
/* One context for each person, theme and size, shared by the workers. */
function contextFor({ who, theme, view }) {
  const key = `${who}.${theme}.${view}`;
  if (!contexts.has(key)) contexts.set(key, (async () => {
    const context = await browser.newContext({ viewport: VIEWS[view], colorScheme: theme, reducedMotion: "reduce", hasTouch: view !== "desktop", isMobile: view === "phone" });
    await context.addCookies([APP, ADDRESS].map((url) => ({ name: "hl-theme", value: theme, url })));
    if (who) {
      const chunks = w.people[who].session.match(/.{1,3000}/g);
      await context.addCookies(chunks.map((value, i) => ({ name: chunks.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", value, url: APP })));
    }
    return context;
  })());
  return contexts.get(key);
}

async function shoot(job) {
  const page = await (await contextFor(job)).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    const res = await page.goto((job.who ? APP : ADDRESS) + job.url, { waitUntil: "load", timeout: 60_000 });
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => undefined);
    await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"), null, { timeout: 15_000 }).catch(() => errors.push("still loading after 15 seconds"));
    /* The app scrolls inside <main>: let it grow, so the picture is the whole page. */
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    const height = await page.evaluate(() => { const m = document.querySelector("#main"); return m ? m.scrollHeight + (window.innerHeight - m.clientHeight) : document.documentElement.scrollHeight; });
    const size = VIEWS[job.view];
    await page.setViewportSize({ width: size.width, height: Math.min(6000, Math.max(size.height, height)) });
    await page.waitForTimeout(150);
    const wide = await page.evaluate(() => { const m = document.querySelector("#main") ?? document.documentElement; return m.scrollWidth - m.clientWidth; });
    await page.screenshot({ path: path.join(out, `${job.name}.${job.view}.${job.theme}.png`) });
    if (errors.length || (res?.status() ?? 500) >= 400 || wide > 1) console.log(`${job.name} ${job.view} ${job.theme}: ${res?.status()} ${wide > 1 ? `scrolls sideways by ${wide}px` : ""} ${errors.join("; ")}`);
  } catch (e) {
    console.log(`${job.name} ${job.view} ${job.theme}: ${String(e).slice(0, 160)}`);
  }
  await page.close();
}

const total = jobs.length;
await Promise.all(Array.from({ length: Number(opt("workers", "12")) }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await shoot(job);
}));
await browser.close();
console.log(`${total} pictures in ${path.relative(process.cwd(), out)}`);
