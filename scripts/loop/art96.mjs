/**
 * Loop's frames on the 96 × 72 motion stage. The supplied sheet
 * (design/loop/source/loop-motion.css) draws fishing and six actions in full;
 * every other action is built here on the same figure, so Loop looks the same
 * whatever it is doing.
 *
 * Coordinates are on the stage; the figure stands with its feet on row 59.
 * Colours are the sheet's own; build.mjs recolours to Huntloop's palette.
 */
import { blank, blit, cell, clone, get, set } from "./pixels.mjs";

/* The sheet's colours, by letter. */
export const C = {
  K: "#05050c", // outline
  k: "#070c1d", // outline, prop
  N: "#192044", // coat
  n: "#0d1124",
  m: "#263369",
  b: "#304fc2",
  B: "#4368ff",
  a: "#203a8c", // sleeve
  e: "#4775ff",
  o: "#f77508", // scarf + hatband
  O: "#ff9e19",
  A: "#ff9c19", // sparkle
  r: "#b94a05",
  h: "#452221", // hair
  H: "#834331",
  c: "#c56a3e",
  s: "#f39c60", // skin
  S: "#ffc58a",
  y: "#e34739", // mouth
  w: "#faffff", // paper
  l: "#a2cedd", // glass
  d: "#55dbff", // screen light
  z: "#128ec8",
  g: "#8497bc", // metal
  G: "#97a9ce",
  D: "#a3bad6",
  L: "#4a5169",
  E: "#0b9966", // check
  F: "#4cdba4",
  j: "#ffe15e", // bulb
  R: "#ff6047",
};

export const W = 96;
export const H = 72;

/* Where things are on the rest pose (welcome, frame 0). */
export const EYES = { y0: 33, y1: 37, left: [42, 43], right: [50] };
const MOUTH = { x: 45, y: 38, w: 4, h: 3 };
/** The side hand, where held props go. */
export const HAND = { x: 55, y: 47 };
/** The scarf's loose end: borrowed frame by frame from the welcome clip so it flutters the same way. */
const SCARF = { x: 27, y: 40, w: 10, h: 11 };

export const fill = (g, x, y, w, h, c) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(g, x + i, y + j, c);
};
export const erase = (g, x, y, w, h) => fill(g, x, y, w, h, null);
export function draw(g, rows, x, y, { under = false } = {}) {
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === "." || ch === " ") return;
      if (under && get(g, x + i, y + j)) return;
      const c = C[ch];
      if (!c) throw new Error(`no colour "${ch}"`);
      set(g, x + i, y + j, c);
    }),
  );
  return g;
}
export function shift(g, x, y, w, h, dx, dy) {
  const src = clone(g);
  erase(g, x, y, w, h);
  blit(g, src, x, y, w, h, x + dx, y + dy);
  return g;
}
/** Move the whole figure (and its floor shadow) by dx. */
export function slide(g, dx) {
  const o = blank(W, H);
  blit(o, g, 0, 0, W, H, dx, 0);
  return o;
}

export function source(sheet) {
  const frame = (i) => cell(sheet, i % 24, (i / 24) | 0, W, H);
  const welcome = (i) => frame(672 + i);
  const rest = welcome(0);
  return { frame, welcome, rest };
}

/* ── Face ─────────────────────────────────────────────────────────── */

export function blink(g, { happy = false } = {}) {
  const xs = [...EYES.left, ...EYES.right];
  for (const x of xs) for (let y = EYES.y0; y <= EYES.y1; y++) set(g, x, y, C.S);
  if (happy) {
    draw(g, ["K..K", ".KK."], 41, 35);
    draw(g, ["K.K", ".K."], 49, 35);
  } else {
    for (const x of xs) set(g, x, EYES.y1, C.K);
  }
  return g;
}

/** Eyes to one side (dx), up (dy −1) or down (dy 1). */
export function look(g, dx = 0, dy = 0) {
  const xs = [...EYES.left, ...EYES.right];
  for (const x of xs) for (let y = EYES.y0; y <= EYES.y1; y++) set(g, x, y, C.S);
  const top = EYES.y0 + Math.max(0, dy) + (dy < 0 ? -1 : 0);
  const n = EYES.y1 - EYES.y0 + (dy ? 0 : 1);
  for (const x of xs) for (let y = top; y < top + n; y++) set(g, x + dx, y, C.K);
  return g;
}

export function mouth(g, kind) {
  fill(g, MOUTH.x, MOUTH.y, MOUTH.w, MOUTH.h, C.S);
  const at = (rows, dy = 0) => draw(g, rows, MOUTH.x, MOUTH.y + dy);
  if (kind === "smile") at(["K..K", ".KK."], 1);
  if (kind === "flat") at(["KKKK"], 1);
  if (kind === "worry") at([".KK.", "K..K"], 1);
  if (kind === "o") at([".KK.", "KyyK", ".KK."]);
  if (kind === "yawn") at(["KKKK", "KyyK", "KyyK"]);
  return g;
}

/* ── Body ─────────────────────────────────────────────────────────── */

/** Breathe in: everything above the belt rises a pixel, the coat stretches to meet it. */
export function breathe(g) {
  const row = [...Array(W)].map((_, x) => get(g, x, 52));
  shift(g, 0, 0, W, 53, 0, -1);
  row.forEach((c, x) => c && set(g, x, 52, c));
  return g;
}

/** Shoulders up, head sunk a pixel: a shrug. */
export function hunch(g) {
  return shift(g, 30, 15, 36, 28, 0, 1);
}

