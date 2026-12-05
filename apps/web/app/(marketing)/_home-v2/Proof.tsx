"use client";

import { Check, Undo2 } from "lucide-react";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Panel, type DemoProps } from "../_home/Tiles";
import { useAutoplay } from "../_home/motion";

const play = { every: 3600, onHover: true };

/**
 * Two invented experiments, the two ways a test can end (Learn → Experiments):
 * a change that beats the held-back group and is kept, and one that trips a
 * guardrail and is switched off by itself.
 */
const TESTS = [
  {
    tab: "A scoring rule",
    change: "Raise finance roles soon after funding by 6",
    metric: "Reply rate",
    groups: [
      { label: "With the change", n: 412, rate: 18 },
      { label: "Held back (20%)", n: 103, rate: 9 },
    ],
    max: 20,
    stat: "p = 0.02 · +9 points (2 to 16)",
    verdict: "Kept for everyone",
    good: true,
  },
  {
    tab: "A writing habit",
    change: "Shorter subject lines, learned from edits",
    metric: "Bounce rate",
    groups: [
      { label: "With the change", n: 388, rate: 3.1 },
      { label: "Held back (20%)", n: 97, rate: 1.2 },
    ],
    max: 4,
    stat: "Guardrail: bounces rose",
    verdict: "Switched off by itself",
    good: false,
  },
] as const;

/**
 * Learning it can prove (v2 home page): a learned change against the group it
 * was held back from. The bars grow, the verdict follows. Invented figures.
 */
export function Proof({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  const live = useAutoplay(root, () => setK((x) => (x + 1) % TESTS.length), play);
  const t = TESTS[k]!;

  const onKeyDown = (e: KeyboardEvent) => {
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const next = (k + d + TESTS.length) % TESTS.length;
    setK(next);
    (tabs.current!.children[next] as HTMLElement).focus();
  };

  return (
    <Panel
      index={index}
      on={on}
      label={label}
      root={root}
      live={live}
      caption={t.good ? "Kept only because the data agreed." : "A change that hurts is reverted, and you are told."}
    >
      <div className="prf">
        <div className="seg" role="radiogroup" aria-label="Experiment" ref={tabs}>
          {TESTS.map((x, i) => (
            <button
              key={x.tab}
              type="button"
              role="radio"
              aria-checked={i === k}
              tabIndex={i === k ? 0 : -1}
              onClick={() => setK(i)}
              onKeyDown={onKeyDown}
            >
              {x.tab}
            </button>
          ))}
        </div>
        {/* Keyed, so switching replays the bars and the verdict. */}
        <div className={`prb${t.good ? "" : " bad"}`} key={k}>
          <p className="prc">
            <span className="mut">Change</span> {t.change}
          </p>
          <div className="prg" aria-label={`${t.metric}: ${t.groups.map((g) => `${g.label} ${g.rate}%`).join(", ")}`}>
            {t.groups.map((g, i) => (
              <p key={g.label} className={i === 0 ? "a" : undefined}>
                <span>
                  {g.label} <small className="mut tn">n = {g.n}</small>
                </span>
                <i aria-hidden>
                  <b style={{ "--w": `${(g.rate / t.max) * 100}%`, "--d": `${0.15 + i * 0.2}s` } as CSSProperties} />
                </i>
                <span className="tn" aria-hidden>
                  {g.rate}%
                </span>
              </p>
            ))}
            <small className="mut">{t.metric}</small>
          </div>
          <p className={`prv ${t.good ? "ok" : "no"}`}>
            {t.good ? <Check aria-hidden className="size-4" strokeWidth={2} /> : <Undo2 aria-hidden className="size-4" strokeWidth={2} />}
            <b>{t.verdict}</b>
            <span className="mut tn">{t.stat}</span>
          </p>
        </div>
      </div>
    </Panel>
  );
}
