"use client";

import {
  Activity,
  ChevronLeft,
  FileSearch,
  GraduationCap,
  Pause,
  Play,
  Radar,
  Scale,
  Send,
  UserSearch,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { BRAND_MARK_DOT_R, BRAND_MARK_PATH, BRAND_MARK_STROKE } from "@huntloop/ui/brand";
import { IDLE_MS } from "./motion";
import { GLYPHS, SCENES, type Approved } from "./BentoScenes";

type Stage = {
  name: string;
  icon: LucideIcon;
  /** Where the stage's material comes from, beside its name when open. */
  note: string;
  /** One line on the closed card. */
  summary: string;
  /** What the stage left behind, on the closed card. */
  result: (approved: Approved, ruleOn: boolean) => string;
  /** How long the stage's own demonstration runs before the next one opens. */
  seconds: number;
};

/** One invented prospect, Northwind, followed through all seven stages. */
const STAGES: Stage[] = [
  { name: "Discover", icon: Radar, note: "From your profile", summary: "Search every source for a reason to talk now.", result: (_, r) => (r ? "5 with a reason" : "3 with a reason"), seconds: 7 },
  { name: "Research", icon: FileSearch, note: "From the source page", summary: "Read the page and keep only what it says.", result: () => "2 facts, 1 unknown", seconds: 6.5 },
  { name: "Qualify", icon: Scale, note: "Eight dimensions", summary: "Score eight ways and show the working.", result: () => "92, Hot", seconds: 6.5 },
  { name: "Find contacts", icon: UserSearch, note: "Ranked by persona", summary: "Rank the people and confirm the address.", result: () => "Dana, confirmed", seconds: 6.5 },
  { name: "Reach out", icon: Send, note: "Waiting for a person", summary: "Draft from the facts, then wait for you.", result: () => "Awaiting approval", seconds: 6.5 },
  { name: "Track", icon: Activity, note: "A reply arrives", summary: "Stop on reply and move the deal.", result: () => "Replied", seconds: 6.5 },
  {
    name: "Learn",
    icon: GraduationCap,
    note: "Feeds the next round",
    summary: "Turn outcomes into the next round's edge.",
    result: (a, r) => (r ? "Rule kept, under test" : a ? "Finding accepted" : "1 rule proposed"),
    seconds: 7.5,
  },
];

const N = STAGES.length;
const LAST = N - 1;
const HALF = (N - 1) / 2;
const pad = (i: number) => String(i + 1).padStart(2, "0");
/** A signed place on the ring, -3 … 3: where stage `i` sits when `at` is open. */
const cyc = (d: number) => ((((d + HALF) % N) + N) % N) - HALF;

/**
 * The carousel's geometry for a track `w` wide. The open card sits in the
 * middle; the others step down in width the further they are from it, the
 * nearest still a card, the rest spines. `tiers[k]` is the width of a card
 * k + 1 places away; cards further than `tiers.length` wait off the edges.
 * The open card takes whatever is left, so the row always fits exactly.
 */
type Geometry = { w: number; open: number; gap: number; tiers: number[] };
function geometry(w: number): Geometry {
  const pick = (gap: number, tiers: number[]): Geometry => ({
    w,
    gap,
    tiers,
    open: Math.max(0, w - 2 * tiers.reduce((s, t) => s + t + gap, 0)),
  });
  if (w >= 1060) return pick(14, [Math.round(w * 0.12), Math.round(w * 0.052), Math.round(w * 0.04)]);
  if (w >= 820) return pick(12, [64, 44, 34]);
  if (w >= 560) return pick(10, [48, 34]);
  return pick(8, [16]);
}
function place(g: Geometry, o: number) {
  const width = (k: number) => (k === 0 ? g.open : g.tiers[Math.min(Math.abs(k), g.tiers.length) - 1]!);
  const w = width(o);
  let x = (g.w - g.open) / 2;
  if (o > 0) {
    x += g.open + g.gap;
    for (let k = 1; k < o; k++) x += width(k) + g.gap;
  } else if (o < 0) {
    x -= g.gap + w;
    for (let k = 1; k < -o; k++) x -= width(k) + g.gap;
  }
  return { x: Math.round(x), w: Math.round(w), off: Math.abs(o) > g.tiers.length };
}

/**
 * How it works, as one continuous row (owner, 5 Dec 2026): a marquee of the
 * seven stages that runs right to left. The open card sits in the middle and
 * plays its stage; when that finishes it narrows as the next card slides in
 * from the right and opens. The stage that falls off the left edge comes back
 * in on the right, so the row never ends: the loop is the layout.
 *
 * Cards stay in stage order in the DOM (and for a screen reader); only their
 * place and width change, as transforms on a spring. Every card keeps the
 * same height, and the row is measured so it always fits its width exactly.
 *
 * The hub's memory is the mark in the bar above: every completed round adds a
 * ring around it, so the loop reads as a widening spiral, not a repeat. The
 * next Discover shows what the last rounds taught it.
 *
 * Timing lives in CSS: each scene is a set of delayed animations, and the
 * hairline along the open card's top edge is the stage's clock. Pausing, or
 * the section leaving the screen, pauses every animation at once.
 *
 * Rules it keeps:
 *  · It never accepts the finding or activates the rule. Once a person has
 *    accepted, the loop is theirs and autoplay stands aside until the next
 *    round. A rule a person turned on stays on in later rounds.
 *  · A hand holds it: a mouse resting on the open card, or a press or key
 *    inside, keeps the next stage from opening until IDLE_MS after.
 *  · Reduced motion: no animations, so no clock and no autoplay; every scene
 *    shows its finished state.
 */
export function Bento() {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const stage = useRef(0);
  const cyclesRef = useRef(0);
  const ruleRef = useRef(false);
  const flowN = useRef(0);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wrapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [at, setAt] = useState(0);
  /** The card that is closing, kept a moment so it can shrink with its scene. */
  const [leaving, setLeaving] = useState<number | null>(null);
  /** Cards that just went round the back of the row, and the side they came in on. */
  const [wraps, setWraps] = useState<Record<number, "l" | "r">>({});
  /** Times each stage has opened: the key that restarts its scene. */
  const [runs, setRuns] = useState<number[]>(() => STAGES.map(() => 0));
  const [approved, setApproved] = useState<Approved>(0);
  /** Completed rounds, and whether a person's rule was on in each. */
  const [history, setHistory] = useState<boolean[]>([]);
  const [ruleOn, setRuleOn] = useState(false);
  const [closed, setClosed] = useState(false);
  /** The last hand-off: which stage passed it on, keyed so its spark replays. */
  const [flow, setFlow] = useState({ id: -1, n: 0 });
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [looking, setLooking] = useState(false);
  const [touched, setTouched] = useState(false);
  const [ended, setEnded] = useState(false);
  const [geo, setGeo] = useState<Geometry | null>(null);
  const [resizing, setResizing] = useState(false);
  /* "polite" after a hand changed it, "off" while it plays by itself. */
  const [live, setLive] = useState<"polite" | "off">("off");

  const cycles = history.length;
  const round = cycles + 1;

  const show = (i: number) => {
    const prev = stage.current;
    if (prev !== i) {
      setLeaving(prev);
      clearTimeout(leaveTimer.current);
      leaveTimer.current = setTimeout(() => setLeaving(null), 900);
      /* The row moves the short way round. A card whose place jumps by more
         than that went round the back: it comes in from the edge it lands on
         instead of sliding across the whole row. */
      const d = cyc(i - prev);
      const w: Record<number, "l" | "r"> = {};
      for (let k = 0; k < N; k++) {
        const from = cyc(k - prev);
        const to = cyc(k - i);
        if (to !== from - d) w[k] = to > 0 ? "r" : "l";
      }
      setWraps(w);
      clearTimeout(wrapTimer.current);
      wrapTimer.current = setTimeout(() => setWraps({}), 900);
      if (prev === LAST && i === 0) {
        cyclesRef.current += 1;
        setHistory((h) => [...h, ruleRef.current]);
      }
      if (cyc(i - prev) === 1) setFlow({ id: prev, n: ++flowN.current });
    }
    stage.current = i;
    setAt(i);
    setRuns((r) => r.map((n, k) => (k === i ? n + 1 : n)));
    setEnded(false);
    setClosed(false);
    setLooking(false);
  };
  const goTo = (i: number) => {
    const k = Math.max(0, Math.min(LAST, i));
    if (k === stage.current) return;
    setLive("polite");
    show(k);
  };

  /* The clock ran out: open the next stage once nobody is holding it. */
  useEffect(() => {
    if (!ended || looking || touched || paused || approved > 0) return;
    setLive("off");
    show(stage.current < LAST ? stage.current + 1 : 0);
  }, [ended, looking, touched, paused, approved]);

  /* The row is measured, so the open card can take exactly what is left.
     While the width changes, cards follow it directly rather than on the
     spring, so a resize never wobbles. */
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let first = true;
    const measure = () => {
      const w = Math.round(el.clientWidth);
      setGeo((g) => (g && g.w === w ? g : geometry(w)));
      if (first) return void (first = false);
      setResizing(true);
      clearTimeout(timer);
      timer = setTimeout(() => setResizing(false), 160);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), { threshold: 0.2 });
    seen.observe(el);
    const vis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", vis);
    /* A press or a key inside holds the next stage back for IDLE_MS. */
    const touch = () => {
      setTouched(true);
      clearTimeout(touchTimer.current);
      touchTimer.current = setTimeout(() => setTouched(false), IDLE_MS);
    };
    el.addEventListener("pointerdown", touch);
    el.addEventListener("keydown", touch);
    return () => {
      seen.disconnect();
      document.removeEventListener("visibilitychange", vis);
      el.removeEventListener("pointerdown", touch);
      el.removeEventListener("keydown", touch);
      clearTimeout(leaveTimer.current);
      clearTimeout(wrapTimer.current);
      clearTimeout(touchTimer.current);
    };
  }, []);

  const approve = () => {
    const next = Math.min(2, approved + 1) as Approved;
    setApproved(next);
    setLive("polite");
    if (next === 2) {
      ruleRef.current = true;
      setRuleOn(true);
      setClosed(true);
      nextButton.current?.focus({ preventScroll: true });
    }
  };
  /* Accepting the finding replaces the button that was pressed; the keyboard
     follows to the one that takes its place. */
  useEffect(() => {
    if (approved === 1) root.current?.querySelector<HTMLButtonElement>("[data-gate]")?.focus({ preventScroll: true });
  }, [approved]);

  const restart = () => {
    setApproved(0);
    setLive("polite");
    show(0);
  };

  /** Learn may hand over to the next round: a person turned the rule on. */
  const open = approved === 2 || ruleOn;
  const held = paused || !visible || hidden;
  const status = closed
    ? "The loop is closed"
    : at === LAST && !open
      ? "Waiting for you"
      : round > 1 && at === 0
        ? ruleOn
          ? `Round ${round}, with your rule`
          : `Round ${round}, better informed`
        : "Intelligence in motion";

  /** A hand-off is behind the loop this round, at its open card, or ahead. */
  const link = (i: number) => (closed || i < at ? " dn" : i === at ? " nx" : "");

  const card = (i: number) => {
    const s = STAGES[i]!;
    const Icon = s.icon;
    const Scene = SCENES[i]!;
    const on = i === at;
    const done = closed || i < at;
    const p = geo ? place(geo, cyc(i - at)) : null;
    const wrap = wraps[i];
    return (
      <article
        key={s.name}
        className={`bc${on ? " on" : ""}${leaving === i ? " lv" : ""}${done ? " dn" : ""}${p?.off ? " off" : ""}${wrap ? ` wr wr-${wrap}` : ""}`}
        style={p ? ({ "--x": `${p.x}px`, "--w": `${p.w}px` } as CSSProperties) : undefined}
        aria-labelledby={`bx-${i}`}
        aria-current={on ? "step" : undefined}
        aria-hidden={p?.off || undefined}
        onPointerEnter={(e: PointerEvent) => on && e.pointerType === "mouse" && setLooking(true)}
        onPointerLeave={() => on && setLooking(false)}
      >
        <div className="cf">
          {on && (
            <i
              key={runs[i]}
              className="tick"
              style={{ animationDuration: `${s.seconds}s` }}
              onAnimationEnd={(e) => e.target === e.currentTarget && setEnded(true)}
              aria-hidden
            />
          )}
          <div className="face">
            <span className="fi">
              <Icon aria-hidden className="size-[18px]" strokeWidth={1.7} />
              <span className="tn">{pad(i)}</span>
            </span>
            {GLYPHS[i]}
            <h3 id={`bx-${i}`}>{s.name}</h3>
            <p className="fs">{s.summary}</p>
            <span className="fr">{s.result(approved, ruleOn)}</span>
            <i className="fd" aria-hidden />
            <button
              type="button"
              className="fb"
              aria-label={`Show ${s.name}, stage ${i + 1} of ${N}`}
              aria-expanded={on}
              tabIndex={p?.off ? -1 : undefined}
              onClick={() => goTo(i)}
            />
          </div>
          <div className="sw" aria-hidden={on ? undefined : true}>
            {(on || leaving === i) && (
              <div className="scene" key={runs[i]} inert={on ? undefined : true}>
                <div className="sh" aria-hidden>
                  <Icon className="size-[18px]" strokeWidth={1.7} />
                  <b>{s.name}</b>
                  <span className="tn mut">{pad(i)}</span>
                  <span className="mut sn">{s.note}</span>
                </div>
                <div className="sb">
                  <Scene approved={approved} cycles={cycles} ruleOn={ruleOn} onApprove={approve} />
                </div>
              </div>
            )}
          </div>
        </div>
        {/* The hand-off to the next stage, across the gap on the right. */}
        <span className={`lk${link(i)}`} aria-hidden>
          {on && <i className="k" />}
          {flow.id === i && <b key={flow.n} />}
        </span>
      </article>
    );
  };

  return (
    <div className="bx" ref={root} data-hold={held ? "" : undefined}>
      <div className="bxh">
        <div className="hbr">
          <Orbit at={at} history={history} />
          <span>
            <b>Huntloop</b>
            <span className="hst" data-testid="loop-status" aria-live={live}>
              {status}
            </span>
          </span>
        </div>
        <ol className="hls" aria-label={`Round ${round}, seven stages`}>
          {STAGES.map((s, i) => (
            <li key={s.name}>
              <button
                type="button"
                data-step={i}
                aria-label={`${s.name}, stage ${i + 1} of ${N}`}
                aria-current={i === at ? "step" : undefined}
                className={closed || i < at ? "dn" : undefined}
                tabIndex={i === at ? 0 : -1}
                onClick={() => goTo(i)}
                onKeyDown={(e) => {
                  const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
                  if (!d) return;
                  e.preventDefault();
                  const k = Math.max(0, Math.min(LAST, i + d));
                  root.current?.querySelector<HTMLButtonElement>(`[data-step="${k}"]`)?.focus();
                  goTo(k);
                }}
              >
                <span className="tn">{pad(i)}</span>
                <span className="hln">{s.name}</span>
                <i aria-hidden>
                  {i === at && <s key={runs[i]} style={{ animationDuration: `${s.seconds}s` }} />}
                </i>
              </button>
            </li>
          ))}
        </ol>
        <p className="hnow sm">
          <span className="mut">
            Round {round} · Stage {at + 1} of {N}
          </span>{" "}
          <b data-testid="loop-stage">{STAGES[at]!.name}</b>
        </p>
        <div className="hct">
          <button
            type="button"
            className="ib"
            aria-label={paused ? "Play the loop" : "Pause the loop"}
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? (
              <Play aria-hidden className="size-[16px]" strokeWidth={1.8} />
            ) : (
              <Pause aria-hidden className="size-[16px]" strokeWidth={1.8} />
            )}
          </button>
          <button
            type="button"
            className="ib"
            aria-label="Back"
            disabled={at === 0 || approved === 2}
            onClick={() => goTo(at - 1)}
          >
            <ChevronLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            className="btn c"
            ref={nextButton}
            disabled={at === LAST && !open}
            onClick={() => (at < LAST ? goTo(at + 1) : restart())}
          >
            {at < LAST ? "Next stage" : open ? "Start the next round" : "Approve to continue"}
          </button>
        </div>
      </div>

      <div
        className="bxt"
        ref={track}
        data-ready={geo ? "" : undefined}
        data-rs={resizing ? "" : undefined}
        style={geo ? ({ "--aw": `${geo.open}px`, "--gap": `${geo.gap}px` } as CSSProperties) : undefined}
      >
        {STAGES.map((_, i) => card(i))}
      </div>
      <p className="hnt">Invented example. Northwind and Ledgerline are not real companies.</p>
    </div>
  );
}

