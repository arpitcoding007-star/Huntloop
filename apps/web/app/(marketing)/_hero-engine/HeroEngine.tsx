"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The Huntloop Intelligence Engine: a design preview for the hero (not live;
 * see app/dev/hero-engine). It replaces the particle cloud with one circular
 * instrument built on the mark itself, a spiral closing on a blue target.
 *
 * The story, read from the outside in and back out:
 *
 *   detect   a sweep reads six kinds of public signal around the rim; most
 *            have no reason for you and are set aside where they appear.
 *   qualify  a signal moves inward only past two checks, a source you can
 *            open with a date, then a score. Each drop says why.
 *   target   one that reaches the centre becomes an opportunity: its score
 *            fills the ring and its evidence reads out below the dial.
 *   learn    the reply travels back to the rim and re-weights that kind of
 *            signal (the ticks grow or shrink, the % moves).
 *
 * It complements "How it works" rather than repeating it: that section walks
 * one company through seven stages; this shows the volume around it, many
 * signals and few opportunities, and a system that changes with replies.
 *
 * Built for cost: SVG hairlines, at most a handful of moving things, one
 * requestAnimationFrame loop that stops off screen, in a hidden tab, when
 * paused, and never starts under reduced motion (a still frame mid-story is
 * drawn instead). Every company is invented.
 */

/* ── Geometry (SVG user units) ───────────────────────────────────────────── */

const VW = 720;
const VH = 640;
const CX = 360;
const CY = 320;
const R_OUT = 220; // the rim: where signals are detected
const R_VERIFY = 166; // a dated source you can open
const R_QUAL = 108; // scored above the bar
const R_END = 54; // the spiral's last turn, just outside the gauge
const R_GAUGE = 38;
const R_LABEL = 284;
const TURNS = 1.1;
const T_VERIFY = (R_OUT - R_VERIFY) / (R_OUT - R_END);
const T_QUAL = (R_OUT - R_QUAL) / (R_OUT - R_END);
const SPAN = 60;
const TICKS = 20;

/* ── Timing (seconds) ────────────────────────────────────────────────────── */

const SWEEP_PERIOD = 15;
const SPAWN_EVERY = 1.15;
const APPEAR = 0.75;
const TRAVEL = 4.2;
const HOP = 0.45;
const DROP = 1.6;
const HOLD = 2.6;
const RETURN = 1.7;

const rad = (d: number) => (d * Math.PI) / 180;
const r1 = (n: number) => Math.round(n * 10) / 10;
const polar = (r: number, deg: number): [number, number] => [CX + r * Math.cos(rad(deg)), CY + r * Math.sin(rad(deg))];
const mod = (a: number, m: number) => ((a % m) + m) % m;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const easeOut = (n: number) => 1 - (1 - n) ** 3;
const easeInOut = (n: number) => (n < 0.5 ? 4 * n ** 3 : 1 - (-2 * n + 2) ** 3 / 2);

/* ── Content: illustrative, every company invented ───────────────────────── */

type Lead = { company: string; reason: string; age: string; sources: number; score: number; reply: string; good: boolean };
type Cat = { label: string; mid: number; leads: Lead[] };

