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
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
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
/** The two rows. The second is laid out right to left, so the cards run
    clockwise: Learn ends beside the hub, and the loop closes through it. */
const ROWS = [
  [0, 1, 2],
  [3, 4, 5, 6],
];
const pad = (i: number) => String(i + 1).padStart(2, "0");

/** A wire between two cards. `h` is hub → Discover; `ret` the phone's return rail. */
type Wire = number | "h" | "ret";
type Flow = { ids: Wire[]; n: number };

/**
 * A hand-off between two cards: a port on each facing edge, drawn on the
 * border itself. Ports the loop has passed through this round are amber, so
 * the route lights up like a circuit; from the open card a packet keeps
 * crossing to the next one, and at each hand-off a brighter one makes the trip.
 */
function Joint({ id, flow, state, className = "" }: { id: Wire; flow: Flow; state: "" | "dn" | "nx"; className?: string }) {
  const lit = flow.ids.indexOf(id);
  return (
    <span className={`jn ${state} ${className}`} aria-hidden>
      <i className="p a" />
      <i className="p b" />
      {state === "nx" && <i className="k" />}
      {lit >= 0 && <b key={flow.n} style={{ animationDelay: `${lit * 0.45}s` }} />}
    </span>
  );
}

/**
 * How it works, as a loop of seven cards (owner, 3 Dec 2026). The open card
 * grows and plays its stage; when that finishes it closes as the next one
 * opens. The cards run clockwise, joined by hairline wires that carry a
 * particle at every hand-off, and Learn's wire runs back up into the hub.
 *
 * The hub is the loop's memory: every completed round adds a ring around the
 * mark, so the loop reads as a widening spiral, not a repeat. The next
 * Discover shows what the last rounds taught it (remembered targets before
 * the sweep; more reasons once a person turns a rule on).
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
  const nextButton = useRef<HTMLButtonElement>(null);
  const stage = useRef(0);
  const cyclesRef = useRef(0);
  const ruleRef = useRef(false);
  const flowN = useRef(0);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [at, setAt] = useState(0);
  /** The card that is closing, kept a moment so it can shrink with its scene. */
  const [leaving, setLeaving] = useState<number | null>(null);
  /** Times each stage has opened: the key that restarts its scene. */
  const [runs, setRuns] = useState<number[]>(() => STAGES.map(() => 0));
  const [approved, setApproved] = useState<Approved>(0);
  /** Completed rounds, and whether a person's rule was on in each. */
  const [history, setHistory] = useState<boolean[]>([]);
  const [ruleOn, setRuleOn] = useState(false);
  const [closed, setClosed] = useState(false);
  const [flow, setFlow] = useState<Flow>({ ids: [], n: 0 });
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [looking, setLooking] = useState(false);
  const [touched, setTouched] = useState(false);
  const [ended, setEnded] = useState(false);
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
      /* A hand-off along the loop lights the wire it crosses. The way back
         from Learn crosses two: up into the hub, then out to Discover. */
      if (prev === LAST && i === 0) {
        setFlow({ ids: [LAST, "h", "ret"], n: ++flowN.current });
        cyclesRef.current += 1;
        setHistory((h) => [...h, ruleRef.current]);
      } else if (i === prev + 1) setFlow({ ids: [prev], n: ++flowN.current });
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

  /** A wire is behind the loop, at its open card, or ahead of it. */
  const wire = (id: Wire): "" | "dn" | "nx" => {
    if (id === "h" || id === "ret") return cycles > 0 ? "dn" : at === LAST ? "nx" : "";
    if (id === LAST) return at === LAST ? "nx" : cycles > 0 ? "dn" : "";
    return closed || id < at ? "dn" : id === at ? "nx" : "";
  };

  const card = (i: number) => {
    const s = STAGES[i]!;
    const Icon = s.icon;
    const Scene = SCENES[i]!;
    const on = i === at;
    const done = closed || i < at;
    return (
      <article
        key={s.name}
        className={`bc${on ? " on" : ""}${leaving === i ? " lv" : ""}${done ? " dn" : ""}`}
        aria-labelledby={`bx-${i}`}
        aria-current={on ? "step" : undefined}
        onPointerEnter={(e: PointerEvent) => on && e.pointerType === "mouse" && setLooking(true)}
        onPointerLeave={() => on && setLooking(false)}
      >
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
          <button
            type="button"
            className="fb"
            aria-label={`Show ${s.name}, stage ${i + 1} of ${N}`}
            aria-expanded={on}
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
                {s.name}
                <i aria-hidden />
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
        <p className="hnt">Invented example. Northwind and Ledgerline are not real companies.</p>
      </div>
      <Joint id="h" flow={flow} state={wire("h")} className="ch" />

      <div className="bxs">
        {ROWS.map((row, r) => (
          <div
            key={r}
            className={`bxr r${r + 1}${row.includes(at) ? " open" : ""}`}
            style={{ "--k": row.length } as CSSProperties}
          >
            {row.flatMap((i, k) => (k === 0 ? [card(i)] : [<Joint key={`j${i}`} id={row[k - 1]!} flow={flow} state={wire(row[k - 1]!)} />, card(i)]))}
            {r === 0 ? (
              <Joint id={2} flow={flow} state={wire(2)} className="v cr" />
            ) : (
              <Joint id={LAST} flow={flow} state={wire(LAST)} className="v cl" />
            )}
          </div>
        ))}
        <Joint id="ret" flow={flow} state={wire("ret")} className="ret" />
      </div>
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
      {STAGES.map((s, i) => {
        const a = ((-90 + (i * 360) / N) * Math.PI) / 180;
        return (
          <circle
            key={s.name}
            className={i < at ? "sd dn" : i === at ? "sd on" : "sd"}
            cx={Math.round(r * Math.cos(a) * 100) / 100}
            cy={Math.round(r * Math.sin(a) * 100) / 100}
            r={i === at ? 4.6 : 3.2}
          />
        );
      })}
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
