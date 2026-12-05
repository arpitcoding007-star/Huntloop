"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Panel, type DemoProps } from "../_home/Tiles";
import { useAutoplay } from "../_home/motion";

/** A demo under the mouse plays its own example every EVERY ms (as every tile does). */
const play = { every: 2200, onHover: true };

/**
 * The four memory limits, widest first (Learn → Memory → Memory settings).
 * `uses` is the widest note a limit lets through: 0 everything, 3 nothing.
 */
const LIMITS = [
  { name: "Everything", caption: "Everything it knows: your notes, its own conclusions and this thread." },
  { name: "This product", caption: "Only the notes on the product you chose. Its own conclusions stay out." },
  { name: "This thread", caption: "Only the conversation in front of it. No stored notes at all." },
  { name: "Nothing", caption: "No memory. A plain draft from the evidence alone." },
] as const;

/** What it remembers, and the widest limit each note is still used under. */
const NOTES = [
  { text: "Ledgerline closes the month across entities", who: "You wrote", kind: "you", upTo: 1 },
  { text: "CFOs reply more to a two-line opener", who: "Huntloop concluded", kind: "ai", upTo: 0 },
  { text: "Dana asked about the UK entity", who: "In this thread", kind: "thread", upTo: 2 },
] as const;

/** The draft's opening line under each limit: plainer as notes drop away. */
const OPENERS = [
  "Hi Dana, congratulations on the Series B. Closing the books for the new UK entity is where Ledgerline helps first.",
  "Hi Dana, congratulations on the Series B. Ledgerline helps finance teams close the month across entities, the new UK one included, and a new hire is a good moment to set that up.",
  "Hi Dana, you asked about the UK entity. Here is how teams like yours close it each month.",
  "Hi Dana, I saw Northwind is hiring a Senior Accountant after its Series B.",
] as const;

/**
 * It remembers your business (v2 home page): the same draft under the four
 * memory limits. Each note says who put it there, and a note the limit keeps
 * out is shown crossed through, so what the draft was given is never hidden.
 */
export function Memory({ on, index, label }: DemoProps) {
  const root = useRef<HTMLElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(0);
  const live = useAutoplay(root, () => setLimit((l) => (l + 1) % LIMITS.length), play);

  const onKeyDown = (e: KeyboardEvent) => {
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(LIMITS.length - 1, limit + d));
    setLimit(next);
    (group.current!.children[next] as HTMLElement).focus();
  };

  return (
    <Panel index={index} on={on} label={label} root={root} caption={LIMITS[limit]!.caption} live={live}>
      <div className="mem">
        <div className="seg" role="radiogroup" aria-label="How much the AI may remember" ref={group}>
          {LIMITS.map((l, i) => (
            <button
              key={l.name}
              type="button"
              role="radio"
              aria-checked={i === limit}
              tabIndex={i === limit ? 0 : -1}
              onClick={() => setLimit(i)}
              onKeyDown={onKeyDown}
            >
              {l.name}
            </button>
          ))}
        </div>
        <p className="mdr" key={limit}>
          {OPENERS[limit]}
        </p>
        <ul className="mnl" aria-label="Notes in memory">
          {NOTES.map((n) => {
            const used = limit <= n.upTo;
            return (
              <li key={n.text} className={used ? undefined : "x"}>
                <span className="mtx">{n.text}</span>
                <span className={`mwho ${n.kind}`}>{used ? n.who : "Not used"}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}