const CATS: Cat[] = [
  {
    label: "Hiring",
    mid: -90,
    leads: [
      { company: "Halden Health", reason: "Hiring three RevOps leads", age: "2 days ago", sources: 3, score: 92, reply: "Thursday works. Send times.", good: true },
      { company: "Kestrel Freight", reason: "Posted a Head of Sales Ops role", age: "4 days ago", sources: 2, score: 86, reply: "Who else have you helped in freight?", good: true },
    ],
  },
  {
    label: "Funding",
    mid: -30,
    leads: [
      { company: "Orbitline", reason: "Raised a Series B for EU growth", age: "yesterday", sources: 4, score: 90, reply: "Good timing. Let's talk.", good: true },
      { company: "Mosswell", reason: "Closed a seed round", age: "6 days ago", sources: 2, score: 81, reply: "Not this quarter.", good: false },
    ],
  },
  {
    label: "Launches",
    mid: 30,
    leads: [
      { company: "Pinecrest Labs", reason: "Launched a partner program", age: "3 days ago", sources: 3, score: 88, reply: "Send the case study.", good: true },
      { company: "Arden Robotics", reason: "Opened an EU waitlist", age: "5 days ago", sources: 2, score: 83, reply: "Looping in our COO.", good: true },
    ],
  },
  {
    label: "Expansion",
    mid: 90,
    leads: [
      { company: "Corvel Foods", reason: "Opened a Denver office", age: "1 week ago", sources: 3, score: 85, reply: "Yes, we're hiring there now.", good: true },
      { company: "Nimbus Dental", reason: "Entered two new states", age: "3 days ago", sources: 2, score: 87, reply: "Wrong person, sorry.", good: false },
    ],
  },
  {
    label: "Leaders",
    mid: 150,
    leads: [
      { company: "Tallis Group", reason: "Named a new CRO", age: "4 days ago", sources: 3, score: 91, reply: "New CRO here. Good timing.", good: true },
      { company: "Brightwell", reason: "Hired a VP of Marketing", age: "2 weeks ago", sources: 2, score: 80, reply: "Send something short.", good: true },
    ],
  },
  {
    label: "Tech",
    mid: 210,
    leads: [
      { company: "Ferro Systems", reason: "Moving off a legacy CRM", age: "5 days ago", sources: 3, score: 89, reply: "We're evaluating now.", good: true },
      { company: "Lumen Payroll", reason: "Added a data warehouse", age: "1 week ago", sources: 2, score: 82, reply: "What does it cost?", good: true },
    ],
  },
];

const NAMES = ["Vantor", "Quillby", "Seaforth", "Alder & Hale", "Plume", "Tessel", "Cobalt Row", "Wrenfield", "Ostra", "Juniper Ridge", "Brisk", "Marlow & Co"];
const NOTES = {
  detect: ["no fit with your profile", "outside your market", "already a customer", "too small for you"],
  verify: ["source page is gone", "older than 90 days", "one source, unconfirmed"],
  qualify: ["scored 48, below your bar", "scored 61, below 70", "no buyer to reach"],
} as const;

type Fate = "detect" | "verify" | "qualify" | "win";
/** Deterministic, so a visit always opens the same way: a win comes second. */
const SCRIPT: Fate[] = ["detect", "win", "verify", "detect", "qualify", "detect", "verify", "qualify", "detect"];

const START_WEIGHTS = [0.21, 0.18, 0.16, 0.14, 0.17, 0.14];
const START_COUNTS = { read: 1284, worth: 23, learned: 41 };

/* ── Static drawing helpers (server and client agree) ────────────────────── */

/** A fixed texture per tick, so a category reads as a bar of measurements. */
function grain(cat: number, j: number) {
  const s = Math.sin(j * 12.9898 + cat * 78.233) * 43758.5453;
  return 0.7 + 0.6 * (s - Math.floor(s));
}

function ticksPath(cat: number, w: number) {
  const base = 6 + w * 78;
  const start = CATS[cat].mid - SPAN / 2;
  let d = "";
  for (let j = 0; j < TICKS; j++) {
    const a = start + (j + 0.5) * (SPAN / TICKS);
    const [x1, y1] = polar(R_OUT + 5, a);
    const [x2, y2] = polar(R_OUT + 5 + base * grain(cat, j), a);
    d += `M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`;
  }
  return d;
}

/** An arc for text to sit on; `ccw` for the lower half, so the words read upright. */
function arcPath(r: number, from: number, to: number, ccw = false) {
  const [x1, y1] = polar(r, from);
  const [x2, y2] = polar(r, to);
  return `M${r1(x1)} ${r1(y1)}A${r} ${r} 0 0 ${ccw ? 0 : 1} ${r1(x2)} ${r1(y2)}`;
}

const pct = (w: number) => `${Math.round(w * 100)}%`;
const fmt = (n: number) => n.toLocaleString("en-US");

function spiralAt(a0: number, t: number): [number, number] {
  return polar(R_OUT - (R_OUT - R_END) * t, a0 + t * TURNS * 360);
}

/* ── Phases (the three readouts) ─────────────────────────────────────────── */

