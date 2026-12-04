/**
 * The Huntloop companion's pixel art — every frame as text, drawn to one
 * small canvas. No image files: the whole cast is a few kilobytes of strings,
 * recoloured per variant, and nothing is fetched to show it.
 *
 * The stage is 24 × 16 pixels. The character stands in columns 0–11 facing
 * right; props sit in front of it, in columns 8–23. Its hand is at (8, 10),
 * which is where held props start.
 *
 * Letters are palette keys (see `PALETTE`); `.` is transparent.
 */

export const STAGE_W = 24;
export const STAGE_H = 16;

export type Variant = "male" | "female";
export type Pose = "stand" | "wave" | "blink";

/** Shared colours. `h` (hair) comes from the variant. */
export const PALETTE: Record<string, string> = {
  k: "#1d2440", // outline
  s: "#f1c7a1", // skin
  b: "#3f63bd", // Meridian blue — the jacket and cap
  B: "#8aa5dc", // brand vivid — highlights, water, charts
  w: "#ffffff",
  g: "#9aa3b5", // neutral grey — rods, boxes, gears
  p: "#2b3557", // trousers
};

export const HAIR: Record<Variant, string> = {
  male: "#3a2a22",
  female: "#8a4423",
};

const MALE_STAND = [
  "...kkkkkk...",
  "..kbbbbbbk..",
  "..kbBBbbbkkk",
  "..kkkkkkkkkk",
  "..khhssssk..",
  "..khsssksk..",
  "..khsssssk..",
  "...kssssk...",
  "...kbbbbk...",
  "..kbbBbbbk..",
  "..kbbBbbsk..",
  "..kbbbbbbk..",
  "...kppppk...",
  "...kpkkpk...",
  "...kpkkpk...",
  "..kkk..kkk..",
];

/** Long hair and a ponytail behind; everything else shared so every activity fits both. */
const FEMALE_STAND = MALE_STAND.map((row, y) => {
  if (y === 4) return ".khhhssssk..";
  if (y === 5) return ".khhsssksk..";
  if (y === 6) return ".khhsssssk..";
  if (y === 7) return ".khkssssk...";
  if (y === 8) return "..kkbbbbk...";
  return row;
});

function withRows(base: string[], rows: Record<number, string>): string[] {
  return base.map((row, y) => rows[y] ?? row);
}

/** The hand up by the face: a wave, or a point. */
function wave(base: string[]): string[] {
  return withRows(base, {
    7: base[7]!.slice(0, 9) + ".s.",
    8: base[8]!.slice(0, 9) + "b..",
    10: "..kbbBbbbk..",
  });
}

/** Eye shut. */
function blink(base: string[]): string[] {
  return withRows(base, { 5: base[5]!.replace("sksk", "sssk") });
}

export const BODIES: Record<Variant, Record<Pose, string[]>> = {
  male: { stand: MALE_STAND, wave: wave(MALE_STAND), blink: blink(MALE_STAND) },
  female: { stand: FEMALE_STAND, wave: wave(FEMALE_STAND), blink: blink(FEMALE_STAND) },
};

/** A prop: a small grid placed at (x, y) on the stage. */
export interface Placed {
  x: number;
  y: number;
  rows: readonly string[];
}

export interface Frame {
  pose: Pose;
  props?: Placed[];
  /** Vertical offset of the character, for hops. */
  dy?: number;
}

/* ── Objects ──────────────────────────────────────────────────────────── */

