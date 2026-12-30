/**
 * One screen, driven by hand: `node scripts/visual/try.mjs <route> <out.png> '<js using page>' [phone] [dark]`.
 * For checking what a picture of a page at rest cannot show: a readout, an open menu, a dialog.
 */
import { readFileSync } from "node:fs";
import process from "node:process";
import { chromium } from "playwright";

process.env.LIVE_PORT_SHIFT ??= "400";
const { APP: ADDRESS } = await import("../../e2e-live/ports.mjs");
/* By name: the dev server only answers its own page, scripts included, on localhost. */
const APP = ADDRESS.replace("127.0.0.1", "localhost");
const w = JSON.parse(readFileSync("test-results/visual/workspace.json", "utf8"));
const [route, out, code, ...flags] = process.argv.slice(2);
const phone = flags.includes("phone");
const theme = flags.includes("dark") ? "dark" : "light";
const who = flags.find((f) => w.people[f]) ?? "owner";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, colorScheme: theme, reducedMotion: "reduce", hasTouch: phone, isMobile: phone });
const chunks = w.people[who].session.match(/.{1,3000}/g);
await context.addCookies([{ name: "hl-theme", value: theme, url: APP }, ...chunks.map((value, i) => ({ name: chunks.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", value, url: APP }))]);
const page = await context.newPage();
page.on("pageerror", (e) => console.log("error:", e.message.slice(0, 2600)));
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 400)));
await page.goto(APP + (route.startsWith("/") ? route : `/${who === "starter" ? w.empty : w.slug}/${route}`));
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => undefined);
await new (Object.getPrototypeOf(async () => undefined).constructor)("page", "w", code ?? "")(page, w);
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.screenshot({ path: out });
await browser.close();