type Phase = "detect" | "qualify" | "learn";
const PHASES: { key: Phase; count: keyof typeof START_COUNTS; unit: string; note: string }[] = [
  {
    key: "detect",
    count: "read",
    unit: "signals read",
    note: "Detect: six kinds of public signal, read as they happen. Most give no reason to talk and are set aside where they land.",
  },
  {
    key: "qualify",
    count: "worth",
    unit: "worth a message",
    note: "Qualify: a signal moves in only with a dated source you can open, then a score above your bar. Every drop says why.",
  },
  {
    key: "learn",
    count: "learned",
    unit: "replies learned from",
    note: "Learn: each reply flows back to the rim. Kinds of signal that start conversations count for more, and the rest for less.",
  },
];
const CAPTION = "Illustrative. Companies are invented.";

/* ── The component ───────────────────────────────────────────────────────── */

export function HeroEngine() {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const control = useRef<{ setPaused: (p: boolean) => void } | null>(null);
  const [focus, setFocus] = useState<Phase | null>(null);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    if (!root || !svg) return;
    const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
    const qa = <T extends Element>(sel: string) => [...root.querySelectorAll<T>(sel)];

    const layer = q<SVGGElement>(".sg");
    const sweep = q<SVGGElement>(".sw");
    const tickEls = qa<SVGPathElement>(".tk");
    const catEls = qa<SVGGElement>(".ct");
    const pctEls = qa<SVGTSpanElement>(".pc");
    const gauge = q<SVGCircleElement>(".ga");
    const score = q<SVGTextElement>(".sc");
    const core = q<SVGCircleElement>(".co");
    const pulse = q<SVGCircleElement>(".pu");
    const fbPath = q<SVGPathElement>(".fp");
    const fbDot = q<SVGCircleElement>(".fd");
    const out = q<HTMLDivElement>(".out");
    const outName = q<HTMLElement>(".on");
    const outVal = q<HTMLElement>(".ov");
    const outLine = q<HTMLElement>(".ol");
    const counts = {
      read: q<HTMLElement>('[data-count="read"]'),
      worth: q<HTMLElement>('[data-count="worth"]'),
      learned: q<HTMLElement>('[data-count="learned"]'),
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = <K extends keyof SVGElementTagNameMap>(tag: K, cls: string) => {
      const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
      e.setAttribute("class", cls);
      return e;
    };

    /* State */
    const weights = [...START_WEIGHTS];
    const shown = [...START_WEIGHTS];
    const lastDrawn = shown.map(() => -1);
    const n = { ...START_COUNTS };
    let sweepAngle = -100;
    let pointerAngle: number | null = null;
    let hot = -1;
    let spawnClock = SPAWN_EVERY * 0.6;
    let scriptAt = 0;
    let nameAt = 0;
    let noteAt = 0;
    const leadAt = CATS.map(() => 0);
    let busy = false;

    type Sig = {
      cat: number;
      a0: number;
      fate: Fate;
      age: number;
      t: number;
      stage: "appear" | "travel" | "hop" | "drop";
      dropAge: number;
      lead?: Lead;
      g: SVGGElement;
      trail: SVGPathElement;
      dot: SVGCircleElement;
      ping: SVGCircleElement;
      label: SVGTextElement;
      x: number;
      y: number;
    };
    const sigs: Sig[] = [];

    type Win = { lead: Lead; cat: number; stage: "hold" | "return" | "after"; age: number; before: number; after: number; ctrl: [number, number]; end: [number, number] };
    let win: Win | null = null;
    let liftAge = -1;
    let liftCat = -1;

    const catOf = (a: number) => Math.floor(mod(a + 120, 360) / 60);

    const setOut = (state: string, name: string, val: string, line: string) => {
      out.dataset.state = state;
      outName.textContent = name;
      outVal.textContent = val;
      outLine.textContent = line;
      // Replay the entrance for each new event.
      out.classList.remove("fl");
      void out.offsetWidth;
      out.classList.add("fl");
    };

    const spawn = () => {
      let fate = SCRIPT[scriptAt++ % SCRIPT.length];
      if (fate === "win" && busy) fate = "qualify";
      const a0 = sweepAngle + (Math.random() - 0.5) * 10;
      const cat = catOf(a0);
      const g = el("g", "s");
      const trail = el("path", "st");
      const ping = el("circle", "sp");
      const dot = el("circle", "sd");
      const label = el("text", "sn");
      g.append(trail, ping, dot, label);
      layer.append(g);
      const [x, y] = spiralAt(a0, 0);
      const s: Sig = { cat, a0, fate, age: 0, t: 0, stage: "appear", dropAge: 0, g, trail, dot, ping, label, x, y };
      if (fate === "win") {
        busy = true;
        s.lead = CATS[cat].leads[leadAt[cat]++ % CATS[cat].leads.length];
        g.classList.add("win");
        label.textContent = s.lead.company;
      } else {
        label.textContent = NAMES[nameAt++ % NAMES.length];
      }
      // The name sits just inside the rim, on the side facing the centre.
      const c = Math.cos(rad(a0));
      const [lx, ly] = polar(R_OUT - 18, a0);
      label.setAttribute("x", `${r1(lx)}`);
      label.setAttribute("y", `${r1(ly + 4)}`);
      label.setAttribute("text-anchor", c > 0.35 ? "end" : c < -0.35 ? "start" : "middle");
      n.read++;
      counts.read.textContent = fmt(n.read);
      sigs.push(s);
    };

    const drop = (s: Sig) => {
      s.stage = "drop";
      s.dropAge = 0;
      s.g.classList.add("out");
      const pool = NOTES[s.fate as Exclude<Fate, "win">];
      s.label.textContent = pool[noteAt++ % pool.length];
      // The reason, beside the dot, facing the centre.
      const dirX = CX - s.x;
      const dirY = CY - s.y;
      const len = Math.hypot(dirX, dirY) || 1;
      s.label.setAttribute("x", `${r1(s.x + (dirX / len) * 12)}`);
      s.label.setAttribute("y", `${r1(s.y + (dirY / len) * 12 + 4)}`);
      s.label.setAttribute("text-anchor", dirX > 20 ? "start" : dirX < -20 ? "end" : "middle");
    };

    const arrive = (s: Sig) => {
      const lead = s.lead!;
      const [ex, ey] = polar(R_OUT, CATS[s.cat].mid);
      // The way back bows against the spiral's turn, so the two never share a line.
      const ctrl = polar(R_QUAL + 30, CATS[s.cat].mid - 55);
      win = { lead, cat: s.cat, stage: "hold", age: 0, before: weights[s.cat], after: weights[s.cat], ctrl, end: [ex, ey] };
      n.worth++;
      counts.worth.textContent = fmt(n.worth);
      score.textContent = `${lead.score}`;
      root.dataset.win = "hold";
      setOut(
        "win",
        lead.company,
        `${lead.score} · ${lead.score >= 88 ? "Hot" : "Warm"}`,
        `${lead.reason}, ${lead.age} · ${lead.sources} sources · Draft waiting for you`,
      );
      fbPath.setAttribute("d", `M${CX} ${CY}Q${r1(ctrl[0])} ${r1(ctrl[1])} ${r1(ex)} ${r1(ey)}`);
    };

    const learn = (w: Win) => {
      const i = w.cat;
      const before = weights[i];
      weights[i] = Math.min(0.3, Math.max(0.08, weights[i] + (w.lead.good ? 0.035 : -0.025)));
      const sum = weights.reduce((a, b) => a + b, 0);
      for (let k = 0; k < weights.length; k++) weights[k] /= sum;
      w.before = before;
      w.after = weights[i];
      liftAge = 0;
      liftCat = i;
      n.learned++;
      counts.learned.textContent = fmt(n.learned);
      const label = CATS[i].label;
      setOut(
        "learn",
        `${w.lead.company} replied`,
        `${label} ${pct(w.before)} → ${pct(w.after)}`,
        `“${w.lead.reply}” ${label} signals now count for ${w.lead.good ? "more" : "less"} in what Huntloop watches next.`,
      );
    };

    /* One step of the story; draws only when asked (the pre-roll skips it). */
    const step = (dt: number) => {
      // The sweep turns on its own, or follows the pointer while it is over the dial.
      if (pointerAngle === null) sweepAngle += (360 / SWEEP_PERIOD) * dt;
      else {
        const diff = mod(pointerAngle - sweepAngle + 180, 360) - 180;
        sweepAngle += diff * Math.min(1, dt * 7);
      }
      sweepAngle = mod(sweepAngle + 180, 360) - 180;

      spawnClock += dt;
      if (spawnClock >= SPAWN_EVERY) {
        spawnClock -= SPAWN_EVERY;
        spawn();
      }

      for (let i = sigs.length - 1; i >= 0; i--) {
        const s = sigs[i];
        s.age += dt;
        if (s.stage === "appear") {
          if (s.age >= APPEAR) {
            if (s.fate === "detect") drop(s);
            else s.stage = "travel";
          }
        } else if (s.stage === "travel") {
          const stop = s.fate === "verify" ? T_VERIFY : s.fate === "qualify" ? T_QUAL : 1;
          s.t = Math.min(stop, s.t + dt / TRAVEL);
          [s.x, s.y] = spiralAt(s.a0, s.t);
          if (s.t >= stop) {
            if (s.fate === "win") {
              s.stage = "hop";
              s.dropAge = 0;
            } else drop(s);
          }
        } else if (s.stage === "hop") {
          s.dropAge += dt;
          const k = easeInOut(clamp01(s.dropAge / HOP));
          const [ex, ey] = spiralAt(s.a0, 1);
          s.x = ex + (CX - ex) * k;
          s.y = ey + (CY - ey) * k;
          if (s.dropAge >= HOP) {
            arrive(s);
            s.stage = "drop";
            s.dropAge = 0;
            s.g.classList.add("done");
          }
        } else {
          s.dropAge += dt;
          if (s.dropAge >= DROP) {
            s.g.remove();
            sigs.splice(i, 1);
          }
        }
      }

      if (win) {
        win.age += dt;
        if (win.stage === "hold" && win.age >= HOLD) {
          win.stage = "return";
          win.age = 0;
          root.dataset.win = "return";
        } else if (win.stage === "return" && win.age >= RETURN) {
          learn(win);
          win.stage = "after";
          win.age = 0;
          root.dataset.win = "after";
          busy = false;
        } else if (win.stage === "after" && win.age >= 1.2) {
          delete root.dataset.win;
        }
      }
      if (liftAge >= 0) {
        liftAge += dt;
        if (liftAge > 1.6) liftAge = -1;
      }
      for (let k = 0; k < shown.length; k++) shown[k] += (weights[k] - shown[k]) * Math.min(1, dt * 2.4);
    };

    const draw = () => {
      sweep.setAttribute("transform", `rotate(${r1(sweepAngle)} ${CX} ${CY})`);
      const h = catOf(sweepAngle);
      if (h !== hot) {
        catEls[hot]?.classList.remove("hot");
        catEls[h]?.classList.add("hot");
        hot = h;
      }
      for (let k = 0; k < shown.length; k++) {
        if (Math.abs(shown[k] - lastDrawn[k]) > 0.0008) {
          tickEls[k].setAttribute("d", ticksPath(k, shown[k]));
          pctEls[k].textContent = ` ${pct(shown[k])}`;
          lastDrawn[k] = shown[k];
        }
        catEls[k].classList.toggle("lift", k === liftCat && liftAge >= 0);
      }

      for (const s of sigs) {
        s.dot.setAttribute("cx", `${r1(s.x)}`);
        s.dot.setAttribute("cy", `${r1(s.y)}`);
        const appear = clamp01(s.age / 0.35);
        s.dot.setAttribute("r", `${r1(1 + 2.6 * easeOut(appear))}`);
        const ping = clamp01(s.age / 0.9);
        s.ping.setAttribute("cx", `${r1(s.x)}`);
        s.ping.setAttribute("cy", `${r1(s.y)}`);
        s.ping.setAttribute("r", `${r1(3 + 15 * easeOut(ping))}`);
        s.ping.style.opacity = `${r1((1 - ping) * 0.8 * 10) / 10}`;
        if (s.t > 0) {
          const steps = Math.max(2, Math.ceil(s.t * 70));
          let d = "";
          for (let i = 0; i <= steps; i++) {
            const [x, y] = spiralAt(s.a0, (s.t * i) / steps);
            d += `${i ? "L" : "M"}${r1(x)} ${r1(y)}`;
          }
          if (s.stage === "hop") d += `L${r1(s.x)} ${r1(s.y)}`;
          s.trail.setAttribute("d", d);
        }
        // The name shows as the signal lands, then gives way; a drop's reason holds, then fades.
        let lo: number;
        if (s.stage === "drop") lo = s.g.classList.contains("done") ? 0 : 1 - clamp01((s.dropAge - 0.7) / 0.9);
        else if (s.fate === "win") lo = clamp01(s.age / 0.3);
        else lo = clamp01(s.age / 0.25) * (1 - clamp01((s.age - 1.1) / 0.4));
        s.label.style.opacity = `${Math.round(lo * 100) / 100}`;
        s.g.style.opacity = s.stage === "drop" ? `${Math.round((1 - clamp01((s.dropAge - 0.4) / (DROP - 0.4))) * 100) / 100}` : "";
      }

      // The centre: the target opens into a score, then closes back to the dot.
      if (win) {
        const fill = win.stage === "hold" ? easeOut(clamp01(win.age / 0.9)) * win.lead.score : win.stage === "return" ? win.lead.score : (1 - clamp01(win.age / 0.8)) * win.lead.score;
        gauge.setAttribute("stroke-dasharray", `${r1(fill)} 100`);
        const pk = win.stage === "hold" ? clamp01(win.age / 1) : 1;
        pulse.setAttribute("r", `${r1(10 + 70 * easeOut(pk))}`);
        pulse.style.opacity = `${r1((1 - pk) * 0.7 * 10) / 10}`;
        if (win.stage === "return") {
          const k = easeInOut(clamp01(win.age / RETURN));
          const [c1, c2] = win.ctrl;
          const [e1, e2] = win.end;
          const x = (1 - k) ** 2 * CX + 2 * (1 - k) * k * c1 + k * k * e1;
          const y = (1 - k) ** 2 * CY + 2 * (1 - k) * k * c2 + k * k * e2;
          fbDot.setAttribute("cx", `${r1(x)}`);
          fbDot.setAttribute("cy", `${r1(y)}`);
          fbPath.style.strokeDashoffset = `${r1(100 - k * 100)}`;
        }
      } else {
        gauge.setAttribute("stroke-dasharray", "0 100");
      }
      core.setAttribute("r", root.dataset.win === "hold" || root.dataset.win === "return" ? "0" : "6");
    };

    /* Pre-roll: open on a story already moving. Reduced motion stops here on
       a frame where an opportunity has just been qualified. */
    const pre = reduced ? 8.2 : 2.2;
    for (let t = 0; t < pre; t += 1 / 30) step(1 / 30);
    draw();
    if (reduced) {
      setStill(true);
      return () => {
        layer.replaceChildren();
      };
    }

    let raf = 0;
    let last = 0;
    let inView = true;
    let isPaused = false;
    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      const run = inView && !isPaused && document.visibilityState === "visible";
      if (run && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      inView = Boolean(e?.isIntersecting);
      sync();
    });
    io.observe(root);
    document.addEventListener("visibilitychange", sync);
    control.current = {
      setPaused: (p) => {
        isPaused = p;
        sync();
      },
    };

    // Point at the rim and the sweep turns to read there.
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = svg.getBoundingClientRect();
      const x = ((e.clientX - box.left) / box.width) * VW - CX;
      const y = ((e.clientY - box.top) / box.height) * VH - CY;
      const d = Math.hypot(x, y);
      pointerAngle = d > R_END && d < R_LABEL + 40 ? (Math.atan2(y, x) * 180) / Math.PI : null;
    };
    const leave = () => {
      pointerAngle = null;
    };
    svg.addEventListener("pointermove", move, { passive: true });
    svg.addEventListener("pointerleave", leave, { passive: true });
    sync();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      svg.removeEventListener("pointermove", move);
      svg.removeEventListener("pointerleave", leave);
      layer.replaceChildren();
      control.current = null;
    };
  }, []);

  useEffect(() => {
    control.current?.setPaused(paused);
  }, [paused]);

  const focused = PHASES.find((p) => p.key === focus);

  return (
    <div ref={rootRef} className="eng" data-focus={focus ?? undefined}>
      <figure className="dial">
        <svg ref={svgRef} viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true" focusable="false">
          <defs>
            <path id="eng-arc-v" d={arcPath(R_VERIFY, 146, 104, true)} />
            <path id="eng-arc-q" d={arcPath(R_QUAL, 170, 90, true)} />
          </defs>

          {/* Rings: the rim, then the two checks a signal must pass. */}
          <g className="z-q">
            <circle className="rg rim" cx={CX} cy={CY} r={R_OUT} />
            <circle className="rg" cx={CX} cy={CY} r={R_VERIFY} />
            <circle className="rg" cx={CX} cy={CY} r={R_QUAL} />
            <text className="rl">
              <textPath href="#eng-arc-v">dated source</textPath>
            </text>
            <text className="rl">
              <textPath href="#eng-arc-q">scored above your bar</textPath>
            </text>
          </g>

          {/* The sweep: a bearing and a faint wedge behind it. */}
          <g className="sw z-d" transform={`rotate(-100 ${CX} ${CY})`}>
            <path className="wd" d={`M${CX} ${CY}L${polar(R_OUT, -26).map(r1).join(" ")}A${R_OUT} ${R_OUT} 0 0 1 ${CX + R_OUT} ${CY}Z`} />
            <line className="bl" x1={CX + R_END} y1={CY} x2={CX + R_OUT + 44} y2={CY} />
          </g>

          {/* Six kinds of signal around the rim; tick length is how much each counts. */}
          {CATS.map((c, i) => {
            const [lx, ly] = polar(R_LABEL, c.mid);
            const cos = Math.cos(rad(c.mid));
            const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";
            return (
              <g key={c.label} className="ct">
                <path className="tk z-t" d={ticksPath(i, START_WEIGHTS[i])} />
                <text className="cl" x={r1(lx)} y={r1(ly + 5)} textAnchor={anchor}>
                  <tspan className="z-d">{c.label}</tspan>
                  <tspan className="pc z-l">{` ${pct(START_WEIGHTS[i])}`}</tspan>
                </text>
              </g>
            );
          })}

          <g className="sg z-q" />

          {/* The way back: a reply returning to the rim. */}
          <g className="fb z-l">
            <path className="fp" pathLength={100} />
            <circle className="fd" r={4} />
          </g>

          {/* The target: the mark's blue dot, which opens into a score. */}
          <g className="cn z-q">
            <circle className="gt" cx={CX} cy={CY} r={R_GAUGE} />
            <circle className="ga" cx={CX} cy={CY} r={R_GAUGE} pathLength={100} strokeDasharray="0 100" transform={`rotate(-90 ${CX} ${CY})`} />
            <circle className="pu" cx={CX} cy={CY} r={10} />
            <circle className="co" cx={CX} cy={CY} r={6} />
            <text className="sc" x={CX} y={CY + 11} textAnchor="middle" />
          </g>
        </svg>
        <figcaption className="sr-only">
          A diagram of how Huntloop works: signals from six kinds of public source reach an outer ring, where most are set
          aside. The few with a dated source and a high enough score spiral inward to the centre and become an opportunity,
          with a draft that waits for you. Its reply travels back out and changes how much that kind of signal counts.
        </figcaption>
      </figure>

      <div className="out" data-state="idle">
        <p className="o1">
          <b className="on">Watching six kinds of signal</b>
          <span className="ov" />
        </p>
        <p className="ol">Most are set aside. The few with a dated, sourced reason move inward.</p>
      </div>

      <div className="rd" role="group" aria-label="Focus the engine on one step">
        {PHASES.map((p) => (
          <button key={p.key} type="button" aria-pressed={focus === p.key} onClick={() => setFocus(focus === p.key ? null : p.key)}>
            <b data-count={p.count}>{fmt(START_COUNTS[p.count])}</b>
            <span>{p.unit}</span>
          </button>
        ))}
        {!still && (
          <button type="button" className="pz" aria-label={paused ? "Play the animation" : "Pause the animation"} onClick={() => setPaused(!paused)}>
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
      <p className="ecap" aria-live="polite">
        {focused ? focused.note : CAPTION}
      </p>
    </div>
  );
}
