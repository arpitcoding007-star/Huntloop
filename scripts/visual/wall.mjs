/**
 * Many screens on one picture, to look for anything out of place:
 * `node scripts/visual/wall.mjs <out.jpg> <route>[@phone][@dark][@member] …`
 * A route that starts with `/` is a public page. Says which screens scroll
 * sideways, threw, or answered with an error.
 */
/* global document */
import { readFileSync } from "node:fs";
import process from "node:process";
import { chromium } from "playwright";

process.env.LIVE_PORT_SHIFT ??= "400";
const { APP: ADDRESS } = await import("../../e2e-live/ports.mjs");
const APP = ADDRESS.replace("127.0.0.1", "localhost");
const w = JSON.parse(readFileSync("visual-shots/workspace.json", "utf8"));
const [out, ...specs] = process.argv.slice(2);
const browser = await chromium.launch();

const shots = [];
const queue = [...specs];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let spec = queue.shift(); spec; spec = queue.shift()) {
      const [route, ...flags] = spec.split("@");
      const phone = flags.includes("phone");
      const theme = flags.includes("dark") ? "dark" : "light";
      const who = flags.find((f) => w.people[f]) ?? (route.startsWith("/") ? null : "owner");
      const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: Number(flags.find((f) => /^h\d+$/.test(f))?.slice(1) ?? 1100) }, colorScheme: theme, reducedMotion: "reduce", hasTouch: phone, isMobile: phone });
      const base = who ? APP : ADDRESS;
      const chunks = who ? w.people[who].session.match(/.{1,3000}/g) : [];
      await context.addCookies([{ name: "hl-theme", value: theme, url: base }, ...chunks.map((value, i) => ({ name: chunks.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", value, url: base }))]);
      const page = await context.newPage();
      page.on("pageerror", (e) => console.log(spec, "threw:", e.message.slice(0, 2600)));
      const res = await page.goto(base + (route.startsWith("/") ? route : `/${who === "starter" ? w.empty : w.slug}/${route.replace(":opp", w.ids.opportunity).replace(":company", w.ids.company)}`)).catch((e) => console.log(spec, "failed:", e.message.slice(0, 200)));
      if (res && res.status() >= 400) console.log(spec, "answered", res.status());
      await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => undefined);
      await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"), null, { timeout: 8000 }).catch(() => undefined);
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || (document.querySelector("#main")?.scrollWidth ?? 0) > (document.querySelector("#main")?.clientWidth ?? 0) + 1)) console.log(spec, "scrolls sideways");
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      shots.push({ at: specs.indexOf(spec), spec, phone, data: (await page.screenshot({ type: "jpeg", quality: 80 })).toString("base64") });
      await context.close();
    }
  }),
);
shots.sort((a, b) => a.at - b.at);
const sheet = await browser.newPage({ viewport: { width: 2200, height: 800 } });
await sheet.setContent(`<style>body{margin:0;padding:12px;background:#777;font:600 18px system-ui;display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}figure{margin:0}img{display:block}</style>${shots.map((s) => `<figure>${s.spec}<img width="${s.phone ? 344 : 716}" src="data:image/jpeg;base64,${s.data}"></figure>`).join("")}`);
await sheet.waitForTimeout(300);
await sheet.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 82 });
await browser.close();