const ROD = ["......p", ".....p.", "....p..", "...p...", "..p....", ".p.....", "p......"];
const WATER_A = ["BBBBBBBBBBB", "BwBBBBBwBBB", "BBBBBBBBBBB"];
const WATER_B = ["BBBBBBBBBBB", "BBBwBBBBBwB", "BBBBBBBBBBB"];
const FISH = [".kkk..k", "kBwBkkk", "kBBBBBk", ".kkk..k"];
const LENS = [".kkkk.", "kwBBBk", "kBwBBk", "kBBBBk", ".kkkk."];
const HANDLE = ["..gg", ".gg.", "gg.."];
const PAGE = ["kkkkkk", "kwwwwk", "kgggwk", "kwwwwk", "kggwwk", "kkkkkk"];
const BINOCULARS = ["kkkk", "kBBk", "kkkk"];
const SPARK = [".w.", "wBw", ".w."];
const BOX = ["kkkkkkk", "kgggggk", "kkkkkkk", "kgggggk", "kgwwwgk", "kkkkkkk"];
const CARD = ["kkkkk", "kwBwk", "kwwwk", "kkkkk"];
const TRAY = ["k......k", "kggggggk", "kkkkkkkk"];
const PLANE = ["k......", "kwkk...", "kwwwwkk", "kBwkk..", "kk....."];
const ENVELOPE_SHUT = ["kkkkkkkk", "kwkwwkwk", "kwwkkwwk", "kwwwwwwk", "kkkkkkkk"];
const ENVELOPE_OPEN = ["..kkkk..", ".kBBBBk.", "kkkkkkkk", "kwkwwkwk", "kwwkkwwk", "kwwwwwwk", "kkkkkkkk"];
const CART = ["kkkkkkkk", "kBBBBBBk", "kBbBBbBk", "kkkkkkkk", ".kw..kw."];
const TRACK_A = ["gg.gg.gg.gg.gg"];
const TRACK_B = [".gg.gg.gg.gg.g"];
const BULB_ON = [".kkk.", "kwwwk", "kwwwk", "kwwwk", ".kwk.", ".kgk.", ".kkk."];
const BULB_OFF = [".kkk.", "kgggk", "kgggk", "kgggk", ".kgk.", ".kgk.", ".kkk."];
const RAYS = ["B.....B", ".......", ".......", "B.....B"];
const GEAR_A = ["...k...", ".kkgkk.", ".kgggk.", "kggkggk", ".kgggk.", ".kkgkk.", "...k..."];
const GEAR_B = [".k...k.", "..kgk..", ".kgggk.", ".gkgkg.", ".kgggk.", "..kgk..", ".k...k."];
const POLE = ["k", "k", "k", "k", "k", "k", "k"];
const FLAG_A = ["bbbb.", "bwbbb", "bbbb."];
const FLAG_B = [".bbbb", "bbwbb", ".bbbb"];

/** A bar chart that grows: three bars on an axis, heights per frame. */
function chart(heights: readonly [number, number, number]): Placed[] {
  const axisV: Placed = { x: 13, y: 7, rows: Array(9).fill("k") };
  const axisH: Placed = { x: 13, y: 15, rows: ["kkkkkkkkkk"] };
  const bars = heights.map((h, i) => ({
    x: 15 + i * 3,
    y: 15 - h,
    rows: Array(h).fill(i === 1 ? "BB" : "bb"),
  }));
  return [axisV, axisH, ...bars];
}

/* ── Activities ───────────────────────────────────────────────────────── */

export type ActivityId =
  | "wave"
  | "fish"
  | "research"
  | "scout"
  | "carry"
  | "sort"
  | "send"
  | "mail"
  | "cart"
  | "chart"
  | "idea"
  | "tune"
  | "flag";

export interface Activity {
  id: ActivityId;
  /** What it is doing, for the accessible name: "fishing for leads". */
  doing: string;
  frames: Frame[];
}

const at = (x: number, y: number, rows: readonly string[]): Placed => ({ x, y, rows });
const rod = at(9, 4, ROD.concat([]));

