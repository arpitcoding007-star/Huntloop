"use client";

import { Check, Pause, Play } from "lucide-react";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ScoreRing } from "@huntloop/ui";
import { useAutoplay } from "./motion";

/** Each tile plays its own example every EVERY ms, the five a beat apart. */
const EVERY = 3000;
type Auto = { paused: boolean; delay: number };

/**
 * Five benefits, each a small thing to try. Each tile also shows itself
 * (owner, 1 Dec 2026): while the grid is on screen it presses its own button
 * every few seconds, and a hand on a tile takes over that tile at once. One
 * button pauses all five (WCAG 2.2.2).
 */
export function Tiles({ note }: { note: string }) {
  const [paused, setPaused] = useState(false);
  const play = (i: number): Auto => ({ paused, delay: i * 600 });
  return (
    <>
      <div className="tiles">
        <Scores {...play(0)} />
        <Limit {...play(1)} />
        <Edits {...play(2)} />
        <Replies {...play(3)} />
        <Consent {...play(4)} />
      </div>
      <div className="tf">
        <p className="sm mut">{note}</p>
        <button
          type="button"
          className="ib"
          aria-label={paused ? "Play the benefits" : "Pause the benefits"}
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? (
            <Play aria-hidden className="size-[16px]" strokeWidth={1.8} />
          ) : (
            <Pause aria-hidden className="size-[16px]" strokeWidth={1.8} />
          )}
        </button>
      </div>
    </>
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

function Scores(play: Auto) {
  const root = useRef<HTMLElement>(null);
  const [kept, setKept] = useState([true, true]);
  useAutoplay(
    root,
    () => {
      const i = SCORE_STEPS.findIndex((k) => k.join() === kept.join());
      setKept(SCORE_STEPS[(i + 1) % SCORE_STEPS.length]!);
    },
    { every: EVERY, ...play },
  );
  const { score, values } = READINGS[kept.join()]!;
  return (
    <article className="win tl lead2" ref={root}>
      <div className="tx">
        <h3>Scores you can question</h3>
        <p className="sec">Remove a fact. See what still stands.</p>
      </div>
      <div className="tv">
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
      </div>
    </article>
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

function Limit(play: Auto) {
  const root = useRef<HTMLElement>(null);
  const [level, setLevel] = useState(0);
  const live = useAutoplay(root, () => setLevel((l) => (l + 1) % LEVELS.length), { every: EVERY, ...play });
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
    <article className="win tl" ref={root}>
      <div className="tx">
        <h3>You set the limit</h3>
        <p className="sec" aria-live={live}>
          {LEVELS[level]}
        </p>
      </div>
      <div className="tv">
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
      </div>
    </article>
  );
}

function Edits(play: Auto) {
  const root = useRef<HTMLElement>(null);
  const [cut, setCut] = useState(false);
  const live = useAutoplay(root, () => setCut((c) => !c), { every: EVERY, ...play });
  return (
    <article className="win tl" ref={root}>
      <div className="tx">
        <h3>It learns your edits</h3>
        <p className="sec" aria-live={live}>
          {cut ? "Cut it a few times and drafts drop it. Press to undo." : "Press the highlighted line to cut it."}
        </p>
      </div>
      <div className="tv">
        <p className="dr">
          Hi Dana,
          <br />
          <button type="button" className="cut" aria-pressed={cut} onClick={() => setCut(!cut)}>
            Hope you are well.
          </button>{" "}
          Northwind is hiring a Senior Accountant after its Series B.
        </p>
      </div>
    </article>
  );
}

function Replies(play: Auto) {
  const root = useRef<HTMLElement>(null);
  const [gathered, setGathered] = useState(false);
  const live = useAutoplay(root, () => setGathered((g) => !g), { every: EVERY, ...play });
  return (
    <article className="win tl" ref={root}>
      <div className="tx">
        <h3>Replies become direction</h3>
        <p className="sec" aria-live={live}>
          {gathered ? "Three replies, one theme." : "Press to see what they share."}
        </p>
      </div>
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
    </article>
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

function Consent(play: Auto) {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(2);
  const live = useAutoplay(root, () => setStep((k) => (k + 1) % CONSENT.length), { every: EVERY, ...play });
  return (
    <article className="win tl" ref={root}>
      <div className="tx">
        <h3>Buyers, by consent</h3>
        <p className="sec" aria-live={live}>
          {CONSENT[step]}
        </p>
      </div>
      <div className="tv">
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
      </div>
    </article>
  );
}
