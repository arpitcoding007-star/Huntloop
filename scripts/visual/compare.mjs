/**
 * A screen beside its approved mock, at the same size, to be read as one
 * picture: `node scripts/visual/compare.mjs <out.jpg> <mock>=<route>[@phone][@dark] …`
 * Mock pictures are read from visual-shots/mock (git-ignored). Add
 * `~<js using page>` to a pair to press something first.
 */
/* global document */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import process from "node:process";
import { chromium } from "playwright";

process.env.LIVE_PORT_SHIFT ??= "400";
const { APP: ADDRESS } = await import("../../e2e-live/ports.mjs");
const APP = ADDRESS.replace("127.0.0.1", "localhost");
const w = JSON.parse(readFileSync("visual-shots/workspace.json", "utf8"));
const [out, ...pairs] = process.argv.slice(2);
mkdirSync("visual-shots/pairs", { recursive: true });
const browser = await chromium.launch();
const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor;

const rows = await Promise.all(pairs.map(async (pair) => {
  const [spec, code] = pair.split("~");
  const mock = spec.slice(0, spec.indexOf("="));
  const rest = spec.slice(spec.indexOf("=") + 1);
  const [route, ...flags] = rest.split("@");
  const phone = flags.includes("phone");
  const theme = flags.includes("dark") ? "dark" : "light";
  const who = flags.find((f) => w.people[f]) ?? (route.startsWith("/") ? null : "owner");
  const size = phone ? { width: 390, height: 844 } : { width: 1440, height: Number(flags.find((f) => /^h\d+$/.test(f))?.slice(1) ?? 1000) };
  const context = await browser.newContext({ viewport: size, colorScheme: theme, reducedMotion: "reduce", hasTouch: phone, isMobile: phone });
  const base = who ? APP : ADDRESS;
  const chunks = who ? w.people[who].session.match(/.{1,3000}/g) : [];
  await context.addCookies([{ name: "hl-theme", value: theme, url: base }, ...chunks.map((value, i) => ({ name: chunks.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", value, url: base }))]);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log(mock, "error:", e.message.slice(0, 600)));
  await page.goto(base + (route.startsWith("/") ? route : `/${who === "starter" ? w.empty : w.slug}/${route.replace(":opp", w.ids.opportunity).replace(":company", w.ids.company)}`));
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined);
  await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"), null, { timeout: 15_000 }).catch(() => undefined);
  if (code) await new AsyncFunction("page", "w", code)(page, w).catch((e) => console.log(mock, "could not press:", e.message.slice(0, 200)));
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const file = `visual-shots/pairs/${mock}.png`;
  await page.screenshot({ path: file });
  await context.close();
  return { mock, file, width: size.width };
}));

const data = (f) => (existsSync(f) ? `data:image/png;base64,${readFileSync(f).toString("base64")}` : "");
const sheet = await browser.newPage({ viewport: { width: 2 * Math.max(...rows.map((r) => r.width)) + 60, height: 800 } });
await sheet.setContent(`<style>body{margin:0;padding:16px;background:#777;font:600 22px system-ui}div{display:flex;gap:20px;align-items:flex-start;margin-bottom:20px}figure{margin:0}</style>${rows.map((r) => `<div><figure>Mock: ${r.mock}<br><img src="${data(`visual-shots/mock/${r.mock}.png`)}"></figure><figure>Built<br><img src="${data(r.file)}"></figure></div>`).join("")}`);
await sheet.waitForTimeout(300);
await sheet.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 80 });
await browser.close();