export const ACTIVITIES: Record<ActivityId, Activity> = {
  wave: {
    id: "wave",
    doing: "waving hello",
    frames: [{ pose: "wave" }, { pose: "stand" }, { pose: "wave" }, { pose: "stand" }],
  },
  fish: {
    id: "fish",
    doing: "fishing for leads",
    frames: [
      { pose: "stand", props: [rod, at(16, 4, Array(8).fill("g")), at(15, 12, ["kwk"]), at(12, 13, WATER_A)] },
      { pose: "stand", props: [rod, at(16, 4, Array(9).fill("g")), at(15, 13, ["kwk"]), at(12, 13, WATER_B)] },
      { pose: "stand", props: [rod, at(16, 4, Array(8).fill("g")), at(15, 12, ["kwk"]), at(12, 13, WATER_A)] },
      { pose: "stand", props: [rod, at(16, 4, Array(9).fill("g")), at(15, 13, ["kwk"]), at(12, 13, WATER_B)] },
      { pose: "stand", props: [rod, at(16, 4, Array(5).fill("g")), at(14, 9, FISH), at(12, 13, WATER_A)], dy: -1 },
      { pose: "stand", props: [rod, at(16, 4, Array(3).fill("g")), at(15, 7, FISH), at(12, 13, WATER_B)] },
    ],
  },
  research: {
    id: "research",
    doing: "researching a company",
    frames: [
      { pose: "stand", props: [at(9, 8, HANDLE), at(12, 4, LENS), at(17, 10, PAGE)] },
      { pose: "stand", props: [at(9, 8, HANDLE), at(13, 5, LENS), at(17, 10, PAGE)] },
      { pose: "stand", props: [at(9, 8, HANDLE), at(13, 6, LENS), at(17, 10, PAGE)] },
      { pose: "stand", props: [at(9, 8, HANDLE), at(12, 5, LENS), at(17, 10, PAGE)] },
    ],
  },
  scout: {
    id: "scout",
    doing: "scouting new sources",
    frames: [
      { pose: "wave", props: [at(8, 4, BINOCULARS)] },
      { pose: "wave", props: [at(8, 4, BINOCULARS), at(19, 3, SPARK)] },
      { pose: "wave", props: [at(8, 4, BINOCULARS), at(16, 8, SPARK)] },
      { pose: "wave", props: [at(8, 4, BINOCULARS)] },
    ],
  },
  carry: {
    id: "carry",
    doing: "carrying in a list",
    frames: [
      { pose: "stand", props: [at(9, 7, BOX)] },
      { pose: "stand", props: [at(9, 6, BOX)], dy: -1 },
      { pose: "stand", props: [at(9, 7, BOX)] },
      { pose: "stand", props: [at(9, 7, BOX), at(16, 10, BOX)] },
    ],
  },
  sort: {
    id: "sort",
    doing: "organising contacts",
    frames: [
      { pose: "stand", props: [at(9, 9, CARD), at(15, 13, TRAY)] },
      { pose: "wave", props: [at(12, 6, CARD), at(15, 13, TRAY)] },
      { pose: "stand", props: [at(16, 9, CARD), at(15, 13, TRAY)] },
      { pose: "stand", props: [at(17, 11, CARD), at(15, 13, TRAY)] },
    ],
  },
  send: {
    id: "send",
    doing: "sending outreach",
    frames: [
      { pose: "stand", props: [at(9, 8, PLANE)] },
      { pose: "wave", props: [at(12, 6, PLANE)] },
      { pose: "stand", props: [at(15, 4, PLANE)] },
      { pose: "stand", props: [at(17, 2, PLANE)] },
    ],
  },
  mail: {
    id: "mail",
    doing: "reading replies",
    frames: [
      { pose: "stand", props: [at(13, 10, ENVELOPE_SHUT)] },
      { pose: "stand", props: [at(13, 8, ENVELOPE_OPEN)] },
      { pose: "wave", props: [at(13, 8, ENVELOPE_OPEN)] },
      { pose: "stand", props: [at(13, 10, ENVELOPE_SHUT)] },
    ],
  },
  cart: {
    id: "cart",
    doing: "moving deals along",
    frames: [
      { pose: "stand", props: [at(10, 10, CART), at(9, 15, TRACK_A)] },
      { pose: "stand", props: [at(10, 10, CART), at(9, 15, TRACK_B)], dy: -1 },
      { pose: "stand", props: [at(10, 10, CART), at(9, 15, TRACK_A)] },
      { pose: "stand", props: [at(10, 10, CART), at(9, 15, TRACK_B)], dy: -1 },
    ],
  },
  chart: {
    id: "chart",
    doing: "analysing performance",
    frames: [
      { pose: "stand", props: chart([1, 1, 1]) },
      { pose: "stand", props: chart([2, 3, 2]) },
      { pose: "wave", props: chart([3, 5, 4]) },
      { pose: "wave", props: chart([4, 7, 6]) },
    ],
  },
  idea: {
    id: "idea",
    doing: "learning from results",
    frames: [
      { pose: "stand", props: [at(14, 2, BULB_OFF)] },
      { pose: "stand", props: [at(14, 2, BULB_ON)] },
      { pose: "wave", props: [at(14, 2, BULB_ON), at(13, 3, RAYS)] },
      { pose: "wave", props: [at(14, 2, BULB_ON)] },
    ],
  },
  tune: {
    id: "tune",
    doing: "tuning settings",
    frames: [
      { pose: "stand", props: [at(13, 8, GEAR_A)] },
      { pose: "stand", props: [at(13, 8, GEAR_B)] },
      { pose: "wave", props: [at(13, 8, GEAR_A)] },
      { pose: "stand", props: [at(13, 8, GEAR_B)] },
    ],
  },
  flag: {
    id: "flag",
    doing: "flagging what needs you",
    frames: [
      { pose: "stand", props: [at(9, 3, POLE), at(10, 3, FLAG_A)] },
      { pose: "stand", props: [at(9, 3, POLE), at(10, 3, FLAG_B)] },
      { pose: "stand", props: [at(9, 3, POLE), at(10, 3, FLAG_A)] },
      { pose: "stand", props: [at(9, 3, POLE), at(10, 3, FLAG_B)] },
    ],
  },
};

