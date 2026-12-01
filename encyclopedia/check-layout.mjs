/* eslint-disable */
import { chromium } from "playwright"; import { pathToFileURL } from "node:url"; import { resolve } from "node:path";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
await p.goto(pathToFileURL(resolve("encyclopedia/encyclopedia.html")).href); await p.waitForSelector("body[data-ready]", { state: "attached", timeout: 120000 });
console.log(await p.evaluate(() => [...document.querySelectorAll(".page")].map((pg, i) => { const f = pg.querySelector("footer"); if (!f) return null; const top = f.getBoundingClientRect().top; const bad = [...pg.querySelectorAll(".fill *")].filter(e => e.getBoundingClientRect().bottom > top - 1 && e.getBoundingClientRect().height > 0 && !e.closest("svg") && !e.parentElement.closest(".crop")); return bad.length ? (i + 1) + ":" + bad.slice(0, 3).map(e => e.className || e.tagName).join(",") : null; }).filter(Boolean).join(" | ") || "no overflow"));
await b.close();
