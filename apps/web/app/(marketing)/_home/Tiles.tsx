"use client";

import { Check, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type FC, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { ScoreRing } from "@huntloop/ui";
import { IDLE_MS, reducedMotion, useAutoplay } from "./motion";

/** A demo under the mouse plays its own example every EVERY ms. */
const EVERY = 2000;
const play = { every: EVERY, onHover: true };

/** What a benefit's demo is given: whether it is on stage, its place, its name. */
export type DemoProps = { on: boolean; index: number; label: string };

/** One benefit: its name, its line, and the live example that plays it. */
export type TileItem = { title: string; line: string; Demo: FC<DemoProps> };

/** Wide and tall enough to pin the panel; features.css uses the same query. */
const PIN = "(min-width: 900px) and (min-height: 600px)";
/** One column: the benefits take turns by themselves (features.css, same width). */
const SMALL = "(max-width: 899px)";
/** How long each benefit holds the stage on a small screen. */
const TURN_MS = 6000;

/**
 * Five benefits as a showcase (owner, 3 Dec 2026): the loop below is the
 * page's grid, so this section is one stage on the left and the five names on
 * the right. On a wide screen the stage pins while the page scrolls, and the
 * scroll picks the benefit: each takes an equal stretch, and the bar beside
 * its name fills as you pass through it. Pressing a name goes to it. On a
 * short screen nothing pins; a press picks.
 *
 * A phone (owner, 3 Dec 2026): no frames, and the benefits take turns by
 * themselves, a segment per benefit filling as its turn runs, like the scroll
 * does on a wide screen. A turn holds while it is off screen, while a hand
 * was on it in the last IDLE_MS, or while paused (WCAG 2.2.2: the button
 * beside the name); reduced motion, never.
 *
 * Each demo itself still plays only while a mouse rests on it.
 */
export function Tiles({ note, items: ITEMS }: { note: string; items: readonly TileItem[] }) {
  const [on, setOn] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const onRef = useRef(0);
  /** While a press scrolls the page to its benefit, the scroll does not pick. */
  const lock = useRef<number | null>(null);
  /** How far the current turn has run, on a small screen. */
  const turn = useRef(0);
  const [paused, setPaused] = useState(false);

  const geometry = () => {
    const w = wrap.current!;
    const k = stage.current!;
    const top = parseFloat(getComputedStyle(k).top) || 0;
    const start = w.getBoundingClientRect().top + window.scrollY - top;
    const range = Math.max(1, w.offsetHeight - k.offsetHeight);
    return { start, range };
  };

  useEffect(() => {
    const mq = window.matchMedia(PIN);
    let frame = 0;
    const pick = (i: number) => {
      if (i === onRef.current) return;
      onRef.current = i;
      setOn(i);
    };
    const measure = () => {
      frame = 0;
      const el = list.current;
      if (!el) return;
      if (!mq.matches) return;
      const { start, range } = geometry();
      const p = Math.min(1, Math.max(0, (window.scrollY - start) / range)) * ITEMS.length;
      const i = Math.min(ITEMS.length - 1, Math.floor(p));
      if (lock.current === null) pick(i);
      el.style.setProperty("--f", lock.current === null ? String(Math.min(1, p - i)) : "0");
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const settle = () => {
      lock.current = null;
      queue();
    };
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("scrollend", settle);
    mq.addEventListener("change", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      window.removeEventListener("scrollend", settle);
      mq.removeEventListener("change", queue);
    };
  }, []);

  /* Small screens: the turns. */
  useEffect(() => {
    const small = window.matchMedia(SMALL);
    const w = wrap.current;
    const el = list.current;
    if (!w || !el || paused || reducedMotion()) return;
    let visible = false;
    let hover = false;
    let touched = -Infinity;
    let last = 0;
    let frame = 0;
    const io = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting), { threshold: 0.3 });
    io.observe(w);
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min(100, now - last) : 0;
      last = now;
      if (!small.matches || !visible || hover || document.hidden || now - touched < IDLE_MS) return;
      turn.current += dt;
      if (turn.current >= TURN_MS) {
        turn.current = 0;
        const next = (onRef.current + 1) % ITEMS.length;
        onRef.current = next;
        setOn(next);
      }
      el.style.setProperty("--f", String(turn.current / TURN_MS));
    };
    const touch = () => (touched = performance.now());
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hover = true;
    };
    const leave = () => (hover = false);
    frame = requestAnimationFrame(tick);
    w.addEventListener("pointerdown", touch);
    w.addEventListener("keydown", touch);
    w.addEventListener("pointerenter", enter);
    w.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      w.removeEventListener("pointerdown", touch);
      w.removeEventListener("keydown", touch);
      w.removeEventListener("pointerenter", enter);
      w.removeEventListener("pointerleave", leave);
    };
  }, [paused]);

  const go = (i: number) => {
    onRef.current = i;
    setOn(i);
    turn.current = 0;
    if (window.matchMedia(SMALL).matches) list.current?.style.setProperty("--f", "0");
    if (!window.matchMedia(PIN).matches) return;
    const { start, range } = geometry();
    const instant = reducedMotion();
    lock.current = i;
    window.scrollTo({ top: start + ((i + 0.04) / ITEMS.length) * range, behavior: instant ? "instant" : "smooth" });
    /* Browsers without `scrollend`, or a scroll that had nowhere to go. */
    setTimeout(() => {
      if (lock.current === i) {
        lock.current = null;
        window.dispatchEvent(new Event("scroll"));
      }
    }, instant ? 50 : 1200);
  };

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(ITEMS.length - 1, i + d));
    go(next);
    (list.current!.children[next]!.firstElementChild as HTMLElement).focus();
  };

  return (
    <>
      <div className="fxw" ref={wrap} style={{ "--n": ITEMS.length } as CSSProperties}>
        <div className="fxk" ref={stage}>
          {/* A phone's header: the name and line of the benefit on stage (the
              list below holds them for a screen reader), and the pause. */}
          <div className="fxm">
            <p aria-hidden>
              <b>{ITEMS[on]!.title}</b>
              <span>{ITEMS[on]!.line}</span>
            </p>
            <button
              type="button"
              className="fxz"
              aria-pressed={paused}
              aria-label={paused ? "Play the benefits" : "Pause the benefits"}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
            </button>
          </div>
          <div className="fxs">
            {ITEMS.map(({ title, Demo }, i) => (
              <Demo key={title} on={on === i} index={i} label={title} />
            ))}
          </div>
          <ol className="fxl" ref={list} aria-label="What you get">
            {ITEMS.map((it, i) => (
              <li key={it.title} className={i === on ? "on" : i < on ? "dn" : undefined}>
                <button
                  type="button"
                  aria-current={i === on ? "true" : undefined}
                  aria-controls={`fx-${i}`}
                  onClick={() => go(i)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                >
                  <b>{it.title}</b>
                  <span className="fxd">
                    <span>{it.line}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="tf">
        <p className="sm mut">{note}</p>
      </div>
    </>
  );
}

/** One benefit's stage: its live example, and under it what just happened. */
export function Panel({
  index,
  on,
  label,
  root,
  caption,
  live = "off",
  children,
}: {
  index: number;
  on: boolean;
  label: string;
  root: RefObject<HTMLElement | null>;
  caption: string;
  live?: "polite" | "off";
  children: ReactNode;
}) {
  return (
    <article
      id={`fx-${index}`}
      className={`fxp ${on ? "on" : ""}`}
      ref={root}
      inert={!on}
      aria-label={label}
    >
      <div className="fxv">{children}</div>
      <p className="cap" aria-live={live}>
        {caption}
      </p>
    </article>
  );
}

const DIMENSIONS = ["Profile fit", "Problem", "Freshness", "Right person"];
const FACTS = ["Senior Accountant role", "Series B in October"];
/** Keyed by which facts are kept. `null` is Unknown, never zero. */
const READINGS: Record<string, { score: number; values: (number | null)[] }> = {
  "true,true": { score: 92, values: [90, 72, 95, null] },
  "true,false": { score: 71, values: [86, 70, 95, null] },
  "false,true": { score: 76, values: [90, null, 74, null] },
  "false,false": { score: 41, values: [78, null, null, null] },
};

/** Autoplay order: drop one fact, then the other, then bring them back. */
const SCORE_STEPS = [
  [true, true],
  [true, false],
  [false, false],
  [false, true],
];

export function Scores({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const [kept, setKept] = useState([true, true]);
  useAutoplay(
    root,
    () => {
      const i = SCORE_STEPS.findIndex((k) => k.join() === kept.join());
      setKept(SCORE_STEPS[(i + 1) % SCORE_STEPS.length]!);
    },
    play,
  );
  const { score, values } = READINGS[kept.join()]!;
  return (
    <Panel index={index} on={on} label={label} root={root} caption="Remove a fact. See what still stands.">
      <div className="ew">
        <ScoreRing score={score} size="lg" className="size-[112px]" />
        <div>
          {DIMENSIONS.map((d, i) => {
            const v = values[i] ?? null;
            return (
              <div key={d} className={`eb ${v === null ? "u" : ""}`}>
                <span>{d}</span>
                <i>
                  <b style={{ width: `${v ?? 0}%` }} />
                </i>
                <span className="tn">{v ?? "Unknown"}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="row wrap facts">
        {FACTS.map((f, i) => (
          <button
            key={f}
            type="button"
            aria-pressed={kept[i]}
            onClick={() => setKept(kept.map((k, j) => (j === i ? !k : k)))}
          >
            <Check aria-hidden className="size-[15px]" strokeWidth={1.8} />
            {f}
          </button>
        ))}
      </div>
    </Panel>
  );
}

const UNATTENDED = "Sends without approval. Set by an owner or admin.";
const LEVELS = [
  "Draft only. Every message waits for a person.",
  "Approve each. A person approves every message.",
  "Approve the first. Follow-ups then send.",
  `Exceptions. ${UNATTENDED}`,
  `Notify only. ${UNATTENDED}`,
  `Autonomous. ${UNATTENDED}`,
];

export function Limit({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const [level, setLevel] = useState(0);
  const live = useAutoplay(root, () => setLevel((l) => (l + 1) % LEVELS.length), play);
  const group = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(LEVELS.length - 1, level + d));
    setLevel(next);
    (group.current!.children[next] as HTMLElement).focus();
  };
  return (
    <Panel index={index} on={on} label={label} root={root} caption={LEVELS[level]!} live={live}>
      <div className="lvl" role="radiogroup" aria-label="Autonomy level" ref={group}>
        {LEVELS.map((l, i) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={i === level}
            aria-label={`Level ${i}. ${l}`}
            tabIndex={i === level ? 0 : -1}
            className={i < level ? "fill" : undefined}
            style={{ height: `${30 + i * 14}%` }}
            onClick={() => setLevel(i)}
            onKeyDown={onKeyDown}
          >
            {i}
          </button>
        ))}
      </div>
    </Panel>
  );
}

export function Edits({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const [cut, setCut] = useState(false);
  const live = useAutoplay(root, () => setCut((c) => !c), play);
  return (
    <Panel
      index={index}
      on={on}
      label={label}
      root={root}
      live={live}
      caption={cut ? "Cut it a few times and drafts drop it. Press to undo." : "Press the highlighted line to cut it."}
    >
      <p className="dr">
        Hi Dana,
        <br />
        <button type="button" className="cut" aria-pressed={cut} onClick={() => setCut(!cut)}>
          Hope you are well.
        </button>{" "}
        Northwind is hiring a Senior Accountant after its Series B.
      </p>
    </Panel>
  );
}

export function Replies({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const [gathered, setGathered] = useState(false);
  const live = useAutoplay(root, () => setGathered((g) => !g), play);
  return (
    <Panel
      index={index}
      on={on}
      label={label}
      root={root}
      live={live}
      caption={gathered ? "Three replies, one theme." : "Press to see what they share."}
    >
      <button
        type="button"
        className="pile"
        aria-pressed={gathered}
        aria-label="Gather three replies into one theme: multi-entity consolidation"
        onClick={() => setGathered(!gathered)}
      >
        <span>Multi-entity, please</span>
        <span>Need UK consolidation</span>
        <span>Lost: single entity</span>
        <b>Multi-entity consolidation</b>
      </button>
    </Panel>
  );
}

const CONSENT = [
  "Private. Suppliers see nothing.",
  "Counted. Only in groups of ten or more.",
  "Anonymous. Approximate details.",
  "Open. Your words, still no name.",
  "Accepted. You shared your name.",
];

/* A hidden value is not in the document, so nothing can read it early. */
function Covered({ children, shown }: { children: string; shown: boolean }) {
  return <span className={`cv ${shown ? "o" : ""}`}>{shown ? children : <span className="sr-only">Hidden</span>}</span>;
}

export function Consent({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(2);
  const live = useAutoplay(root, () => setStep((k) => (k + 1) % CONSENT.length), play);
  return (
    <Panel index={index} on={on} label={label} root={root} caption={CONSENT[step]!} live={live}>
      <div className="idc">
        <p>
          <span className="mut">Need</span>
          <Covered shown={step > 0}>{step > 2 ? "Monthly bookkeeping" : "Accounting"}</Covered>
        </p>
        <p>
          <span className="mut">Size</span>
          <Covered shown={step > 1}>{step > 2 ? "12 people" : "10 to 20 people"}</Covered>
        </p>
        <p>
          <span className="mut">Name</span>
          <Covered shown={step > 3}>Fieldnote</Covered>
        </p>
      </div>
      <input
        type="range"
        min={0}
        max={4}
        value={step}
        aria-label="How much a supplier may see"
        aria-valuetext={CONSENT[step]}
        style={{ "--v": `${step * 25}%` } as CSSProperties}
        onChange={(e) => setStep(Number(e.target.value))}
      />
    </Panel>
  );
}

/** The first home page's five benefits, in the order the list and the scroll take them. */
export const V1_ITEMS: readonly TileItem[] = [
  {
    title: "Scores you can question",
    line: "Every score shows the facts it stands on. Take one away and see what the score still claims.",
    Demo: Scores,
  },
  {
    title: "You set the limit",
    line: "Six levels, from draft only to autonomous. A person approves every message until an owner or admin says otherwise.",
    Demo: Limit,
  },
  {
    title: "It learns your edits",
    line: "Cut the same line a few times and new drafts stop writing it.",
    Demo: Edits,
  },
  {
    title: "Replies become direction",
    line: "Replies are grouped by what they ask for, so a pattern shows before you go looking for it.",
    Demo: Replies,
  },
  {
    title: "Buyers, by consent",
    line: "A buyer decides how much a supplier sees, from nothing at all to their name.",
    Demo: Consent,
  },
];