/** Resting between activities: still, with the odd blink. */
export const IDLE: Frame[] = [
  { pose: "stand" },
  { pose: "stand" },
  { pose: "stand" },
  { pose: "stand" },
  { pose: "blink" },
  { pose: "stand" },
];

/** A little hop: when it is clicked, or something good happens. */
export const HOP: Frame[] = [{ pose: "wave", dy: -2 }, { pose: "wave", dy: -1 }, { pose: "stand" }];

/* ── Drawing ──────────────────────────────────────────────────────────── */

/** The colour of every non-transparent pixel in a frame, row by row. */
export function rasterize(frame: Frame, variant: Variant): (string | null)[][] {
  const out: (string | null)[][] = Array.from({ length: STAGE_H }, () => Array(STAGE_W).fill(null));
  const colour = (ch: string) => (ch === "h" ? HAIR[variant] : PALETTE[ch]);
  const put = (x: number, y: number, ch: string) => {
    if (ch === "." || x < 0 || y < 0 || x >= STAGE_W || y >= STAGE_H) return;
    const c = colour(ch);
    if (c) out[y]![x] = c;
  };
  const dy = frame.dy ?? 0;
  BODIES[variant][frame.pose].forEach((row, y) => [...row].forEach((ch, x) => put(x, y + dy, ch)));
  for (const p of frame.props ?? []) {
    p.rows.forEach((row, y) => [...row].forEach((ch, x) => put(p.x + x, p.y + y, ch)));
  }
  return out;
}

/** Paints a frame onto a canvas context at one canvas pixel per art pixel. */
export function paint(ctx: CanvasRenderingContext2D, frame: Frame, variant: Variant): void {
  ctx.clearRect(0, 0, STAGE_W, STAGE_H);
  rasterize(frame, variant).forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
}
