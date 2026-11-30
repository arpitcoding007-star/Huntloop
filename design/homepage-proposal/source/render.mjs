/* eslint-disable */
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url"; import { chromium } from "playwright"; import { OUT } from "./lib.mjs"; import * as P from "./page.mjs";
const C = path.join(OUT, "concepts"), F = path.join(OUT, "source/frames"); fs.mkdirSync(C, { recursive: true }); fs.mkdirSync(F, { recursive: true });
const b = await chromium.launch(); const tmp = path.join(F, "_t.html");
const load = async (pg, h) => { fs.writeFileSync(tmp, h); await pg.goto(pathToFileURL(tmp).href); await pg.evaluate(() => document.fonts.ready); };
const V = [["desktop", 1440, 1.5], ["tablet", 834, 2], ["mobile", 390, 2]];
for (const [n, w, d] of V) { const pg = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: d });
  for (const theme of ["light", "dark"]) { await load(pg, P.html({ theme })); const o = await pg.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("svg")).map((e) => e.className + ":" + (e.textContent || "").slice(0, 30)).slice(0, 6)); const clip = await pg.evaluate(() => [...document.querySelectorAll(".pane,.chip,.lv i,.btn,.winbar,.ph,.kv,.box,.vis>div")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ":" + e.textContent.slice(0, 40)).slice(0, 12)); console.log(n, theme, await pg.evaluate(() => document.body.scrollHeight), o, clip);
    await pg.screenshot({ path: path.join(C, `homepage-${n}-${theme}.png`), fullPage: true });
    for (const e of await pg.$$("[data-s]")) { const id = await e.getAttribute("data-s"); if (id !== "herowin") await e.screenshot({ path: path.join(F, `${id}-${n}-${theme}.png`) }); } }
  await pg.close(); }
// states
const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.25 });
const frame = async (name, st, inner, w = 1440, pad = 24) => { await pg.setViewportSize({ width: w, height: 900 }); const band = st.band; await load(pg, P.html(st, `<div id="x" ${band ? 'data-theme="dark" style="background:#111;color:var(--hl-text);' : 'style="background:var(--hl-panel);'}padding:${pad}px">${inner}</div>`)); await (await pg.$("#x")).screenshot({ path: path.join(F, name + ".png") }); };
for (const theme of ["light", "dark"]) { for (let i = 1; i <= 5; i++) await frame(`st-hero-${i}-${theme}`, { theme }, P.heroWin({ ...P.DEF, hero: i }), 1200);
  for (let i = 0; i < 4; i++) await frame(`st-ev-${i}-${theme}`, { theme }, P.evidence({ ...P.DEF, ev: i }), 1120);
  for (const i of [0, 4, 7]) await frame(`st-dim-${i}-${theme}`, { theme }, P.score({ ...P.DEF, dim: i }), 1120);
  for (const i of [0, 2, 5]) await frame(`st-lv-${i}-${theme}`, { theme }, P.outreach({ ...P.DEF, level: i }), 1120);
  for (const i of [1, 2, 3]) await frame(`st-learn-${i}-${theme}`, { theme }, P.learnGate({ ...P.DEF, learn: i }), 1120); }
for (let i = 0; i < 4; i++) await frame(`st-vis-${i}`, { theme: "dark", band: 1 }, P.exchange({ ...P.DEF, vis: i }), 1120);
for (const i of [2, 3]) await frame(`st-intro-${i}`, { theme: "dark", band: 1 }, P.exchange({ ...P.DEF, vis: 3, intro: i }), 1120);
for (let i = 0; i <= 8; i++) { const { spiral } = await import("./lib.mjs"); await frame(`st-loop-${i}`, { theme: "dark", band: 1 }, spiral({ step: Math.min(i, 7), gate: i === 8, score: i >= 3 ? "92" : "" }), 560, 10); }
await frame("st-loop-closed", { theme: "dark", band: 1 }, P.loop({ ...P.DEF, loop: 7, gate: true }), 1440, 0);
await frame("st-launch-A", { theme: "light" }, P.body({ launch: "A" }).match(/<header[\s\S]*?<\/header>|<section class="hero"[\s\S]*?<div class="win"/g).map((x) => x.replace('<div class="win"', "")).join("") + "</div></section><div style=height:44px></div>", 1280, 0);
await frame("st-launch-B", { theme: "light" }, P.body({ launch: "B" }).match(/<header[\s\S]*?<\/header>|<section class="hero"[\s\S]*?<div class="win"/g).map((x) => x.replace('<div class="win"', "")).join("") + "</div></section><div style=height:44px></div>", 1280, 0);
await b.close(); fs.rmSync(tmp);