/** The scarf's end as it is in welcome frame `i`. */
export function scarf(g, src, i) {
  const from = src.welcome(i % 48);
  erase(g, SCARF.x, SCARF.y, SCARF.w, SCARF.h);
  blit(g, from, SCARF.x, SCARF.y, SCARF.w, SCARF.h, SCARF.x, SCARF.y);
  return g;
}

/** A foot off the ground: left or right, `up` pixels, `fwd` pixels forward. */
export function lift(g, side, up = 1, fwd = 1) {
  if (side === "left") shift(g, 33, 55, 14, 5, fwd, -up);
  else shift(g, 47, 54, 13, 6, fwd, -up);
  return g;
}

/** The side hand swung forward (+) or back (−). */
export function swing(g, dx) {
  return shift(g, 52, 43, 10, 10, dx, 0);
}

/* ── Props, in the sheet's colours ────────────────────────────────── */

export const PROP = {
  question: [".kkk.", "kwwwk", "k.kwk", "..kwk", ".kwk.", ".kk..", ".kwk.", ".kk.."],
  exclaim: ["kk", "kR", "kR", "kR", "kk", "kR", "kk"],
  drop: [".k.", "kdk", "kdk", ".k."],
  bulbOff: [".kkk.", "kGDGk", "kDwDk", "kGDGk", ".kgk.", ".kLk."],
  bulbOn: [".kkk.", "kjwjk", "kwjwk", "kjwjk", ".kgk.", ".kLk."],
  rays: ["j...j", ".....", "j...j"],
  envelope: ["kkkkkkk", "kwDwDwk", "kwwDwwk", "kwwwwwk", "kkkkkkk"],
  envelopeBack: ["kkkkkkk", "kwwwwwk", "kDwwwDk", "kwDwDwk", "kkkkkkk"],
  envelopeOpen: [".kkkkk.", "kwwwwwk", "kwwwwwk", "kwwwwwk", "kkkkkkk"],
  paper: ["kkkk", "kwwk", "kwDk", "kwwk", "kkkk"],
  stamp: [".kk.", ".kk.", "kooK", "kkkk"],
  mark: ["EE", "EE"],
  book: ["kkkkkkk", "kbbbbbk", "kbBbbbk", "kbbbbbk", "kbbbbbk", "kkkkkkk"],
  bookOpen: ["kkkkkkkkkk", "kwwwkwwwwk", "kwDwkwSwDk", "kwwwkwbwwk", "kwDwkwwwDk", "kkkkkkkkkk"],
  bookTurn: ["kkkkk.kkkk", "kwwwkkwwwk", "kwDwkwkwDk", "kwwwkwkwwk", "kwDwkkwwDk", "kkkkkkkkkk"],
  card: ["kkkkk", "kwhwk", "kwSwk", "kbbbk", "kkkkk"],
  cardB: ["kkkkk", "kwHwk", "kwSwk", "kooOk", "kkkkk"],
  folder: ["kkk....", "kmmkkkk", "kbbbbbk", "kbBbbbk", "kbbbbbk", "kkkkkkk"],
  folderOpen: ["kkk....", "kmmkkkk", "kwwwwwk", "kbbbbbk", "kbBbbbk", "kkkkkkk"],
  flag: ["kkkkk", "kOOOk", "koook", "kkkkk"],
  flagWave: ["kkkk.", "kOOOk", "kooOk", ".kkkk"],
  watch: ["kk", "kd"],
  browser1: ["kk", "kk", "kk", "kk", "kk", "kk", "kk"],
  z: ["kkk", "..k", ".k.", "kkk"],
  zs: ["kk", "kk"],
  dots: ["k.k.k"],
  /** The browser panel at full width; it unfolds column by column. */
  browser: [
    "kkkkkkkkkkkkk",
    "kOOOOOOOOOOOk",
    "kwwwwwwwwwwwk",
    "kwGGGwwDDDDwk",
    "kwwwwwwwwwwwk",
    "kwDDDDDwGGGwk",
    "kwwwwwwwwwwwk",
    "kwGGGGwDDDDwk",
    "kwwwwwwwwwwwk",
    "kkkkkkkkkkkkk",
  ],
};

/** The browser panel, `cols` columns of it showing (it unfolds from the left edge). */
export function browser(g, x, y, cols, scroll = 0) {
  const full = PROP.browser.map((r) => r);
  /* Scrolling: the content rows (2–8) move up, wrapping. */
  const body = full.slice(2, 9);
  const rolled = body.map((_, i) => body[(i + scroll) % body.length]);
  const rows = [full[0], full[1], ...rolled, full[9]];
  const w = Math.max(2, Math.min(13, cols));
  draw(g, rows.map((r) => r.slice(0, w - 1) + "k"), x, y);
  return g;
}

/** A thing held in the side hand, behind the fingers. */
export function hold(g, rows, dx = 0, dy = 0) {
  return draw(g, rows, HAND.x + 1 + dx, HAND.y - rows.length + 3 + dy, { under: true });
}

/** Confetti for frame t (falls and drifts). */
export function confetti(g, t, n = 14) {
  const cols = ["o", "O", "b", "w", "E", "d"];
  for (let i = 0; i < n; i++) {
    const x0 = (i * 37 + 11) % 90;
    const y = ((i * 13) % 20) + t * 2 - 4;
    if (y < 0 || y > 56) continue;
    const x = x0 + (((t + i) % 3) - 1);
    const c = C[cols[i % cols.length]];
    set(g, x, y, c);
    if ((t + i) % 2) set(g, x + 1, y, c);
    else set(g, x, y + 1, c);
  }
  return g;
}
