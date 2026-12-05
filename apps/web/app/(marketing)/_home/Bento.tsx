"use client";

import {
  Activity,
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
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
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
  /** How long the stage runs before the next one opens: the same for all (STAGE_SECONDS). */
  seconds: number;
};

/** Every stage runs this long (owner, 5 Dec 2026: one pace, a change exactly when the line ends;
    6 Dec 2026: faster). The longest scene finishes its own animation by about 3.4s at
    BentoScenes PACE, which leaves a beat to read the result. */
const STAGE_SECONDS = 4.8;

/** One invented prospect, Northwind, followed through all seven stages. */
const STAGES: Stage[] = [
  { name: "Discover", icon: Radar, note: "From your profile", summary: "Search every source for a reason to talk now.", result: (_, r) => (r ? "5 with a reason" : "3 with a reason"), seconds: STAGE_SECONDS },
  { name: "Research", icon: FileSearch, note: "From the source page", summary: "Read the page and keep only what it says.", result: () => "2 facts, 1 unknown", seconds: STAGE_SECONDS },
  { name: "Qualify", icon: Scale, note: "Eight dimensions", summary: "Score eight ways and show the working.", result: () => "92, Hot", seconds: STAGE_SECONDS },
  { name: "Find contacts", icon: UserSearch, note: "Ranked by persona", summary: "Rank the people and confirm the address.", result: () => "Dana, confirmed", seconds: STAGE_SECONDS },
  { name: "Reach out", icon: Send, note: "Waiting for a person", summary: "Draft from the facts, then wait for you.", result: () => "Awaiting approval", seconds: STAGE_SECONDS },
  { name: "Track", icon: Activity, note: "A reply arrives", summary: "Stop on reply and move the deal.", result: () => "Replied", seconds: STAGE_SECONDS },
  {
    name: "Learn",
    icon: GraduationCap,
    note: "Feeds the next round",
    summary: "Turn outcomes into the next round's edge.",
    result: (a, r) => (r ? "Rule kept, under test" : a ? "Finding accepted" : "1 rule proposed"),
    seconds: STAGE_SECONDS,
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
 * There is no bar above the row (owner, 5 Dec 2026): a card is pressed to
 * open it, pause sits on the note line under the row, and the status is read
 * out to screen readers. The next Discover shows what the last rounds taught it.
 *
 * Timing lives in CSS: each scene is a set of delayed animations, and the
 * hairline along the open card's top edge is the stage's clock. Pausing, or
 * the section leaving the screen, pauses every animation at once.
 *
 * Rules it keeps:
 *  · It never accepts the finding or activates the rule. Once a person has
 *    accepted, autoplay waits; once they have turned the rule on, the next
 *    round starts by itself a moment later, as soon as nobody is holding it.
 *    A rule a person turned on stays on in later rounds.
 *  · One pace: every stage runs STAGE_SECONDS and the next opens the moment
 *    its line ends. Pause (under the row) stops it; hovering does not.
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
      leaveTimer.current = setTimeout(() => setLeaving(null), 750);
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
      wrapTimer.current = setTimeout(() => setWraps({}), 750);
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
  };
  const goTo = (i: number) => {
    const k = Math.max(0, Math.min(LAST, i));
    if (k === stage.current) return;
    setLive("polite");
    show(k);
  };

  /* The line ran out: the next stage opens at once, at the same pace for
     every stage (owner, 5 Dec 2026). Only pause, or a person part-way
     through approving on Learn, stops it. */
  useEffect(() => {
    if (!ended || paused || approved > 0) return;
    setLive("off");
    show(stage.current < LAST ? stage.current + 1 : 0);
  }, [ended, paused, approved]);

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
    return () => {
      seen.disconnect();
      document.removeEventListener("visibilitychange", vis);
      clearTimeout(leaveTimer.current);
      clearTimeout(wrapTimer.current);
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

  /* The rule is on: the loop is closed, and the next round begins by itself
     a moment later. */
  useEffect(() => {
    if (approved !== 2 || paused) return;
    const t = setTimeout(restart, 1800);
    return () => clearTimeout(t);
  }, [approved, paused]);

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
      {/* The cards carry the loop (owner, 5 Dec 2026): no bar above them.
          The status is still read out, only no longer shown. */}
      <p className="sr-only" aria-live={live}>
        <span data-testid="loop-status">{status}</span>.{" "}
        Round {round}, stage {at + 1} of {N}: <span data-testid="loop-stage">{STAGES[at]!.name}</span>
      </p>

      <div
        className="bxt"
        ref={track}
        data-ready={geo ? "" : undefined}
        data-rs={resizing ? "" : undefined}
        style={geo ? ({ "--aw": `${geo.open}px`, "--gap": `${geo.gap}px` } as CSSProperties) : undefined}
      >
        {STAGES.map((_, i) => card(i))}
      </div>
      {/* Anything that moves by itself for more than five seconds needs a
          way to stop it (WCAG 2.2.2), so pause stays, as one quiet icon. */}
      <div className="bxf">
        <p className="hnt">Invented example. Northwind and Ledgerline are not real companies.</p>
        <button
          type="button"
          className="ib"
          ref={nextButton}
          aria-label={paused ? "Play the loop" : "Pause the loop"}
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? (
            <Play aria-hidden className="size-[15px]" strokeWidth={1.8} />
          ) : (
            <Pause aria-hidden className="size-[15px]" strokeWidth={1.8} />
          )}
        </button>
      </div>
    </div>
  );
}

