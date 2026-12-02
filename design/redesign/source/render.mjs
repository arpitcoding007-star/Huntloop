/* eslint-disable */
/**
 * Renders every screen in screens.mjs to design/redesign/screens/
 * as NN-slug-light.png and NN-slug-dark.png, and writes manifest.json.
 *   node design/redesign/source/render.mjs            all screens
 *   node design/redesign/source/render.mjs 07 18      only these
 * Also reports overflow (anything wider than the viewport) per screen.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { OUT, doc } from "./lib.mjs";
import { SCREENS } from "./screens.mjs";

const only = new Set(process.argv.slice(2));
const dir = path.join(OUT, "screens");
fs.mkdirSync(dir, { recursive: true });
const tmp = path.join(OUT, "source", "_frame.html");

const browser = await chromium.launch();
const pages = {
  wide: await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }),
  mobile: await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }),
};
const problems = [];
for (const s of SCREENS) {
  if (only.size && !only.has(s.id)) continue;
  const pg = s.kind === "mobile" ? pages.mobile : pages.wide;
  for (const theme of ["light", "dark"]) {
    fs.writeFileSync(tmp, doc({ theme, body: s.html(), tagText: `${s.id} · ${s.name}` }));
    await pg.goto(pathToFileURL(tmp).href);
    await pg.evaluate(() => document.fonts.ready);
    const over = await pg.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("svg")).slice(0, 3).map((e) => `${e.tagName}.${e.className}`));
    if (over.length) problems.push(`${s.id} ${theme}: ${over.join(", ")}`);
    await pg.screenshot({ path: path.join(dir, `${s.id}-${s.slug}-${theme}.png`), fullPage: s.kind !== "app" });
  }
  console.log(s.id, s.slug);
}
await browser.close();
fs.rmSync(tmp, { force: true });
fs.writeFileSync(
  path.join(OUT, "source", "manifest.json"),
  JSON.stringify(SCREENS.map(({ id, slug, name, phase, purpose, disposition, kind }) => ({ id, slug, name, phase, purpose, disposition, kind })), null, 2),
);
console.log(problems.length ? `Overflow:\n${problems.join("\n")}` : "No overflow.");
