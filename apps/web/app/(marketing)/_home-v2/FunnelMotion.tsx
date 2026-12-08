"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

/**
 * The funnel's story in motion (owner, 9 Dec 2026): a scan runs across the
 * market from left to right and lights the dots it finds as it passes; six
 * of them hop into the ones that fit, which light as they land; then those
 * six fly on to the last column, which flares as each one arrives. Every
 * number and dot on the funnel is drawn before this starts; this layer only
 * adds the light on top.
 *
 * The dots are backgrounds, so this measures where each picked cell sits and
 * places a glowing dot there. Offsets rather than client rects, so a snap
 * transform mid-entry does not skew the positions; the wrapper is the only
 * positioned box above the dots. Each piece carries its own start (`--d`, in
 * seconds) on one 10-second turn; CSS runs it (v3.css, "The funnel in
 * motion"), only on screen and never under reduced motion.
 */

/* Where in each grid a dot is picked, as fractions across and down, so the
   picks land on a dot whichever grid size the screen uses. */
const MARKET: [number, number][] = [
  [0.07, 0.15],
  [0.63, 0.6],
  [0.31, 0.85],
  [0.88, 0.2],
  [0.45, 0.35],
  [0.15, 0.65],
  [0.74, 0.9],
  [0.55, 0.05],
  [0.95, 0.55],
  [0.23, 0.4],
  [0.81, 0.7],
  [0.38, 0.15],
  [0.03, 0.9],
  [0.67, 0.3],
  [0.49, 0.75],
  [0.12, 0.3],
  [0.91, 0.95],
  [0.59, 0.45],
];
/* The six market picks that turn out to fit, and where each lands in the second grid. */
const MOVES = [15, 9, 4, 17, 13, 10];
const FIT: [number, number][] = [
  [0.1, 0.1],
  [0.43, 0.5],
  [0.8, 0.3],
  [0.25, 0.9],
  [0.62, 0.7],
  [0.93, 0.9],
];

/* The turn, in seconds. */
const SCAN_AT = 0.5;
const SCAN_FOR = 1.6;
const HOP_AT = SCAN_AT + SCAN_FOR + 0.4;
const STEP = 0.12;
const TRAVEL = 0.85;
const FLY_AT = HOP_AT + TRAVEL + STEP * 6 + 0.9;

type Pt = { x: number; y: number };
type Dot = Pt & { s: number; d: number };
type Move = { a: Pt; b: Pt; d: number; tone?: string };
type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  scan: Box;
  market: Dot[];
  fit: Dot[];
  hop: Move[];
  fly: Move[];
};

const box = (el: HTMLElement): Box => ({
  x: el.offsetLeft,
  y: el.offsetTop,
  w: el.offsetWidth,
  h: el.offsetHeight,
});

/** The centre of the cell a fraction falls in, from the grid's own background size (e.g. "2% 5%"). */
function cells(el: HTMLElement, picks: [number, number][]) {
  const b = box(el);
  const [sx, sy] = getComputedStyle(el)
    .backgroundSize.split(" ")
    .map((v) => parseFloat(v) / 100);
  const cols = Math.round(1 / (sx || 1));
  const rows = Math.round(1 / (sy || 1));
  const cw = b.w / cols;
  const ch = b.h / rows;
  return picks.map(([fx, fy]) => ({
    x: b.x + (Math.floor(fx * cols) + 0.5) * cw,
    y: b.y + (Math.floor(fy * rows) + 0.5) * ch,
    s: Math.min(cw, ch) * 0.62,
  }));
}

const round = (n: number) => Math.round(n * 100) / 100;

export function FunnelMotion({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const measure = () => {
      const all = root.querySelector<HTMLElement>(".fn-all");
      const fit = root.querySelector<HTMLElement>(".fn-fit");
      const six = [...root.querySelectorAll<HTMLElement>(".fn-six i")];
      if (!all || !fit || six.length < FIT.length) return;
      const scan = box(all);
      /* A market dot lights the moment the scan passes it. */
      const market = cells(all, MARKET).map((c) => ({
        ...c,
        d: round(SCAN_AT + ((c.x - scan.x) / scan.w) * SCAN_FOR),
      }));
      const fitAt = cells(fit, FIT);
      const hop = MOVES.map((m, j) => ({
        a: market[m]!,
        b: fitAt[j]!,
        d: round(HOP_AT + j * STEP),
      }));
      const fitDots = fitAt.map((c, j) => ({
        ...c,
        d: round(hop[j]!.d + TRAVEL),
      }));
      const fly = six.slice(0, FIT.length).map((el, j) => ({
        a: fitAt[j]!,
        b: {
          x: el.offsetLeft + el.offsetWidth / 2,
          y: el.offsetTop + el.offsetHeight / 2,
        },
        d: round(FLY_AT + j * STEP),
        tone: el.dataset.tone ?? "",
      }));
      /* Each of the six flares as its own flyer lands. */
      six.forEach((el, j) =>
        el.style.setProperty("--d", `${round(FLY_AT + j * STEP + TRAVEL)}s`),
      );
      setLayout({ scan, market, fit: fitDots, hop, fly });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  const dot = (d: Dot) =>
    ({
      left: d.x,
      top: d.y,
      width: d.s,
      height: d.s,
      "--d": `${d.d}s`,
    }) as CSSProperties;
  const move = (m: Move) =>
    ({
      "--x0": `${m.a.x}px`,
      "--y0": `${m.a.y}px`,
      "--x1": `${m.b.x}px`,
      "--y1": `${m.b.y}px`,
      "--d": `${m.d}s`,
    }) as CSSProperties;
  return (
    <div ref={host} className="fn-wrap">
      {children}
      {layout && (
        <div aria-hidden className="fn-fx">
          <span
            className="fn-scan"
            style={
              {
                left: layout.scan.x,
                top: layout.scan.y,
                width: layout.scan.w,
                height: layout.scan.h,
                "--d": `${SCAN_AT}s`,
              } as CSSProperties
            }
          >
            <b />
          </span>
          {layout.market.map((d, i) => (
            <i key={`m${i}`} className="fn-gm" style={dot(d)} />
          ))}
          {layout.hop.map((m, i) => (
            <i key={`h${i}`} className="fn-hop" style={move(m)} />
          ))}
          {layout.fit.map((d, i) => (
            <i key={`f${i}`} className="fn-gf" style={dot(d)} />
          ))}
          {layout.fly.map((m, i) => (
            <i
              key={`y${i}`}
              className="fn-fly"
              data-tone={m.tone}
              style={move(m)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
