"use client";

import { useEffect, useRef, useState } from "react";
import "./sieve.css";

type Kept = { name: string; reason: string; when: string; source: string; score: number };

const KEPT: Kept[] = [
  { name: "Northwind Systems", reason: "Hiring its first finance lead", when: "3 days ago", source: "Job post", score: 92 },
  { name: "Vertex Labs", reason: "Opened a second office", when: "6 days ago", source: "Press release", score: 89 },
  { name: "Halcyon Cloud", reason: "Closed a Series A", when: "11 days ago", source: "Company blog", score: 84 },
];
const PLAIN = [
  "Acorn Labs", "Bluefin Co", "Cedar Works", "Delta Press", "Ember Retail", "Foxglove", "Granite Soft",
  "Harbor Tech", "Iris Health", "Juniper Data", "Kite Media", "Lumen Ops", "Maple Legal", "Nimbus Pay",
  "Orchid Bio", "Pine Supply", "Quill Docs", "River Bank", "Slate HR", "Tidal Energy", "Umber Foods",
  "Vale Travel", "Willow Edu", "Yarrow Homes", "Zephyr Air",
];
/* Where the three sit in the list: rows 0, 1 and 2 of four columns, rows 0,
   3 and 5 of two (a phone shows the first twelve names). */
const AT = [1, 6, 10];
const NAMES: { name: string; kept: number }[] = (() => {
  const out: { name: string; kept: number }[] = [];
  let p = 0;
  for (let i = 0; i < PLAIN.length + KEPT.length; i++) {
    const k = AT.indexOf(i);
    out.push(k >= 0 ? { name: KEPT[k]!.name, kept: k } : { name: PLAIN[p++]!, kept: -1 });
  }
  return out;
})();

/** The round, in ms: a beat before the scan, a row at a time, the result held, the reset. */
const START = 500;
const ROW = 380;
const HOLD = 3800;
const RESET = 450;

/**
 * The problem, shown: a search's list, aligned, read one row at a time by a
 * line of light. Most names dim as it passes; the three with a dated,
 * sourced reason light up and move to the column beside it with that
 * reason. On screen it plays round by round; off screen it waits at the
 * start. Reduced motion shows the finished read. (Owner, 6 Dec 2026: the
 * scattered, tilted names read as sloppy; this keeps the story in order.)
 */
export function Sieve() {
  const gridRef = useRef<HTMLOListElement>(null);
  const [cols, setCols] = useState(4);
  const [scan, setScan] = useState(0); // rows read so far
  const [fading, setFading] = useState(false);

  const shown = cols >= 4 ? NAMES.length : 12;
  const rows = Math.ceil(shown / cols);

  // Columns come from the CSS, so the scan knows how many rows there are.
  useEffect(() => {
    const el = gridRef.current!;
    const read = () => setCols(getComputedStyle(el).gridTemplateColumns.split(" ").length || 4);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = gridRef.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScan(rows);
      return;
    }
    let timers: ReturnType<typeof setTimeout>[] = [];
    let playing = false;
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const round = () => {
      setFading(false);
      setScan(0);
      for (let r = 1; r <= rows; r++) timers.push(setTimeout(() => setScan(r), START + r * ROW));
      const end = START + rows * ROW + HOLD;
      timers.push(setTimeout(() => setFading(true), end));
      timers.push(setTimeout(round, end + RESET));
    };
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting && e.intersectionRatio >= 0.4) {
          if (!playing) {
            playing = true;
            round();
          }
        } else if (!e?.isIntersecting && playing) {
          playing = false;
          clear();
          setFading(false);
          setScan(0);
        }
      },
      { threshold: [0, 0.4] },
    );
    seen.observe(el);
    return () => {
      clear();
      seen.disconnect();
    };
  }, [rows]);

  const found = KEPT.map((_, k) => Math.floor(AT[k]! / cols) < scan);
  // In step with the rows read, so a phone showing twelve still ends at all of them.
  const read = Math.round((Math.min(scan, rows) / rows) * NAMES.length);

  return (
    <div className={`sv${fading ? " sv-fade" : ""}`} style={{ ["--row-ms" as string]: `${ROW}ms` }}>
      <div className="sv-list" aria-hidden="true">
        <p className="sv-head">
          <span>Matches your search</span>
          <span className="tn">{NAMES.length} companies</span>
        </p>
        <div className="sv-body">
          <ol ref={gridRef} className="sv-grid">
            {NAMES.slice(0, shown).map((n, i) => {
              const done = Math.floor(i / cols) < scan;
              const state = !done ? undefined : n.kept >= 0 ? "hit" : "read";
              return (
                <li key={n.name} data-s={state}>
                  <i />
                  {n.name}
                </li>
              );
            })}
          </ol>
          <span
            className="sv-beam"
            data-on={scan > 0 && scan < rows ? "" : undefined}
            style={{ transform: `translateY(calc(${Math.min(scan, rows)} * var(--sv-row)))` }}
          />
        </div>
      </div>

      <div className="sv-kept" aria-hidden="true">
        <p className="sv-head">
          <span>With a reason now</span>
          <span className="tn">
            {read} of {NAMES.length} read
          </span>
        </p>
        <ul>
          {KEPT.map((k, i) => (
            <li key={k.name} data-on={found[i] ? "" : undefined}>
              <span className="sv-k">
                <b>{k.name}</b>
                <span>
                  {k.reason} · {k.source}, {k.when}
                </span>
              </span>
              <em className="tn">{k.score}</em>
            </li>
          ))}
        </ul>
        <p className="sv-note">A reason is dated and sourced: a hire, a round, a move. The rest wait for one.</p>
      </div>

      <p className="sr-only">
        A list of {NAMES.length} companies that match a search. Huntloop reads each for a recent reason to buy, and
        three have one: {KEPT.map((k) => `${k.name}, ${k.reason.toLowerCase()}, ${k.when}`).join("; ")}.
      </p>
    </div>
  );
}
