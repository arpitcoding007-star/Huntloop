"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The Pixel Hunter: a design preview for the hero (not live).
 *
 * A small pixel-art angler sits on the shore of a pond at night (day in light
 * mode). Under the water swim the things Huntloop looks for: companies,
 * decision-makers and buying signals. The hunter casts, something bites, it
 * is reeled up and judged: a good one goes into the chest (the Huntloop
 * mark on its side), a poor one is released back into the pond.
 *
 * Good ones gather around a part of the pond that drifts slowly, as a market
 * does. The hunter keeps a map of where its keepers came from (the blue on
 * the lake bed) and casts more and more where they are, so the hit rate in
 * the readout climbs: that is the learning. Click the pond to cast there.
 *
 * Drawn at true pixel resolution (120 px tall) on one canvas and scaled up
 * with nearest-neighbour, so it is a few hundred fillRects a frame at 30 fps.
 * The static land is drawn once per size and theme. It stops off screen, in
 * a hidden tab and when paused; reduced motion draws a still scene and
 * moves only for a cast the visitor asks for.
 */

/* ── Scene constants (logical pixels) ────────────────────────────────────── */

const H = 120;
const WL = 76; // waterline
const POND_L = 108;
const HUNTER = { x: 68, y: 47 };
const HANDS = { x: HUNTER.x + 10, y: HUNTER.y + 10 };
const CHEST = { x: 40, y: 59 };
const LANTERN = { x: 55, y: 60 };
const ROD = 25;
const BINS = 10;
const FPS = 30;

/* ── Sprites: one character per pixel; '.' is empty ──────────────────────── */

const HUNTER_TOP = [
  "....KKKKK.....",
  "...KCCCCCK....",
  "..KCCCCCCCK...",
  "..KCCCCCCCCCK.",
  "..KHHSSSSSKK..",
  "..KHHSSSESK...",
  "..KHHSSSSSK...",
  "...KHSSSSK....",
  "..KGGKJJJK....",
  ".KGGgJJJJJK...",
  ".KGGgJJJJSSK..",
  ".KGGgJjJJJK...",
  "..KGKjjjjK....",
];
const HUNTER_LEGS = [
  "..KPPPPPPPPK..",
  "..KPPPPPPPPPK.",
  "...KKKKKKPPK..",
  "........KPPK..",
  "........KBBBK.",
  "........KKKKK.",
];
const CHEST_LID = [".KKKKKKKKKK.", "KWWWWWWWWWWK", "KwwwwwwwwwwK", "KKKKKKKKKKKK"];
const CHEST_BODY = ["KWWWWMMWWWWK", "KWWWMWWMWWWK", "KWWWWMMWWWWK", "KwwwwwwwwwwK", "KKKKKKKKKKKK"];
const CHEST_INSIDE = ["KkkkkkkkkkkK"];
const LANTERN_S = ["..K..", ".KKK.", "KLLLK", "KLlLK", "KLLLK", ".KKK."];

type Kind = "company" | "person" | "signal";
const ITEM: Record<Kind, string[]> = {
  company: ["...FFF.", "...FwF.", "FFFFFF.", "FwFFwF.", "FFFwFF.", "FFFFFF."],
  person: ["..FF...", ".FFFF..", "..FF...", ".FFFF..", "FFFFFF.", "FFFFFF."],
  signal: ["Fw.....", "FFFw...", "FFFFF..", "FFF....", "F......", "F......"],
};
const GLYPH: Record<string, string[]> = {
  "!": [".X.", ".X.", ".X.", "...", ".X."],
  "?": ["XX.", "..X", ".X.", "...", ".X."],
  ok: ["...", "..X", "X.X", ".X.", "..."],
  no: ["X.X", ".X.", "X.X", "...", "..."],
};
const CLOUD = ["....WWW.....", "..WWWWWWW...", ".WWWWWWWWWW.", "wwwwwwwwwwww"];

/* ── Content: illustrative, every company and person invented ─────────────── */

type Catch = { title: string; detail: string };
const GOOD: Record<Kind, Catch[]> = {
  company: [
    { title: "Halden Health", detail: "hiring a finance lead · score 92" },
    { title: "Orbitline", detail: "raised a Series B · score 90" },
    { title: "Ferro Systems", detail: "moving off a legacy CRM · score 89" },
    { title: "Tallis Group", detail: "named a new CRO · score 88" },
  ],
  person: [
    { title: "Dana Ruiz, VP Finance at Halden Health", detail: "new in role, owns the budget" },
    { title: "Sam Okafor, CRO at Tallis Group", detail: "started last month, building a team" },
  ],
  signal: [
    { title: "A job post at Kestrel Freight", detail: "Head of Sales Ops, 2 days old, 3 sources" },
    { title: "Funding news at Corvel Foods", detail: "new office and a round, dated yesterday" },
  ],
};
const POOR: Record<Kind, Catch[]> = {
  company: [
    { title: "Plume", detail: "no fit with your profile" },
    { title: "Tessel", detail: "already a customer" },
    { title: "Ostra", detail: "too small for you" },
  ],
  person: [
    { title: "An intern at Brisk", detail: "not a buyer" },
    { title: "A recruiter at Seaforth", detail: "wrong person for this" },
  ],
  signal: [
    { title: "A post at Wrenfield", detail: "9 months old, stale" },
    { title: "A rumour about Vantor", detail: "one source, unconfirmed" },
  ],
};