/**
 * The hub's memory: one ring per completed round around the mark, brighter
 * where a person's rule was on, and the current round's ring with the seven
 * stages on it. A loop that only repeated would draw one circle; this one
 * widens every time it comes round.
 */
const SHOWN = 4;
const RING0 = 56;
const STEP = 10;
function Orbit({ at, history }: { at: number; history: boolean[] }) {
  const past = history.slice(-SHOWN);
  const r = RING0 + past.length * STEP;
  const turn = history.length * N + at;
  return (
    <svg className="orb" viewBox="-100 -100 200 200" aria-hidden>
      {past.map((rule, k) => (
        <circle
          key={history.length - past.length + k}
          r={RING0 + k * STEP}
          className={rule ? "mem rule" : "mem"}
          pathLength={1}
        />
      ))}
      <circle key={`t${history.length}`} r={r} className="trk" pathLength={1} />
      <circle
        r={r}
        className="prg"
        pathLength={1}
        style={{ strokeDashoffset: 1 - at / N } as CSSProperties}
        transform="rotate(-90)"
      />
      <g className="trv" style={{ transform: `rotate(${(turn * 360) / N}deg)` }}>
        <circle cy={-r} r={9} />
      </g>
      <g transform="translate(-30.4 -30.4) scale(1.9)">
        <path
          d={BRAND_MARK_PATH}
          fill="none"
          stroke="var(--hl-text)"
          strokeWidth={BRAND_MARK_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r={BRAND_MARK_DOT_R} fill="var(--hl-mark-dot)" />
      </g>
    </svg>
  );
}
