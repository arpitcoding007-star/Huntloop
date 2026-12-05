"use client";

import { Building2, Crosshair, FileSearch, FileText, Pause, Play, Radar, RefreshCw, Send, Briefcase, Check, X, Repeat } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * The Intelligence Engine, second direction (design preview, not live).
 *
 * A horizontal pipeline read left to right, then back along the floor:
 *
 *   signals   many thin streams converge from the left, each a public event.
 *   lenses    four stages as glass lenses on one beam, with the Huntloop mark
 *             as the core: Discover, Research, [mark], Qualify, Outreach.
 *             Between lenses, what fails falls away; each lens counts what
 *             it kept this cycle.
 *   output    one opportunity leaves on the right with its evidence and score.
 *   learn     a dot runs back along the loop under the lenses, and the cycle
 *             bar records what was kept, set aside and learned, then counts
 *             the next cycle.
 *
 * Blue brand tokens only; light and dark follow the theme. One rAF loop,
 * paused off screen, in hidden tabs and on request; reduced motion gets a
 * still frame. Every company is invented.
 */

/* ── Geometry (SVG user units) ───────────────────────────────────────────── */

const VW = 1200;
const VH = 440;
const AY = 232; // the beam
const RY = 136; // lens half-height
const RX = 30; // lens half-width
const DEPTH = 12; // lens thickness
const CORE = { x: 610, rx: 70, ry: 146 };
const LOOP = { cx: 610, cy: 250, rx: 330, ry: 150 };
const START_X = 300;
const END_X = 905;

type StageKey = "discover" | "research" | "qualify" | "outreach";
const STAGES: { key: StageKey; x: number; name: string; desc: string; unit: string; base: number; Icon: typeof Radar }[] = [
  { key: "discover", x: 340, name: "Discover", desc: "Find signals", unit: "signals", base: 1284, Icon: Radar },
  { key: "research", x: 470, name: "Research", desc: "Check the source", unit: "with evidence", base: 212, Icon: FileSearch },
  { key: "qualify", x: 750, name: "Qualify", desc: "Score with reasons", unit: "qualified", base: 38, Icon: Crosshair },
  { key: "outreach", x: 880, name: "Outreach", desc: "Draft for you", unit: "drafts", base: 9, Icon: Send },
];

/* ── Timing (seconds) ────────────────────────────────────────────────────── */

const CYCLE = 10;
const BEAM = 4; // the pulse crosses the lenses
const SWAP = 4.1; // the opportunity changes
const FB_FROM = 4.6;
const FB_TO = 7.8; // the way back along the loop
const TURN = 8; // the next cycle is counted

/* ── Content: illustrative, every company invented ───────────────────────── */

const LEADS = [
  { company: "Halden Health", reason: "Hiring a finance lead", source: "Job post · 3 days ago", score: 92 },
  { company: "Orbitline", reason: "Raised a Series B for EU growth", source: "Press release · yesterday", score: 90 },
  { company: "Tallis Group", reason: "Named a new CRO", source: "Company blog · 4 days ago", score: 88 },
  { company: "Ferro Systems", reason: "Moving off a legacy CRM", source: "Job post · 5 days ago", score: 89 },
  { company: "Corvel Foods", reason: "Opened a Denver office", source: "Local news · 1 week ago", score: 86 },
];
const RULES = [
  { kept: "Finance-lead job posts", dropped: "Seed rounds under $2M", learned: "Posts under 14 days old get twice the replies" },
  { kept: "Series B in your regions", dropped: "Office moves with no hiring", learned: "New CROs reply most in their first month" },
  { kept: "CRM migration posts", dropped: "Launches with no partner page", learned: "Two sources beat one by 31%" },
  { kept: "New leaders in sales", dropped: "Companies under 20 people", learned: "Shorter first lines get more replies" },
];
const SIGNAL_KINDS = ["Hiring", "Funding", "Expansion", "Launches", "New leaders"];

/* ── Seeded shapes (server and client agree) ─────────────────────────────── */

