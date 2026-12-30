/**
 * Puts pictures side by side on one sheet, for reviewing.
 *
 *   node scripts/visual/sheet.mjs <out.png> <folder[,folder]> <view> <theme> name,name,… [--cols=3] [--w=640] [--h=900]
 *
 * With two folders each screen is shown as a pair: before, then after.
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const [out, folders, view, theme, names, ...rest] = process.argv.slice(2);
const opt = (n, d) => Number(rest.find((a) => a.startsWith(`--${n}=`))?.split("=")[1] ?? d);
const sets = folders.split(",");
const cols = opt("cols", sets.length > 1 ? 2 : 3);
const w = opt("w", 640);
const h = opt("h", 900);
const cells = names.split(",").flatMap((n) => sets.map((s) => {
  const file = path.resolve("visual-shots", s, `${n}.${view}.${theme}.png`);
  return `<figure><figcaption>${sets.length > 1 ? `${s === sets[0] ? "Before" : "After"} · ` : ""}${n}</figcaption>${existsSync(file) ? `<div><img src="${pathToFileURL(file).href}"></div>` : "<p>missing</p>"}</figure>`;
}));
const html = path.resolve(`visual-shots/sheet-${process.pid}.html`);
writeFileSync(html, `<style>body{margin:0;padding:16px;background:#888;font:600 15px system-ui;width:max-content}main{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:16px;align-items:start}figure{margin:0}figcaption{padding:4px 0}div{max-height:${h}px;overflow:hidden}img{width:${w}px;display:block}</style><main>${cells.join("")}</main>`);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: cols * (w + 16) + 32, height: 800 } });
await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
await page.screenshot({ path: path.resolve(out), fullPage: true, ...(/\.jpe?g$/.test(out) ? { type: "jpeg", quality: 82 } : {}) });
await browser.close();
rmSync(html);
