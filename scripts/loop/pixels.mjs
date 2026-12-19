/**
 * Pixel helpers for Loop's sprite build: read the six source poses out of the
 * supplied CSS, edit them as grids, and write PNGs with no dependencies.
 *
 * A grid is { w, h, px: (string|null)[] } — one hex colour or null per pixel.
 */
import { deflateSync, inflateSync } from "node:zlib";

export const SIZE = 64;

export function blank(w = SIZE, h = SIZE) {
  return { w, h, px: new Array(w * h).fill(null) };
}

export function clone(g) {
  return { w: g.w, h: g.h, px: g.px.slice() };
}

export function get(g, x, y) {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return null;
  return g.px[y * g.w + x];
}

export function set(g, x, y, c) {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return;
  g.px[y * g.w + x] = c;
}

/** Every `.hl-loop[data-pose="x"]::before { box-shadow: ... }` block as a grid. */
export function parsePoses(css) {
  const poses = {};
  const re = /\.hl-loop(?:\[data-pose="(\w+)"\])?::before\s*\{\s*box-shadow:([^}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const name = m[1] ?? "welcome";
    const g = blank();
    const cell = /(\d+)em (\d+)em (#[0-9a-f]{6})/g;
    let c;
    while ((c = cell.exec(m[2]))) set(g, +c[1], +c[2], c[3]);
    poses[name] = g;
  }
  return poses;
}

/** Copy a rectangle of `src` onto `dst`, shifted by (dx, dy). null pixels in src are skipped. */
export function blit(dst, src, sx, sy, w, h, dx, dy, { clear = false } = {}) {
  const buf = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) buf.push(get(src, sx + x, sy + y));
  if (clear) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(dst, sx + x, sy + y, null);
  let i = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = buf[i++];
      if (c) set(dst, dx + x, dy + y, c);
    }
}

/** Move a rectangle within one grid by (ox, oy), clearing where it was. */
export function move(g, x, y, w, h, ox, oy) {
  blit(g, clone(g), x, y, w, h, x + ox, y + oy, { clear: true });
}

/** Stamp a small text sprite ("." is transparent, letters index `key`). */
export function stamp(g, rows, x, y, key) {
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch === "." || ch === " ") return;
      const c = key[ch];
      if (!c) throw new Error(`no colour for "${ch}"`);
      set(g, x + i, y + j, c);
    });
  });
}

export function recolour(g, map) {
  return { w: g.w, h: g.h, px: g.px.map((c) => (c ? (map[c] ?? c) : c)) };
}

export function flipX(g) {
  const o = blank(g.w, g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) set(o, g.w - 1 - x, y, get(g, x, y));
  return o;
}

/** A one-pixel rim around the art, for dark grounds where the navy outline would vanish. */
export function rim(g, colour) {
  const o = clone(g);
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      if (get(g, x, y)) continue;
      if (get(g, x - 1, y) || get(g, x + 1, y) || get(g, x, y - 1) || get(g, x, y + 1)) set(o, x, y, colour);
    }
  return o;
}

/** Lay frames side by side into one strip. */
export function strip(frames) {
  const w = frames[0].w;
  const h = frames[0].h;
  const o = blank(w * frames.length, h);
  frames.forEach((f, i) => blit(o, f, 0, 0, w, h, i * w, 0));
  return o;
}

export function scale(g, k) {
  const o = blank(g.w * k, g.h * k);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) set(o, x, y, get(g, (x / k) | 0, (y / k) | 0));
  return o;
}

export function background(g, colour) {
  return { w: g.w, h: g.h, px: g.px.map((c) => c ?? colour) };
}

/* ── PNG ─────────────────────────────────────────────────────────────── */

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** An indexed-colour PNG (palette + 1-bit transparency): the smallest honest encoding for pixel art. */
export function png(g) {
  const colours = [...new Set(g.px.filter(Boolean))];
  if (colours.length > 255) throw new Error("too many colours");
  const index = new Map(colours.map((c, i) => [c, i + 1]));
  const plte = Buffer.alloc((colours.length + 1) * 3);
  /* "#rrggbbaa" carries its own alpha (the ground shadow); everything else is opaque. */
  const trns = Buffer.alloc(colours.length + 1, 255);
  trns[0] = 0;
  colours.forEach((c, i) => {
    plte[(i + 1) * 3] = parseInt(c.slice(1, 3), 16);
    plte[(i + 1) * 3 + 1] = parseInt(c.slice(3, 5), 16);
    plte[(i + 1) * 3 + 2] = parseInt(c.slice(5, 7), 16);
    if (c.length === 9) trns[i + 1] = parseInt(c.slice(7, 9), 16);
  });
  const raw = Buffer.alloc((g.w + 1) * g.h);
  for (let y = 0; y < g.h; y++) {
    raw[y * (g.w + 1)] = 0;
    for (let x = 0; x < g.w; x++) {
      const c = g.px[y * g.w + x];
      raw[y * (g.w + 1) + 1 + x] = c ? index.get(c) : 0;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(g.w, 0);
  ihdr.writeUInt32BE(g.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 3;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("PLTE", plte),
    chunk("tRNS", trns),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Decode an 8-bit indexed PNG (the supplied motion sheet) into a grid. */
export function readIndexedPng(buf) {
  let p = 8;
  let w = 0;
  let h = 0;
  let plte = [];
  let trns = [];
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("ascii", p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 3 || data[12] !== 0) throw new Error("only 8-bit indexed, non-interlaced PNGs");
    }
    if (type === "PLTE") for (let i = 0; i < len; i += 3) plte.push("#" + [data[i], data[i + 1], data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join(""));
    if (type === "tRNS") trns = [...data];
    if (type === "IDAT") idat.push(data);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const out = blank(w, h);
  const stride = w + 1;
  const prev = new Uint8Array(w);
  const cur = new Uint8Array(w);
  for (let y = 0; y < h; y++) {
    const f = raw[y * stride];
    for (let x = 0; x < w; x++) {
      const v = raw[y * stride + 1 + x];
      const a = x ? cur[x - 1] : 0;
      const b = prev[x];
      const c = x ? prev[x - 1] : 0;
      let r = v;
      if (f === 1) r = v + a;
      else if (f === 2) r = v + b;
      else if (f === 3) r = v + ((a + b) >> 1);
      else if (f === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      cur[x] = r & 0xff;
    }
    for (let x = 0; x < w; x++) {
      const i = cur[x];
      const alpha = trns[i] ?? 255;
      out.px[y * w + x] = alpha === 0 ? null : plte[i];
    }
    prev.set(cur);
  }
  return out;
}

/** Cut one w × h cell out of a sheet. */
export function cell(sheet, col, row, w, h) {
  const o = blank(w, h);
  blit(o, sheet, col * w, row * h, w, h, 0, 0);
  return o;
}
