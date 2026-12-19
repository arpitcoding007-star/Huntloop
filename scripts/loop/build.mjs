#!/usr/bin/env node
/**
 * Builds Loop's sprite strips from the supplied motion sheet.
 *
 *   node scripts/loop/build.mjs                    write strips, manifest, contact sheets
 *   node scripts/loop/build.mjs --check            fail if committed output is stale
 *   node scripts/loop/build.mjs --preview=a,b --out=file.png   a 3× strip of some clips, nothing else
 *
 * In:  design/loop/source/loop-motion.css (96 × 72 frames, 12 fps, PNG embedded)
 * Out: apps/web/public/loop/<clip>.png        one strip per clip, for light grounds
 *      apps/web/public/loop/<clip>.dark.png   the same with a soft rim, for dark grounds
 *      apps/web/lib/loop/manifest.generated.ts clips, frame counts, choreography, hashes
 *      design/loop/contact-{light,dark}.png   every frame, for review
 *
 * Why strips and not the supplied CSS: the supplied file inlines a 2304 × 2880
 * sheet (~290 KB of CSS) that every page would parse even to show one pose,
 * and the box-shadow version repaints ~2,500 shadows per pose change. A strip
 * per clip loads only when that clip first plays, and a frame change is one
 * background-position.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { background, blank, blit, png, recolour, rim, scale, strip } from "./pixels.mjs";
import { readMotionSource } from "./motion-source.mjs";
import { buildClips, CHOREOGRAPHY, REACTION } from "./clips.mjs";
import { C } from "./art96.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SRC = join(ROOT, "design/loop/source/loop-motion.css");
const PUBLIC = join(ROOT, "apps/web/public/loop");
const MANIFEST = join(ROOT, "apps/web/lib/loop/manifest.generated.ts");
const DESIGN = join(ROOT, "design/loop");

/**
 * Huntloop's colours (owner, 19 Dec 2026: "just use Huntloop colors"). The
 * scarf and hatband take the brand blues (#2F6BFF, #1D4FC0, #8AA5DC) in
 * place of the source orange, and so do the sparkles; the coat keeps its
 * navy, lit with the Meridian blue (#3F63BD). Skin, hair, the dock and the
 * fish keep their natural colours.
 */
export const PALETTE = {
  [C.o]: "#2f6bff",
  [C.O]: "#8aa5dc",
  [C.A]: "#8aa5dc",
  [C.r]: "#1d4fc0",
  [C.b]: "#2c4697",
  [C.B]: "#3f63bd",
  [C.e]: "#3f63bd",
  [C.E]: "#0a6743",
  "#ad5420": "#1d4fc0",
};

/** Around Loop on dark grounds, where the navy outline would sink. */
const RIM = "#3a4567";

const args = process.argv.slice(2);
const check = args.includes("--check");
const { sheet } = readMotionSource(SRC);
const clips = buildClips(sheet);

const preview = args.find((a) => a.startsWith("--preview="));
if (preview) {
  const out = args.find((a) => a.startsWith("--out="))?.slice(6);
  const rows = preview
    .slice(10)
    .split(",")
    .map((n) => {
      if (!clips[n]) throw new Error(`no clip ${n}`);
      return strip(clips[n].frames.map((f) => background(recolour(f, PALETTE), "#ffffff")));
    });
  const cols = Number(args.find((a) => a.startsWith("--cols="))?.slice(7) ?? 16);
  const cells = rows.flatMap((r) => {
    const n = r.w / 96;
    const lines = [];
    for (let i = 0; i < n; i += cols) {
      const g = blank(cols * 96, 72);
      g.px.fill("#f0f0f0");
      blit(g, r, i * 96, 0, Math.min(cols, n - i) * 96, 72, 0, 0);
      lines.push(g);
    }
    return lines;
  });
  const g = blank(cols * 96, cells.length * 72);
  cells.forEach((c, i) => blit(g, c, 0, 0, c.w, 72, 0, i * 72));
  writeFileSync(out, png(scale(g, Number(args.find((a) => a.startsWith("--scale="))?.slice(8) ?? 2))));
  process.exit(0);
}

/* Every clip the choreography names must exist. */
for (const [act, c] of Object.entries(CHOREOGRAPHY))
  for (const name of Object.values(c)) if (!clips[name]) throw new Error(`${act} names missing clip ${name}`);
for (const name of Object.values(REACTION)) if (!clips[name]) throw new Error(`missing reaction ${name}`);

const files = new Map();
const manifest = {};
const lightFrames = [];
const darkFrames = [];

for (const [name, clip] of Object.entries(clips)) {
  const frames = clip.frames.map((f) => recolour(f, PALETTE));
  const a = png(strip(frames));
  const darkFr = frames.map((f) => rim(f, RIM));
  const b = png(strip(darkFr));
  files.set(join(PUBLIC, `${name}.png`), a);
  files.set(join(PUBLIC, `${name}.dark.png`), b);
  manifest[name] = {
    frames: frames.length,
    fps: clip.fps,
    v: createHash("sha256").update(a).update(b).digest("hex").slice(0, 8),
    bytes: a.length + b.length,
  };
  lightFrames.push(frames.map((f) => background(f, "#ffffff")));
  darkFrames.push(darkFr.map((f) => background(f, "#141414")));
}

/* Contact sheets: each clip on its own rows of 24 frames, at 1×. */
const contact = (groups, ground) => {
  const lines = groups.flatMap((fr) => {
    const out = [];
    for (let i = 0; i < fr.length; i += 24) out.push(fr.slice(i, i + 24));
    return out;
  });
  const g = blank(24 * 96, lines.length * 72);
  g.px.fill(ground);
  lines.forEach((line, r) => line.forEach((f, c) => blit(g, f, 0, 0, 96, 72, c * 96, r * 72)));
  return png(g);
};
files.set(join(DESIGN, "contact-light.png"), contact(lightFrames, "#ffffff"));
files.set(join(DESIGN, "contact-dark.png"), contact(darkFrames, "#141414"));

const ts = `/* Generated by scripts/loop/build.mjs from design/loop/source/loop-motion.css — do not edit. */

/** Every frame is 96 × 72; strips run left to right. */
export const LOOP_STAGE = { w: 96, h: 72 } as const;

export const LOOP_CLIPS = ${JSON.stringify(manifest, null, 2)} as const;

export type LoopClip = keyof typeof LOOP_CLIPS;

export const LOOP_CHOREOGRAPHY = ${JSON.stringify(CHOREOGRAPHY, null, 2)} as const satisfies Record<string, Record<string, LoopClip>>;

export type LoopActivity = keyof typeof LOOP_CHOREOGRAPHY;

export const LOOP_REACTION = ${JSON.stringify(REACTION, null, 2)} as const satisfies Record<string, LoopClip>;
`;
files.set(MANIFEST, Buffer.from(ts));

let stale = 0;
for (const [path, buf] of files) {
  if (check) {
    if (path.startsWith(DESIGN)) continue;
    if (!existsSync(path) || !readFileSync(path).equals(buf)) {
      console.error(`stale: ${path}`);
      stale++;
    }
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, buf);
}
if (check && stale) process.exit(1);
const n = Object.values(manifest);
console.log(
  `${n.length} clips, ${n.reduce((t, m) => t + m.frames, 0)} frames, ${(n.reduce((t, m) => t + m.bytes, 0) / 1024).toFixed(1)} KB of strips` +
    (check ? " — up to date" : ""),
);