/* ── Palettes ────────────────────────────────────────────────────────────── */

type Pal = Record<string, string>;
function palette(dark: boolean, brand: string): Pal {
  const shared = { C: brand, M: brand, brand, S: "#e8b896", s: "#c98f6c", E: "#14161a", K: dark ? "#0b0d10" : "#2a2f38" };
  return dark
    ? {
        ...shared,
        H: "#3a2a20", J: "#2c4a9a", j: "#22397a", G: "#7d6243", g: "#5e4831", P: "#2b303b", B: "#6a4a30",
        W: "#7a5232", w: "#4e3420", k: "#1a1310", L: "#d9d4bc", l: "#f1eedf", rod: "#8a6038", line: "#c9d2e0",
        star: "#3a4150", star2: "#8a93a6", moon: "#d9e2f2", cloud: "#232a36", cloud2: "#1b212b",
        mtn: "#171d29", mtn2: "#141a24", pine: "#122030",
        grass: "#3f7a5c", grass2: "#2a5640", grass3: "#1d3d2e", earth: "#2a2420",
        leaf: "#2f6a4c", leaf2: "#3f8560", leaf3: "#234f39", trunk: "#5a4030", trunk2: "#3d2b20",
        rock: "#3a3f48", rock2: "#4d535d", rock3: "#2a2e35",
        water: "#13223a", water2: "#0f1b2e", water3: "#0c1524", shine: "#2c4a78", refl: "#16302a",
        item: "#2b4166", itemHi: "#3c5885", good: "#7fa2ff", poor: "#6b7280", bubble: "#e8edf5",
      }
    : {
        ...shared,
        H: "#4a3426", J: "#2c55c9", j: "#2246a8", G: "#9a7a52", g: "#7a5e3c", P: "#3a4150", B: "#7a5638",
        W: "#9a6a40", w: "#6e4a2c", k: "#3a2a1e", L: "#f3efd9", l: "#ffffff", rod: "#7a5232", line: "#4a5262",
        star: "transparent", star2: "transparent", moon: "#fff6d6", cloud: "#ffffff", cloud2: "#e3e8f0",
        mtn: "#c6d1e2", mtn2: "#b3c1d8", pine: "#9fb2cf",
        grass: "#6bb38a", grass2: "#4d9a6f", grass3: "#3a7d57", earth: "#8a7058",
        leaf: "#4d9a6f", leaf2: "#6bb38a", leaf3: "#3a7d57", trunk: "#8a6243", trunk2: "#6a4a32",
        rock: "#9aa1ab", rock2: "#b6bcc5", rock3: "#7c838e",
        water: "#b4c9ef", water2: "#a2bbe8", water3: "#8faadd", shine: "#e8f0ff", refl: "#8fbfa0",
        item: "#7f98c8", itemHi: "#93abd6", good: brand, poor: "#8b919a", bubble: "#ffffff",
      };
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function hash(i: number) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

type Item = { kind: Kind; good: boolean; home: number; x: number; y: number; dir: number; speed: number; phase: number; sparkle: number };
type Mode = "idle" | "windup" | "throw" | "fly" | "wait" | "bite" | "reel" | "eval" | "stow" | "release";

export function PixelHunter() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const control = useRef<{ setPaused: (p: boolean) => void; cast: () => void } | null>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [caught, setCaught] = useState<{ verb: string; title: string; detail: string } | null>(null);
  const [stats, setStats] = useState({ casts: 0, kept: 0, rate: 0 });
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;
    const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(isReduced);

    let W = 320;
    let scale = 3;
    let pondR = W - 6;
    let pal: Pal = palette(true, "#3f63bd");
    let dark = true;
    const bg = document.createElement("canvas");
    const bgx = bg.getContext("2d")!;

    /* ── Drawing primitives ── */
    const px = (c: CanvasRenderingContext2D, x: number, y: number, col: string, w = 1, h = 1) => {
      c.fillStyle = col;
      c.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const sprite = (c: CanvasRenderingContext2D, rows: string[], x: number, y: number, map: Pal) => {
      for (let r = 0; r < rows.length; r++)
        for (let i = 0; i < rows[r].length; i++) {
          const ch = rows[r][i];
          if (ch !== "." && map[ch]) px(c, x + i, y + r, map[ch]);
        }
    };
    const line = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string) => {
      x0 = Math.round(x0);
      y0 = Math.round(y0);
      x1 = Math.round(x1);
      y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      c.fillStyle = col;
      for (let n = 0; n < 600; n++) {
        c.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) {
          err += dy;
          x0 += sx;
        }
        if (e2 <= dx) {
          err += dx;
          y0 += sy;
        }
      }
    };
    const curve = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sag: number, col: string) => {
      const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      let lx = x0;
      let ly = y0;
      for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        const x = lerp(x0, x1, k);
        const y = lerp(y0, y1, k) + Math.sin(k * Math.PI) * sag;
        line(c, lx, ly, x, y, col);
        lx = x;
        ly = y;
      }
    };

    /* ── The land, drawn once per size and theme ── */
    const buildBg = () => {
      bg.width = W;
      bg.height = H;
      bgx.clearRect(0, 0, W, H);
      // Far mountains and a treeline, only over the open water.
      for (let x = POND_L + 10; x < W; x++) {
        const n = Math.sin(x * 0.045) * 9 + Math.sin(x * 0.11 + 2) * 4 + Math.sin(x * 0.019 + 1) * 7;
        const top = Math.round(WL - 14 - Math.max(0, n + 6));
        px(bgx, x, top, pal.mtn2, 1, WL - top);
        const t2 = Math.round(WL - 6 - Math.max(0, Math.sin(x * 0.07 + 4) * 4 + 2));
        px(bgx, x, t2, pal.mtn, 1, WL - t2);
      }
      for (let x = POND_L + 30; x < W; x += 5 + Math.floor(hash(x) * 6)) {
        const h = 3 + Math.floor(hash(x + 9) * 5);
        for (let r = 0; r < h; r++) px(bgx, x - Math.floor(r / 2), WL - 1 - (h - r), pal.pine, 1 + r - (r % 2), 1);
        px(bgx, x - 2, WL - 1, pal.pine, 5, 1);
      }
      // Water: three depths with dithered edges.
      for (let y = WL; y < H; y++)
        for (let x = 0; x < W; x++) {
          const d = y - WL;
          let col = d < 8 ? pal.water : d < 28 ? pal.water2 : pal.water3;
          if ((d === 7 || d === 27) && (x + y) % 2 === 0) col = d === 7 ? pal.water2 : pal.water3;
          bgx.fillStyle = col;
          bgx.fillRect(x, y, 1, 1);
        }
      px(bgx, POND_L - 20, WL, pal.shine, W - POND_L + 20, 1);
      // The shore: earth, grass, rocks at the water's edge.
      for (let x = 0; x < 100; x++) {
        const top = 66 + Math.round(Math.sin(x * 0.3) * 0.8 + (x > 84 ? (x - 84) * 0.5 : 0));
        px(bgx, x, top, pal.grass, 1, 1);
        px(bgx, x, top + 1, pal.grass2, 1, 2);
        px(bgx, x, top + 3, pal.grass3, 1, 1);
        px(bgx, x, top + 4, pal.earth, 1, WL - top - 2);
        if (hash(x) > 0.7) px(bgx, x, top - 1, pal.grass, 1, 1);
      }
      const rocks: [number, number, number, number][] = [
        [62, 63, 16, 9],
        [76, 66, 14, 10],
        [88, 70, 14, 8],
        [6, 71, 12, 6],
        [30, 72, 10, 5],
      ];
      for (const [rx, ry, rw, rh] of rocks)
        for (let y = 0; y < rh; y++)
          for (let x = 0; x < rw; x++) {
            const nx = (x - rw / 2) / (rw / 2);
            const ny = (y - rh / 2) / (rh / 2);
            if (nx * nx + ny * ny > 1.05) continue;
            const col = ny < -0.3 && nx < 0.3 ? pal.rock2 : ny > 0.4 || nx > 0.6 ? pal.rock3 : pal.rock;
            px(bgx, rx + x, ry + y, col);
          }
      // Reflection of the shore.
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 100 - y * 2; x++) if ((x + y) % 2 === 0 && hash(x * 3 + y) > 0.35) px(bgx, x, WL + 2 + y, pal.refl);
      // The tree.
      for (let y = 34; y < 67; y++) {
        const w = y > 60 ? 6 + (y - 60) : 5;
        px(bgx, 17 - Math.floor((w - 5) / 2), y, pal.trunk, w, 1);
        px(bgx, 17 - Math.floor((w - 5) / 2), y, pal.trunk2, 1, 1);
      }
      line(bgx, 19, 44, 30, 36, pal.trunk);
      line(bgx, 18, 48, 8, 40, pal.trunk2);
      const blobs: [number, number, number][] = [
        [20, 24, 11],
        [32, 28, 10],
        [9, 31, 9],
        [27, 38, 8],
        [12, 40, 7],
        [22, 16, 8],
      ];
      for (let y = 4; y < 50; y++)
        for (let x = 0; x < 44; x++) {
          let best = -1;
          let by = 0;
          for (const [cx, cy, r] of blobs) {
            const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
            if (d <= 1 && (best < 0 || d < best)) {
              best = d;
              by = (y - cy) / r;
            }
          }
          if (best < 0) continue;
          let col = by < -0.35 ? pal.leaf2 : by > 0.45 ? pal.leaf3 : pal.leaf;
          if (best > 0.7 && (x + y) % 2 === 0) col = pal.leaf3;
          px(bgx, x, y, col);
        }
    };

    /* ── The world ── */
    const items: Item[] = [];
    const weights = Array.from({ length: BINS }, () => 1);
    const ripples: { x: number; y: number; age: number; big: boolean }[] = [];
    const drops: { x: number; y: number; vx: number; vy: number; age: number }[] = [];
    const shimmer = Array.from({ length: 26 }, (_, i) => ({ x: hash(i) * 2000, y: WL + 2 + Math.floor(hash(i + 40) * 22), len: 2 + Math.floor(hash(i + 80) * 5), v: 1 + hash(i + 3) * 3 }));
    const tufts = Array.from({ length: 12 }, (_, i) => ({ x: 4 + Math.floor(hash(i + 200) * 90), phase: hash(i + 7) * 6 }));
    const clouds = [
      { x: 0.55, y: 18, v: 1.6 },
      { x: 0.82, y: 30, v: 1.1 },
      { x: 0.25, y: 10, v: 0.8 },
    ];
    const stars = Array.from({ length: 34 }, (_, i) => ({ x: hash(i + 300), y: 2 + Math.floor(hash(i + 400) * 52), tw: hash(i + 500) * 6 }));
    let time = 0;
    let mode: Mode = "idle";
    let mt = 0;
    let idleFor = 1.4;
    let rodA = 52;
    let target = 0;
    let lure = { x: 0, y: 0 };
    let hooked: Item | null = null;
    let carry = { x: 0, y: 0 };
    let from = { x: 0, y: 0 };
    let to = { x: 0, y: 0 };
    let bubble: string | null = null;
    let manualX: number | null = null;
    let chestOpen = 0;
    let casts = 0;
    let kept = 0;
    const recent: boolean[] = [];
    let blink = 0;
    let busy = false; // a cast the visitor asked for, under reduced motion

    const pondW = () => pondR - POND_L;
    const hotCenter = () => POND_L + pondW() * (0.5 + 0.36 * Math.sin(time / 75 + 1.3));
    const chance = (x: number) => 0.12 + 0.76 * Math.exp(-(((x - hotCenter()) / (pondW() * 0.17)) ** 2));
    const binOf = (x: number) => Math.max(0, Math.min(BINS - 1, Math.floor(((x - POND_L) / pondW()) * BINS)));

    const spawn = (atX?: number) => {
      const home = atX ?? rand(POND_L + 6, pondR - 8);
      items.push({
        kind: pick<Kind>(["company", "company", "person", "signal"]),
        good: Math.random() < chance(home),
        home,
        x: home + rand(-10, 10),
        y: rand(WL + 10, H - 14),
        dir: Math.random() < 0.5 ? -1 : 1,
        speed: rand(3, 7),
        phase: rand(0, 6),
        sparkle: rand(1, 4),
      });
    };
    const fill = () => {
      const want = Math.max(4, Math.min(12, Math.floor(pondW() / 30)));
      while (items.length < want) spawn();
      while (items.length > want) items.shift();
    };

    const rodTip = () => [HANDS.x + Math.cos((rodA * Math.PI) / 180) * ROD, HANDS.y - Math.sin((rodA * Math.PI) / 180) * ROD] as const;

    const chooseTarget = () => {
      if (manualX !== null) {
        const x = manualX;
        manualX = null;
        return x;
      }
      if (Math.random() < 0.18) return rand(POND_L + 6, pondR - 6);
      const sq = weights.map((w) => w * w);
      let r = Math.random() * sq.reduce((a, b) => a + b, 0);
      let b = 0;
      for (; b < BINS - 1; b++) {
        r -= sq[b];
        if (r <= 0) break;
      }
      return POND_L + ((b + Math.random()) / BINS) * pondW();
    };

    const learn = (x: number, good: boolean) => {
      const b = binOf(x);
      if (good) {
        weights[b] += 1.3;
        if (b > 0) weights[b - 1] += 0.5;
        if (b < BINS - 1) weights[b + 1] += 0.5;
      } else weights[b] = Math.max(0.25, weights[b] * 0.6);
      for (let i = 0; i < BINS; i++) weights[i] = 1 + (weights[i] - 1) * 0.96;
      recent.push(good);
      if (recent.length > 10) recent.shift();
      setStats({ casts, kept, rate: Math.round((recent.filter(Boolean).length / recent.length) * 100) });
    };

    const go = (m: Mode) => {
      mode = m;
      mt = 0;
    };

    const startCast = () => {
      if (mode !== "idle") return;
      target = Math.max(POND_L + 4, Math.min(pondR - 4, chooseTarget()));
      casts++;
      go("windup");
    };

    /* ── One step of the story ── */
    const step = (dt: number) => {
      time += dt;
      mt += dt;
      blink -= dt;
      if (blink < -0.15) blink = rand(2, 5);
      chestOpen = Math.max(0, chestOpen - dt);

      for (const s of shimmer) s.x += s.v * dt;
      for (const c of clouds) c.x = (c.x + (c.v * dt) / Math.max(200, W)) % 1.2;

      // Things under the water wander around their home, so place means something.
      for (const it of items) {
        if (it === hooked) continue;
        it.x += it.dir * it.speed * dt;
        if (Math.abs(it.x - it.home) > 14 || it.x < POND_L + 2 || it.x > pondR - 8) it.dir *= -1;
        it.sparkle -= dt;
        if (it.sparkle < -0.3) it.sparkle = rand(1.5, 4);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].age += dt;
        if (ripples[i].age > (ripples[i].big ? 1.4 : 1)) ripples.splice(i, 1);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.age += dt;
        d.vy += 160 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > WL) drops.splice(i, 1);
      }

      switch (mode) {
        case "idle":
          rodA = 52 + Math.sin(time * 1.3) * 2;
          bubble = null;
          if (!isReduced && mt > (manualX !== null ? 0.2 : idleFor)) startCast();
          if (isReduced && busy && mt > 0.2) startCast();
          break;
        case "windup":
          rodA = lerp(52, 128, clamp01(mt / 0.35));
          if (mt > 0.35) go("throw");
          break;
        case "throw":
          rodA = lerp(128, 30, clamp01(mt / 0.18));
          if (mt > 0.18) {
            const [tx, ty] = rodTip();
            from = { x: tx, y: ty };
            go("fly");
          }
          break;
        case "fly": {
          rodA = lerp(30, 40, clamp01(mt / 0.6));
          const k = clamp01(mt / 0.6);
          lure = { x: lerp(from.x, target, k), y: lerp(from.y, WL, k) - Math.sin(k * Math.PI) * 26 };
          if (k >= 1) {
            ripples.push({ x: target, y: WL, age: 0, big: true });
            // The nearest thing swims over to look.
            hooked = items.reduce<Item | null>((best, it) => (!best || Math.abs(it.x - target) < Math.abs(best.x - target) ? it : best), null);
            go("wait");
          }
          break;
        }
        case "wait": {
          rodA = 40 + Math.sin(time * 2) * 1;
          lure = { x: target, y: WL + (Math.sin(time * 4) > 0.6 ? 1 : 0) };
          if (!hooked) {
            spawn(target);
            hooked = items[items.length - 1];
          }
          const hx = target - 3;
          const hy = WL + 12;
          const dx = hx - hooked.x;
          const dy = hy - hooked.y;
          const d = Math.hypot(dx, dy);
          const v = 26 * dt;
          if (d <= v || mt > 4) {
            hooked.x = hx;
            hooked.y = hy;
            go("bite");
          } else {
            hooked.x += (dx / d) * v;
            hooked.y += (dy / d) * v;
          }
          break;
        }
        case "bite":
          bubble = "!";
          rodA = 36 + Math.sin(mt * 40) * 3;
          lure = { x: target, y: WL + (Math.floor(mt * 10) % 2 ? 2 : 0) };
          if (Math.floor(mt * 10) % 3 === 0 && ripples.length < 6) ripples.push({ x: target, y: WL, age: 0, big: false });
          if (mt > 0.7) {
            from = { x: hooked!.x, y: hooked!.y };
            go("reel");
          }
          break;
        case "reel": {
          bubble = null;
          rodA = 62 + Math.sin(mt * 30) * 2;
          const k = clamp01(mt / 1);
          const e = k * k * (3 - 2 * k);
          to = { x: HUNTER.x + 16, y: HUNTER.y - 14 };
          carry = { x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e) - Math.sin(e * Math.PI) * 18 };
          if (k > 0.2 && from.y > WL && carry.y < WL && drops.length < 4)
            for (let i = 0; i < 4; i++) drops.push({ x: target, y: WL - 1, vx: rand(-14, 14), vy: rand(-50, -25), age: 0 });
          if (k >= 1) go("eval");
          break;
        }
        case "eval":
          rodA = 56;
          carry = { x: to.x, y: to.y + (Math.floor(mt * 3) % 2) };
          bubble = mt < 0.7 ? "?" : hooked!.good ? "ok" : "no";
          if (mt > 0.7 && mt - dt <= 0.7) {
            const c = pick((hooked!.good ? GOOD : POOR)[hooked!.kind]);
            setCaught({ verb: hooked!.good ? "Kept" : "Released", title: c.title, detail: c.detail });
          }
          if (mt > 1.6) {
            from = { ...carry };
            if (hooked!.good) {
              to = { x: CHEST.x + 3, y: CHEST.y + 2 };
              chestOpen = 1.4;
              go("stow");
            } else {
              to = { x: Math.max(POND_L + 4, Math.min(pondR - 8, target + rand(-30, 30))), y: WL + 4 };
              go("release");
            }
          }
          break;
        case "stow":
        case "release": {
          bubble = null;
          rodA = lerp(56, 52, clamp01(mt / 0.8));
          const k = clamp01(mt / 0.75);
          carry = { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 16 };
          if (mode === "stow") chestOpen = Math.max(chestOpen, 0.6);
          if (k >= 1) {
            const it = hooked!;
            if (mode === "stow") kept++;
            else {
              ripples.push({ x: to.x + 3, y: WL, age: 0, big: true });
              for (let i = 0; i < 5; i++) drops.push({ x: to.x + 3, y: WL - 1, vx: rand(-16, 16), vy: rand(-55, -25), age: 0 });
            }
            learn(target, it.good);
            items.splice(items.indexOf(it), 1);
            hooked = null;
            window.setTimeout(() => fill(), 1200);
            idleFor = rand(0.9, 1.8);
            busy = false;
            go("idle");
          }
          break;
        }
      }
    };

    /* ── One frame ── */
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      // Sky: stars (night) or a pale sun (day), the moon, drifting clouds.
      if (dark)
        for (const s of stars) {
          const x = Math.floor(s.x * W);
          if (x > 46 || s.y < 4) px(ctx, x, s.y, Math.sin(time * 1.5 + s.tw) > 0.85 ? pal.star2 : pal.star);
        }
      const mx = W - 30;
      for (let y = -5; y <= 5; y++)
        for (let x = -5; x <= 5; x++) {
          const inside = x * x + y * y <= 25;
          const bite = dark && (x + 2.5) ** 2 + (y - 1.5) ** 2 <= 20;
          if (inside && !bite) px(ctx, mx + x, 14 + y, pal.moon);
        }
      for (const c of clouds) sprite(ctx, CLOUD, Math.floor(c.x * (W + 40)) - 20, c.y, { W: pal.cloud, w: pal.cloud2 });

      ctx.drawImage(bg, 0, 0);

      // Water: moving glints, ripples, and what swims below.
      for (const s of shimmer) {
        const x = POND_L - 10 + (s.x % (W - POND_L + 10));
        px(ctx, x, s.y, pal.shine, s.len, 1);
      }
      for (const r of ripples) {
        const rx = 2 + r.age * (r.big ? 12 : 8);
        const ry = Math.max(1, rx * 0.28);
        const col = r.age < 0.6 ? pal.shine : pal.water2;
        for (let a = 0; a < Math.PI * 2; a += 0.35 / rx) px(ctx, r.x + Math.cos(a) * rx, r.y + Math.sin(a) * ry, col);
      }
      for (const it of items) {
        if (it === hooked && mode !== "wait" && mode !== "bite") continue;
        const bob = Math.sin(time * 1.6 + it.phase) > 0 ? 1 : 0;
        sprite(ctx, ITEM[it.kind], it.x, it.y + bob, { F: pal.item, w: pal.itemHi });
        // A buying signal shows as a glint above the good ones, now and then.
        if (it.good && it.sparkle < 0) px(ctx, it.x + 3, it.y - 2 + bob, pal.good);
      }
      // The lake bed: where it has learned to cast.
      for (let b = 0; b < BINS; b++) {
        const lvl = weights[b];
        const col = lvl > 2.2 ? pal.brand : lvl > 1.4 ? pal.good : lvl > 0.9 ? pal.water2 : pal.water3;
        const x0 = POND_L + (b / BINS) * pondW();
        px(ctx, x0 + 1, H - 2, col, Math.max(1, pondW() / BINS - 2), 1);
      }

      // Grass that moves in the breeze.
      for (const t of tufts) {
        const sway = isReduced ? 0 : Math.sin(time * 1.8 + t.phase) > 0.4 ? 1 : 0;
        px(ctx, t.x, 64, pal.grass2, 1, 2);
        px(ctx, t.x + 2, 63, pal.grass2, 1, 3);
        px(ctx, t.x + sway, 63, pal.grass, 1, 1);
        px(ctx, t.x + 2 + sway, 62, pal.grass, 1, 1);
      }

      // The chest and the lantern.
      const lidUp = chestOpen > 0;
      sprite(ctx, CHEST_BODY, CHEST.x, CHEST.y + 4, pal);
      if (lidUp) {
        sprite(ctx, CHEST_INSIDE, CHEST.x, CHEST.y + 3, pal);
        sprite(ctx, CHEST_LID, CHEST.x - 1, CHEST.y - 3, pal);
      } else sprite(ctx, CHEST_LID, CHEST.x, CHEST.y, pal);
      const flick = !isReduced && Math.sin(time * 9) + Math.sin(time * 13) > 1.4;
      sprite(ctx, LANTERN_S, LANTERN.x, LANTERN.y, { ...pal, l: flick ? pal.L : pal.l });

      // The hunter: breathes, blinks, and holds the rod.
      const breathe = !isReduced && Math.sin(time * 2) > 0.3 ? 1 : 0;
      sprite(ctx, HUNTER_LEGS, HUNTER.x, HUNTER.y + HUNTER_TOP.length, pal);
      const face = blink < 0 ? { ...pal, E: pal.S } : pal;
      sprite(ctx, HUNTER_TOP, HUNTER.x, HUNTER.y + breathe, face);
      const [tx, ty] = rodTip();
      line(ctx, HANDS.x, HANDS.y + breathe, tx, ty, pal.rod);
      px(ctx, tx, ty, pal.K);

      // The line: to the lure, or to whatever is on it.
      if (mode === "fly" || mode === "wait" || mode === "bite") {
        curve(ctx, tx, ty, lure.x, lure.y, mode === "fly" ? 0 : 6, pal.line);
        if (mode !== "fly") {
          line(ctx, lure.x, lure.y + 1, target - 1, WL + 12, pal.shine);
          px(ctx, lure.x - 1, lure.y - 1, pal.brand, 3, 1);
          px(ctx, lure.x - 1, lure.y, pal.bubble, 3, 1);
        }
      }
      if (mode === "reel" || mode === "eval") {
        curve(ctx, tx, ty, carry.x + 3, carry.y, 2, pal.line);
      }
      if (hooked && (mode === "reel" || mode === "eval" || mode === "stow" || mode === "release")) {
        const judged = mode === "eval" ? mt > 0.7 : mode !== "reel";
        const col = judged ? (hooked.good ? pal.good : pal.poor) : pal.item;
        sprite(ctx, ITEM[hooked.kind], carry.x, carry.y, { F: col, w: judged ? pal.bubble : pal.itemHi });
      }
      for (const d of drops) px(ctx, d.x, d.y, pal.shine);

      // A thought above the hunter's head.
      if (bubble) {
        const bx = HUNTER.x + 11;
        const by = HUNTER.y - 12;
        px(ctx, bx, by, pal.K, 7, 8);
        px(ctx, bx + 1, by + 1, pal.bubble, 5, 6);
        px(ctx, bx, by + 8, pal.K, 2, 1);
        const g = GLYPH[bubble];
        const col = bubble === "ok" ? pal.brand : bubble === "no" ? pal.poor : pal.K;
        for (let r = 0; r < g.length; r++) for (let i = 0; i < 3; i++) if (g[r][i] === "X") px(ctx, bx + 2 + i, by + 1 + r, col);
      }
      if (manualX !== null) {
        px(ctx, manualX - 1, WL - 3, pal.brand, 3, 1);
        px(ctx, manualX, WL - 4, pal.brand, 1, 3);
      }
    };

    /* ── Size and theme ── */
    const readTheme = () => {
      const cs = getComputedStyle(wrap);
      const brand = cs.getPropertyValue("--hl-brand-vivid").trim() || "#3f63bd";
      const theme = document.documentElement.dataset.theme;
      dark = theme ? theme !== "light" : window.matchMedia("(prefers-color-scheme: dark)").matches;
      pal = palette(dark, brand);
    };
    const resize = () => {
      const cssW = wrap.clientWidth;
      scale = cssW < 700 ? 2 : cssW < 1200 || window.innerHeight < 760 ? 3 : 4;
      W = Math.ceil(cssW / scale);
      pondR = W - 6;
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * scale}px`;
      canvas.style.height = `${H * scale}px`;
      for (const it of items) it.home = Math.min(it.home, pondR - 10);
      fill();
      buildBg();
      draw();
    };
    readTheme();
    resize();
    // Open on a scene already in motion.
    for (let i = 0; i < 40; i++) step(1 / FPS);
    draw();

    let raf = 0;
    let last = 0;
    let acc = 0;
    let inView = true;
    let isPaused = false;
    const frame = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / FPS;
      last = now;
      acc += dt;
      if (acc >= 1 / FPS) {
        step(Math.min(acc, 0.1));
        acc = 0;
        draw();
      }
      raf = requestAnimationFrame(frame);
      if (isReduced && !busy && mode === "idle") sync();
    };
    const sync = () => {
      const want = inView && !isPaused && document.visibilityState === "visible" && (!isReduced || busy || mode !== "idle");
      if (want && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!want && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      inView = Boolean(e?.isIntersecting);
      sync();
    });
    io.observe(wrap);
    document.addEventListener("visibilitychange", sync);
    let rt = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(rt);
      rt = window.setTimeout(resize, 120);
    });
    ro.observe(wrap);
    const onTheme = () => {
      readTheme();
      buildBg();
      draw();
    };
    const mo = new MutationObserver(onTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", onTheme);

    // Click the pond to choose where the next cast lands.
    const toLogical = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    };
    const onDown = (e: PointerEvent) => {
      const p = toLogical(e);
      if (p.x < POND_L || p.x > pondR || p.y < WL - 24) return;
      manualX = p.x;
      if (isReduced) busy = true;
      sync();
      draw();
    };
    const onMove = (e: PointerEvent) => {
      const p = toLogical(e);
      const inPond = p.x >= POND_L && p.x <= pondR && p.y >= WL - 24;
      canvas.style.cursor = inPond ? "pointer" : "";
      const it = inPond ? items.find((i) => i !== hooked && p.x >= i.x - 1 && p.x <= i.x + 7 && p.y >= i.y - 1 && p.y <= i.y + 7) : undefined;
      if (it && e.pointerType === "mouse") {
        const what = it.kind === "company" ? "A company" : it.kind === "person" ? "Someone who decides" : "A buying signal";
        setTip({ x: (it.x + 3) * scale, y: it.y * scale, text: `${what}. Click to cast here.` });
      } else setTip(null);
    };
    const onLeave = () => setTip(null);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    control.current = {
      setPaused: (p) => {
        isPaused = p;
        sync();
      },
      cast: () => {
        if (mode !== "idle") return;
        if (isReduced) busy = true;
        idleFor = 0;
        startCast();
        sync();
      },
    };
    sync();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      clearTimeout(rt);
      scheme.removeEventListener("change", onTheme);
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      control.current = null;
    };
  }, []);

  useEffect(() => {
    control.current?.setPaused(paused);
  }, [paused]);

  return (
    <div className="pxh">
      <div ref={wrapRef} className="pxs">
        <canvas ref={canvasRef} aria-hidden="true" />
        {tip && (
          <span className="pxt" style={{ left: tip.x, top: tip.y }}>
            {tip.text}
          </span>
        )}
        <p className="sr-only">
          A pixel-art scene: a small angler on the shore of a pond casts for companies, decision-makers and buying signals
          swimming under the water. Each catch is judged: good ones go into a chest marked with the Huntloop logo, poor
          ones are released. The angler learns which part of the pond the good ones come from and casts there more often.
        </p>
      </div>
      <div className="pxu f">
        <p className="pxc">
          {caught ? (
            <>
              <b className={caught.verb === "Kept" ? "pk" : "pr"}>{caught.verb}</b> {caught.title}
              <span>, {caught.detail}</span>
            </>
          ) : (
            <span>Click the pond to choose where to cast. Companies are invented.</span>
          )}
        </p>
        <dl className="pxd">
          <div>
            <dt>Casts</dt>
            <dd>{stats.casts}</dd>
          </div>
          <div>
            <dt>Kept</dt>
            <dd>{stats.kept}</dd>
          </div>
          <div>
            <dt>Hit rate, last 10</dt>
            <dd>{stats.casts ? `${stats.rate}%` : "–"}</dd>
          </div>
        </dl>
        <div className="pxb">
          <button type="button" className="btn s" onClick={() => control.current?.cast()}>
            Cast
          </button>
          {!reduced && (
            <button type="button" className="pxp" aria-label={paused ? "Play the scene" : "Pause the scene"} onClick={() => setPaused(!paused)}>
              {paused ? (
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M5 3.5v9l7-4.5z" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M5 3.5v9M11 3.5v9" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