const r1 = (n: number) => Math.round(n * 10) / 10;
function seeded(i: number) {
  const s = Math.sin(i * 91.7 + 13.1) * 43758.5453;
  return s - Math.floor(s);
}
const STREAMS = Array.from({ length: 22 }, (_, i) => {
  const x0 = 110 + seeded(i) * 150;
  const y0 = 40 + seeded(i + 50) * 380;
  const yEnd = AY + (seeded(i + 99) - 0.5) * 10;
  const end = STAGES[0].x - RX;
  return `M${r1(x0)} ${r1(y0)}C${r1(x0 + 90)} ${r1(y0)} ${r1(end - 120)} ${r1(yEnd)} ${end} ${r1(yEnd)}`;
});
const FAN = Array.from({ length: 9 }, (_, i) => {
  const y = AY + (i - 4) * 16;
  return `M${END_X} ${AY}C${END_X + 22} ${AY} ${END_X + 18} ${y} 950 ${y}`;
});

function lensRim(x: number) {
  return `M${x} ${AY - RY}L${x + DEPTH} ${AY - RY}M${x} ${AY + RY}L${x + DEPTH} ${AY + RY}`;
}
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/* ── The component ───────────────────────────────────────────────────────── */

export function HeroPipeline({ learnNote }: { learnNote: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const control = useRef<{ setPaused: (p: boolean) => void } | null>(null);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const [pinned, setPinned] = useState<StageKey | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const q = <T extends Element>(s: string) => root.querySelector<T>(s)!;
    const qa = <T extends Element>(s: string) => [...root.querySelectorAll<T>(s)];
    const NS = "http://www.w3.org/2000/svg";

    const lenses = qa<SVGGElement>(".ln");
    const labels = qa<HTMLElement>(".sl");
    const countEls = qa<HTMLElement>(".sl .p-n");
    const streams = qa<SVGPathElement>(".stm");
    const streamDots = q<SVGGElement>(".sdots");
    const dropLayer = q<SVGGElement>(".drops");
    const pulse = q<SVGGElement>(".pl");
    const fbDot = q<SVGCircleElement>(".fbd");
    const core = q<SVGGElement>(".core");
    const learnBox = q<HTMLElement>(".lb");
    const kinds = qa<HTMLElement>(".kinds li");
    const card = q<HTMLElement>(".p-card");
    const cName = q<HTMLElement>(".p-card .p-cn");
    const cReason = q<HTMLElement>(".p-card .cr");
    const cSource = q<HTMLElement>(".p-card .cs");
    const cScore = q<HTMLElement>(".p-card .sv");
    const bar = q<HTMLElement>(".cyc");
    const cycNow = q<HTMLElement>(".cyc .p-now");
    const cycNext = q<HTMLElement>(".cyc .p-nx");
    const kept = q<HTMLElement>('.cyc [data-r="kept"]');
    const dropped = q<HTMLElement>('.cyc [data-r="dropped"]');
    const learned = q<HTMLElement>('.cyc [data-r="learned"]');

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* Signals in: a dot on every stream, at its own pace. */
    const lens = streams.map((p) => p.getTotalLength());
    const dots = streams.map((_, i) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("r", i % 4 === 0 ? "2.4" : "1.6");
      c.setAttribute("class", i % 4 === 0 ? "sdot p-k" : "sdot");
      streamDots.append(c);
      return { el: c, p: seeded(i + 7), v: 0.16 + seeded(i + 3) * 0.18 };
    });

    /* What falls away between lenses. */
    type Drop = { el: SVGCircleElement; x: number; y: number; vy: number; age: number };
    const drops: Drop[] = [];
    const gaps = [
      { from: STAGES[0].x + RX, to: STAGES[1].x - RX, every: 0.12 },
      { from: STAGES[1].x + RX, to: CORE.x - CORE.rx, every: 0.3 },
      { from: CORE.x + CORE.rx, to: STAGES[2].x - RX, every: 0.7 },
      { from: STAGES[2].x + RX, to: STAGES[3].x - RX, every: 1.3 },
    ];
    const gapClock = gaps.map(() => 0);

    let t = 2.2;
    let cycle = 12;
    let leadAt = 0;
    let ruleAt = 0;
    let kindAt = 0;
    let kindClock = 0;
    const onUntil = STAGES.map(() => -1);
    const counts = STAGES.map((s) => s.base);
    const shownCounts = [...counts];
    let swapped = false;
    let turned = false;
    let scoreFrom = 0;
    let scoreAt = -1;

    const flash = (el: HTMLElement) => {
      el.classList.remove("fl");
      void el.offsetWidth;
      el.classList.add("fl");
    };

    const step = (dt: number) => {
      t += dt;
      if (t >= CYCLE) {
        t -= CYCLE;
        swapped = false;
        turned = false;
        // A new cycle reads a slightly different market.
        STAGES.forEach((s, i) => (counts[i] = Math.round(s.base * (0.94 + Math.random() * 0.12))));
      }

      for (const d of dots) d.p = (d.p + dt * d.v) % 1;

      // Kinds of signal take turns in the list on the left.
      kindClock += dt;
      if (kindClock > 1.4) {
        kindClock = 0;
        kindAt = (kindAt + 1) % SIGNAL_KINDS.length;
      }

      gaps.forEach((g, i) => {
        gapClock[i] += dt;
        if (gapClock[i] < g.every || drops.length > 26) return;
        gapClock[i] = 0;
        const el = document.createElementNS(NS, "circle");
        el.setAttribute("r", "1.8");
        el.setAttribute("class", "drop");
        dropLayer.append(el);
        drops.push({ el, x: g.from + Math.random() * (g.to - g.from), y: AY, vy: 18 + Math.random() * 30, age: 0 });
      });
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.age += dt;
        d.vy += 90 * dt;
        d.y += d.vy * dt;
        if (d.age > 1.1) {
          d.el.remove();
          drops.splice(i, 1);
        }
      }

      // The pulse lights each lens as it passes.
      if (t < BEAM) {
        const x = START_X + ((END_X - START_X) * t) / BEAM;
        STAGES.forEach((s, i) => {
          if (Math.abs(x - s.x) < 8 && onUntil[i] < t) onUntil[i] = t + 1.3;
        });
      }
      for (let i = 0; i < shownCounts.length; i++) {
        const lit = t < onUntil[i];
        if (lit) shownCounts[i] += (counts[i] - shownCounts[i]) * Math.min(1, dt * 5);
      }

      if (!swapped && t >= SWAP) {
        swapped = true;
        leadAt = (leadAt + 1) % LEADS.length;
        const l = LEADS[leadAt];
        cName.textContent = l.company;
        cReason.textContent = l.reason;
        cSource.textContent = l.source;
        scoreFrom = 60;
        scoreAt = 0;
        flash(card);
      }
      if (scoreAt >= 0) {
        scoreAt += dt;
        const k = Math.min(1, scoreAt / 0.9);
        cScore.textContent = `${Math.round(scoreFrom + (LEADS[leadAt].score - scoreFrom) * (1 - (1 - k) ** 3))}`;
        if (k >= 1) scoreAt = -1;
      }

      if (!turned && t >= TURN) {
        turned = true;
        cycle++;
        ruleAt = (ruleAt + 1) % RULES.length;
        const r = RULES[ruleAt];
        cycNow.textContent = `Cycle ${cycle}`;
        cycNext.textContent = `Cycle ${cycle + 1} next`;
        kept.textContent = r.kept;
        dropped.textContent = r.dropped;
        learned.textContent = r.learned;
        flash(bar);
      }
    };

    const draw = () => {
      dots.forEach((d, i) => {
        const pt = streams[i].getPointAtLength(d.p * lens[i]);
        d.el.setAttribute("cx", `${r1(pt.x)}`);
        d.el.setAttribute("cy", `${r1(pt.y)}`);
        d.el.style.opacity = `${r1(Math.min(1, d.p * 6) * (1 - Math.max(0, d.p - 0.85) / 0.15))}`;
      });
      for (const d of drops) {
        d.el.setAttribute("cx", `${r1(d.x)}`);
        d.el.setAttribute("cy", `${r1(d.y)}`);
        d.el.style.opacity = `${r1(Math.max(0, 0.8 - d.age * 0.75))}`;
      }
      kinds.forEach((k, i) => k.classList.toggle("on", i === kindAt));

      if (t < BEAM) {
        const x = START_X + ((END_X - START_X) * t) / BEAM;
        pulse.setAttribute("transform", `translate(${r1(x)} 0)`);
        pulse.style.opacity = "1";
      } else pulse.style.opacity = "0";
      core.classList.toggle("on", t > ((CORE.x - 40 - START_X) / (END_X - START_X)) * BEAM && t < BEAM + 0.6);

      lenses.forEach((l, i) => {
        const lit = t < onUntil[i];
        l.classList.toggle("on", lit);
        labels[i].classList.toggle("on", lit);
        countEls[i].textContent = fmt(shownCounts[i]);
      });

      if (t >= FB_FROM && t <= FB_TO) {
        const k = (t - FB_FROM) / (FB_TO - FB_FROM);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const a = e * Math.PI; // right → floor → left
        fbDot.setAttribute("cx", `${r1(LOOP.cx + LOOP.rx * Math.cos(a))}`);
        fbDot.setAttribute("cy", `${r1(LOOP.cy + LOOP.ry * Math.sin(a))}`);
        fbDot.style.opacity = "1";
        learnBox.classList.toggle("on", e > 0.3 && e < 0.8);
      } else {
        fbDot.style.opacity = "0";
        learnBox.classList.remove("on");
      }
    };

    if (reduced) {
      draw();
      setStill(true);
      return () => {
        streamDots.replaceChildren();
        dropLayer.replaceChildren();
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
    draw();
    sync();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      streamDots.replaceChildren();
      dropLayer.replaceChildren();
      control.current = null;
    };
  }, []);

  useEffect(() => {
    control.current?.setPaused(paused);
  }, [paused]);

  const lead = LEADS[0];
  const rule = RULES[0];
  const pct = (x: number) => `${(x / VW) * 100}%`;

  return (
    <div ref={rootRef} className="p-pipe" data-pin={pinned ?? undefined}>
      <div className="stage">
        <ul className="kinds" aria-label="Business signals Huntloop reads">
          <li className="p-hd">Business signals</li>
          {SIGNAL_KINDS.map((k) => (
            <li key={k}>{k}</li>
          ))}
          <li className="more">and more</li>
        </ul>

        <div className="canvas">
          <svg viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id="pp-lens" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" className="s1" />
                <stop offset="0.55" className="s0" />
                <stop offset="1" className="s2" />
              </linearGradient>
              <radialGradient id="pp-halo">
                <stop offset="0" className="h1" />
                <stop offset="1" className="h0" />
              </radialGradient>
              <linearGradient id="pp-beam" gradientUnits="userSpaceOnUse" x1={-70} x2={0} y1={0} y2={0}>
                <stop offset="0" className="b0" />
                <stop offset="1" className="b1" />
              </linearGradient>
              {STAGES.map((s) => (
                <clipPath key={s.key} id={`pp-clip-${s.key}`}>
                  <ellipse cx={s.x} cy={AY} rx={RX - 2} ry={RY - 2} />
                </clipPath>
              ))}
            </defs>

            {/* The floor: the loop back from Outreach to Discover. */}
            <ellipse className="loop back" cx={LOOP.cx} cy={LOOP.cy} rx={LOOP.rx} ry={LOOP.ry} />
            <path
              className="loop front"
              d={`M${LOOP.cx + LOOP.rx} ${LOOP.cy}A${LOOP.rx} ${LOOP.ry} 0 0 1 ${LOOP.cx - LOOP.rx} ${LOOP.cy}`}
            />
            <path className="arw" d={`M${LOOP.cx - 200} ${r1(LOOP.cy + LOOP.ry * 0.79)}l9 -5m-9 5l8 6`} />
            <path className="arw" d={`M${LOOP.cx + 200} ${r1(LOOP.cy + LOOP.ry * 0.79)}l-9 -6m9 6l-10 3`} transform={`rotate(180 ${LOOP.cx + 200} ${r1(LOOP.cy + LOOP.ry * 0.79)})`} />

            <ellipse className="halo" cx={CORE.x} cy={AY} rx={260} ry={170} />

            {/* Signals in */}
            {STREAMS.map((d, i) => (
              <path key={i} className="stm" d={d} />
            ))}
            <g className="sdots" />

            {/* The beam */}
            <line className="beam" x1={STAGES[0].x - RX} y1={AY} x2={END_X} y2={AY} />
            <line className="beam flow" x1={STAGES[0].x - RX} y1={AY} x2={END_X} y2={AY} />
            {FAN.map((d, i) => (
              <path key={i} className="fan" d={d} />
            ))}
            <g className="drops" />

            {/* Lenses */}
            {STAGES.map((s, i) => (
              <g key={s.key} className={`ln ln-${s.key}`}>
                <line className="p-lead" x1={s.x} y1={58} x2={s.x} y2={AY - RY - 4} />
                <ellipse className="rim" cx={s.x + DEPTH} cy={AY} rx={RX} ry={RY} />
                <path className="rim" d={lensRim(s.x)} />
                <ellipse className="glass" cx={s.x} cy={AY} rx={RX} ry={RY} />
                <g clipPath={`url(#pp-clip-${s.key})`} className="tex">
                  <Texture kind={s.key} x={s.x} index={i} />
                </g>
              </g>
            ))}

            {/* The core: the Huntloop mark in a thick ring */}
            <g className="core">
              <ellipse className="rim" cx={CORE.x + 16} cy={AY} rx={CORE.rx} ry={CORE.ry} />
              <path className="rim" d={`M${CORE.x} ${AY - CORE.ry}L${CORE.x + 16} ${AY - CORE.ry}M${CORE.x} ${AY + CORE.ry}L${CORE.x + 16} ${AY + CORE.ry}`} />
              <ellipse className="p-ring" cx={CORE.x} cy={AY} rx={CORE.rx} ry={CORE.ry} />
              <ellipse className="p-ring in" cx={CORE.x} cy={AY} rx={CORE.rx - 13} ry={CORE.ry - 13} />
              <g transform={`translate(${CORE.x - 34} ${AY - 34}) scale(2.125)`}>
                <path
                  className="mark"
                  pathLength={100}
                  d="M22.1 5.43A11.99 11.99 0 0 1 25.88 9.58A11.57 11.57 0 0 1 27.29 14.81A11.15 11.15 0 0 1 26.21 19.92A10.72 10.72 0 0 1 23.04 23.81A10.3 10.3 0 0 1 18.61 25.75A9.88 9.88 0 0 1 13.99 25.46A9.46 9.46 0 0 1 10.18 23.19A9.04 9.04 0 0 1 7.93 19.59A8.62 8.62 0 0 1 7.6 15.56A8.2 8.2 0 0 1 9.08 12.01A7.77 7.77 0 0 1 11.88 9.66A7.35 7.35 0 0 1 15.25 8.9A6.93 6.93 0 0 1 18.41 9.73A6.51 6.51 0 0 1 20.68 11.78"
                />
                <circle className="mdot" cx={16} cy={16} r={2.8} />
              </g>
            </g>

            <g className="pl" style={{ opacity: 0 }}>
              <line className="pls" x1={-70} y1={AY} x2={0} y2={AY} />
              <circle className="plh" cx={0} cy={AY} r={3.5} />
            </g>
            <circle className="fbd" r={4} style={{ opacity: 0 }} />
          </svg>

          {/* Stage labels sit on the lenses' leader lines. */}
          {STAGES.map((s) => (
            <button
              key={s.key}
              type="button"
              className="sl"
              style={{ left: pct(s.x) }}
              aria-pressed={pinned === s.key}
              onClick={() => setPinned(pinned === s.key ? null : s.key)}
            >
              <span className="p-nm">
                <s.Icon aria-hidden="true" />
                {s.name}
              </span>
              <span className="ds">{s.desc}</span>
              <span className="p-ct">
                <b className="p-n">{fmt(s.base)}</b> <span className="u">{s.unit}</span>
              </span>
            </button>
          ))}

          <div className="lb" style={{ left: pct(LOOP.cx) }}>
            <span className="p-nm">
              <Repeat aria-hidden="true" />
              Learn and adapt
            </span>
            <span className="ds">{learnNote}</span>
          </div>
        </div>

        <article className="p-card" aria-label="Example opportunity">
          <p className="p-tg">
            <Building2 aria-hidden="true" />
            Opportunity found
          </p>
          <h3 className="p-cn">{lead.company}</h3>
          <ul>
            <li>
              <Briefcase aria-hidden="true" />
              <span className="cr">{lead.reason}</span>
            </li>
            <li>
              <FileText aria-hidden="true" />
              <span className="cs">{lead.source}</span>
            </li>
            <li className="scr">
              <Crosshair aria-hidden="true" />
              <span>Opportunity score</span>
              <b className="sv">{lead.score}</b>
            </li>
          </ul>
          <p className="dr">Draft waiting for your approval</p>
        </article>
      </div>

      <div className="cyc" role="group" aria-label="This cycle">
        <p className="cy">
          <RefreshCw aria-hidden="true" />
          <b className="p-now">Cycle 12</b>
        </p>
        <p className="it">
          <Check aria-hidden="true" />
          <span>
            <b>Kept</b>
            <span data-r="kept">{rule.kept}</span>
          </span>
        </p>
        <p className="it">
          <X aria-hidden="true" />
          <span>
            <b>Set aside</b>
            <span data-r="dropped">{rule.dropped}</span>
          </span>
        </p>
        <p className="it">
          <Repeat aria-hidden="true" />
          <span>
            <b>Learned</b>
            <span data-r="learned">{rule.learned}</span>
          </span>
        </p>
        <p className="p-nx">Cycle 13 next</p>
        {!still && (
          <button type="button" className="pz" aria-label={paused ? "Play the animation" : "Pause the animation"} onClick={() => setPaused(!paused)}>
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        )}
      </div>
      <p className="sr-only">
        A diagram of how Huntloop works: public business signals stream in from the left and pass through four stages,
        Discover, Research, Qualify and Outreach, around the Huntloop mark. At each stage most fall away. One opportunity
        leaves on the right with its evidence and score, and a draft waits for your approval. What the replies teach
        flows back along a loop to the start, and the next cycle begins with sharper targeting. Companies are invented.
      </p>
    </div>
  );
}

