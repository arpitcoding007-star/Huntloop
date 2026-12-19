/**
 * Reads the supplied motion sheet (design/loop/source/loop-motion.css): the
 * embedded 2304 × 2880 PNG (24 × 40 cells of 96 × 72) and, for every
 * `data-action`, the exact cells its keyframes step through at 12 fps.
 */
import { readFileSync } from "node:fs";
import { readIndexedPng } from "./pixels.mjs";

export const STAGE_W = 96;
export const STAGE_H = 72;
export const FPS = 12;

export function readMotionSource(cssPath) {
  const css = readFileSync(cssPath, "utf8");
  const data = css.match(/url\(data:image\/png;base64,([A-Za-z0-9+/=]+)\)/)[1];
  const sheet = readIndexedPng(Buffer.from(data, "base64"));
  const cols = sheet.w / STAGE_W;
  const rows = sheet.h / STAGE_H;
  const clips = {};
  for (const r of css.matchAll(/\.loop-motion\[data-action="([\w-]+)"\]\{--hl-name:([\w-]+);--hl-time:([\d.]+)s;--hl-count:(\w+);/g)) {
    const start = css.indexOf(`@keyframes ${r[2]}{`);
    const end = css.indexOf("}}", start);
    const body = css.slice(start, end);
    const cells = [...body.matchAll(/background-position:([\d.]+)% ([\d.]+)%/g)].map((m) => [
      Math.round((+m[1] / 100) * (cols - 1)),
      Math.round((+m[2] / 100) * (rows - 1)),
    ]);
    /* The closing 100% stop repeats the last cell; it is not a frame of its own. */
    cells.pop();
    clips[r[1]] = { cells, seconds: +r[3], infinite: r[4] === "infinite" };
  }
  return { sheet, clips };
}
