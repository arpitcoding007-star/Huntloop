"use client";

import { useEffect, useRef, useState } from "react";

type Item = { name: string; reason?: string; score?: number };

const PLAIN = [
  "Acorn Labs", "Bluefin Co", "Cedar Works", "Delta Press", "Ember Retail", "Foxglove", "Granite Soft",
  "Harbor Tech", "Iris Health", "Juniper Data", "Kite Media", "Lumen Ops", "Maple Legal", "Nimbus Pay",
  "Orchid Bio", "Pine Supply", "Quill Docs", "River Bank", "Slate HR", "Tidal Energy", "Umber Foods",
  "Vale Travel", "Willow Edu", "Yarrow Homes", "Zephyr Air",
];
const KEPT: Item[] = [
  { name: "Northwind Systems", reason: "Hiring finance, 3 days ago", score: 92 },
  { name: "Vertex Labs", reason: "Second office, 6 days ago", score: 89 },
  { name: "Halcyon Cloud", reason: "Series A, 11 days ago", score: 84 },
];

/* A seeded scatter, so the server and the browser agree on the order. */
const ITEMS = (() => {
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return [...PLAIN.map((name): Item => ({ name })), ...KEPT]
    .map((item) => ({ ...item, r: rnd(), a: rnd(), b: rnd(), kept: KEPT.findIndex((k) => k.name === item.name) }))
    .sort((p, q) => p.r - q.r);
})();

/**
 * The loop, one beat at a time, each long enough to read its caption
 * (owner, 5 Dec 2026: no buttons, a loop people can follow; 6 Dec 2026:
 * quicker, 7.8s a round).
 */
const BEATS = [
  { ms: 2200, caption: `${ITEMS.length} companies match the search. On paper they all look alike.` },
  { ms: 1600, caption: "Huntloop reads each one for a recent reason to buy." },
  { ms: 4000, caption: "Three have one. They come first, with the reason beside the name." },
] as const;
const LIST = 0;
const SCAN = 1;
const SORTED = 2;

/**
 * A scattered list of names that sorts itself, over and over, while it is
 * on screen: the list, then a sweep across it, then the three with a reason
 * come forward and the rest fade back. Off screen it stops and starts again
 * from the list, so a visitor always sees it from the start. With reduced
 * motion it shows the sorted list and stays there.
 */
export function FindReasons() {
  const box = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState<number>(LIST);
  const on = beat === SORTED;

  useEffect(() => {
    const el = box.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setBeat(SORTED);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: number = LIST;
    const play = (next: number) => {
      current = next;
      setBeat(next);
      timer = setTimeout(() => play((next + 1) % BEATS.length), BEATS[next]!.ms);
    };
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        if (e.intersectionRatio >= 0.5) {
          if (timer === undefined) play(LIST);
        } else if (!e.isIntersecting) {
          clearTimeout(timer);
          timer = undefined;
          if (current !== LIST) {
            current = LIST;
            setBeat(LIST);
          }
        }
      },
      { threshold: [0, 0.5] },
    );
    seen.observe(el);
    return () => {
      clearTimeout(timer);
      seen.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = box.current!;
    const place = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const cols = w < 600 ? 3 : w < 1000 ? 5 : 7;
      const rows = Math.ceil(ITEMS.length / cols);
      [...el.children].forEach((node, i) => {
        const d = node as HTMLElement;
        const o = ITEMS[i]!;
        const kept = o.kept >= 0;
        let x = ((i % cols) + 0.5 + (o.a - 0.5) * 0.5) * (w / cols) - 60;
        let y = (Math.floor(i / cols) + 0.5 + (o.b - 0.5) * 0.5) * (h / rows) - 20;
        let turn = (o.a - 0.5) * 16;
        x = Math.max(0, Math.min(w - d.offsetWidth - 4, x));
        if (on && kept) {
          const kw = Math.min(560, w);
          x = (w - kw) / 2;
          y = h / 2 - 125 + o.kept * 86;
          turn = 0;
          d.style.width = `${kw}px`;
        } else d.style.width = "";
        d.style.transform = `translate(${x}px,${y}px) rotate(${turn}deg)`;
        /* The sweep runs left to right, so it reads as one pass over the list. */
        const sweep = Math.round((x / Math.max(1, w)) * 650);
        d.style.opacity = beat === LIST || kept ? "1" : beat === SCAN ? "0.45" : "0.1";
        d.style.transitionDelay =
          beat === SCAN ? `${sweep}ms` : on ? `${kept ? 160 + o.kept * 90 : i * 6}ms` : `${(i % 7) * 18}ms`;
      });
      el.dataset.ready = "";
    };
    const resized = new ResizeObserver(place);
    resized.observe(el);
    place();
    return () => resized.disconnect();
  }, [beat, on]);

  return (
    <>
      <div className={`mess ${on ? "on" : ""} ${beat === SCAN ? "scan" : ""}`}  ref={box} aria-hidden="true">
        {ITEMS.map((o) => (
          <div key={o.name} className={`nm ${o.kept >= 0 ? "k" : ""}`}>
            <b>{o.name}</b>
            {o.reason && (
              <>
                <span>{o.reason}</span>
                <em className="tn">{o.score}</em>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="mess-cap" aria-hidden="true">
        <p key={beat}>{BEATS[beat]!.caption}</p>
        <ol>
          {BEATS.map((b, i) => (
            <li key={i} data-on={i === beat ? "" : undefined} style={{ ["--d" as string]: `${b.ms}ms` }} />
          ))}
        </ol>
      </div>
      <p className="sr-only">
        A list of {ITEMS.length} companies. Huntloop reads each for a recent reason to buy, and three have one:{" "}
        {KEPT.map((k) => `${k.name}, ${k.reason}`).join("; ")}.
      </p>
    </>
  );
}