/** What each lens is made of: a field of dots, evidence cards, a measuring grid, lines converging. */
function Texture({ kind, x, index }: { kind: StageKey; x: number; index: number }) {
  if (kind === "discover") {
    const dots = [];
    for (let c = -2; c <= 2; c++)
      for (let y = -126; y <= 126; y += 12) {
        const hit = seeded(c * 31 + y + index) > 0.82;
        dots.push(<circle key={`${c}${y}`} className={hit ? "d hit" : "d"} cx={x + c * 9} cy={AY + y} r={1.5} />);
      }
    return <>{dots}</>;
  }
  if (kind === "research") {
    return (
      <>
        {[-84, -42, 0, 42, 84].map((y, i) => (
          <g key={y} className={i === 2 ? "ev hit" : "ev"}>
            <rect x={x - 16} y={AY + y - 13} width={24} height={26} rx={3} />
            <line x1={x - 11} y1={AY + y - 5} x2={x + 3} y2={AY + y - 5} />
            <line x1={x - 11} y1={AY + y + 1} x2={x} y2={AY + y + 1} />
          </g>
        ))}
      </>
    );
  }
  if (kind === "qualify") {
    const lines = [];
    for (let gx = -28; gx <= 28; gx += 7) lines.push(<line key={`v${gx}`} className="gr" x1={x + gx} y1={AY - RY} x2={x + gx} y2={AY + RY} />);
    for (let gy = -132; gy <= 132; gy += 12) lines.push(<line key={`h${gy}`} className="gr" x1={x - RX} y1={AY + gy} x2={x + RX} y2={AY + gy} />);
    return (
      <>
        {lines}
        <circle className="cx" cx={x} cy={AY} r={10} />
      </>
    );
  }
  return (
    <>
      {[-120, -90, -60, -30, 0, 30, 60, 90, 120].map((y) => (
        <path key={y} className="cv" d={`M${x - RX} ${AY + y}C${x - 6} ${AY + y} ${x + 6} ${AY + y * 0.15} ${x + RX} ${AY}`} />
      ))}
    </>
  );
}
