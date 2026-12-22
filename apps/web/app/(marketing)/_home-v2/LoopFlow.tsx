"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { LeadCard } from "./LeadCard";
import { Engine, STAGES, Stage, Tag } from "./loop-parts";

/**
 * The hero's loop picture on wide screens (LoopHero.tsx): cards over one SVG
 * of connectors, laid out from one set of numbers.
 *
 * It always spans the frame, edge to edge, under the header's logo and last
 * button (owner, 9 Dec 2026: "everything looks misaligned"). The height the
 * screen leaves under the headline sets the zoom; the width then sets how
 * wide the diagram is drawn at that zoom, so on a wide, short screen the
 * stages grow wider instead of the picture shrinking away from the right
 * edge. Without script it is drawn at its design width and v3.css steps the
 * zoom down by screen width.
 */
/* The design width, and the heights, which never change (option C,
   design/mockups/landing/hero-options.mjs). */
const DESIGN_W = 1248;
const GAP = 16;
const CH = 116; // a stage's height
const LW = 440; // the lead's card, over Qualify
const LH = 74;
const SY = 108; // the stages' top
const SB = SY + CH; // and bottom
const EY = SB + 76; // the engine's top
const EH = 100;
const EM = EY + EH / 2; // the engine's middle, where the line to Discover leaves
const H = EY + EH;
const TAG_Y = (SB + EY) / 2;

/** Everything that depends on the width the diagram is drawn at. */
function geometry(W: number) {
  const CW = (W - GAP * 5) / 6;
  const x = (i: number) => i * (CW + GAP);
  const mid = (i: number) => x(i) + CW / 2;
  const EX = x(1) + 24; // the engine's left, under Research
  const ER = x(5) + CW - 24; // and right, under Track
  const toDiscover = `M ${EX} ${EM} H ${mid(0) + 14} Q ${mid(0)} ${EM} ${mid(0)} ${EM - 14} V ${SB + 10}`;
  return {
    CW,
    x,
    mid,
    EX,
    ER,
    toDiscover,
    pulses: [
      { d: `M ${mid(4)} ${SB + 6} V ${EY - 6}`, back: false },
      { d: `M ${mid(5)} ${SB + 6} V ${EY - 6}`, back: false },
      { d: toDiscover, back: true },
      { d: `M ${mid(2)} ${EY - 4} V ${SB + 10}`, back: true },
    ],
  };
}

const arrowUp = (cx: number) => `M ${cx - 6} ${SB + 18} L ${cx} ${SB + 10} L ${cx + 6} ${SB + 18}`;
const arrowDown = (cx: number) => `M ${cx - 6} ${EY - 14} L ${cx} ${EY - 6} L ${cx + 6} ${EY - 14}`;

export function LoopFlow() {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; z: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    const flow = el?.parentElement;
    const pic = flow?.parentElement;
    const frame = pic?.parentElement;
    if (!el || !flow || !pic || !frame) return;
    const measure = () => {
      const room = flow.clientWidth;
      if (!room) return; // hidden: the phone column shows instead
      const cs = getComputedStyle(frame);
      const gap = parseFloat(cs.rowGap) || 0;
      /* What the frame holds besides the picture: the headline, the note and the gaps between. */
      let rest = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      for (const c of frame.children) if (c !== pic) rest += (c as HTMLElement).offsetHeight + gap;
      /* The screen under the 56px header, not the frame's own height, which grows with what it holds. */
      const tall = innerHeight - 56 - rest;
      const z = Math.floor(Math.max(0.5, Math.min(1, room / DESIGN_W, tall / H)) * 1000) / 1000;
      /* Drawn this wide, at that zoom, it fills the frame. */
      const w = Math.floor(room / z);
      setFit((f) => (f && f.w === w && f.z === z ? f : { w, z }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(flow);
    for (const c of frame.children) if (c !== pic) ro.observe(c);
    addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      removeEventListener("resize", measure);
    };
  }, []);

  const W = fit?.w ?? DESIGN_W;
  const g = geometry(W);
  return (
    <div className="lh-flow">
      <div ref={ref} className="lh-zoom" suppressHydrationWarning style={fit ? { zoom: fit.z } : undefined}>
        <div className="lp-box" style={{ width: W, height: H }}>
          <svg
            aria-hidden
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <g className="lp-mute">
              {[0, 1, 2, 3, 4].map((i) => {
                const cx = g.x(i) + g.CW + GAP / 2;
                return (
                  <path
                    key={i}
                    d={`M ${cx - 2} ${SY + CH / 2 - 4} L ${cx + 2} ${SY + CH / 2} L ${cx - 2} ${SY + CH / 2 + 4}`}
                  />
                );
              })}
              <path className="lh-dash" d={`M ${g.mid(2)} ${LH + 4} V ${SY - 6}`} />
              <path d={`M ${g.mid(4)} ${SB + 6} V ${EY - 8}`} />
              <path d={arrowDown(g.mid(4))} />
              <path d={`M ${g.mid(5)} ${SB + 6} V ${EY - 8}`} />
              <path d={arrowDown(g.mid(5))} />
            </g>
            <g className="lp-back">
              <path d={g.toDiscover} />
              <path d={arrowUp(g.mid(0))} />
              <path d={`M ${g.mid(2)} ${EY - 4} V ${SB + 12}`} />
              <path d={arrowUp(g.mid(2))} />
            </g>
          </svg>
          {g.pulses.map((p, i) => (
            <span
              key={i}
              aria-hidden
              className={p.back ? "lp-pulse lp-pb" : "lp-pulse"}
              style={{ offsetPath: `path("${p.d}")` }}
            />
          ))}
          <LeadCard rotate start={3} style={{ left: g.mid(2) - LW / 2, top: 0, width: LW, height: LH }} />
          <ol className="lp-row" aria-label="Forward stages">
            {STAGES.map(([name, count, Icon], i) => (
              <Stage
                key={name}
                name={name}
                count={count}
                Icon={Icon}
                className={i === 0 || i === 2 ? "lp-st lp-land" : "lp-st"}
                style={{ left: g.x(i), top: SY, width: g.CW, height: CH, "--i": i } as CSSProperties}
              />
            ))}
          </ol>
          <Tag style={{ left: (g.mid(4) + g.mid(5)) / 2, top: TAG_Y }}>
            <ArrowDown aria-hidden size={14} strokeWidth={2.2} />
            Outcomes in
          </Tag>
          <Tag blue style={{ left: g.mid(0) + 16, top: TAG_Y, transform: "translateY(-50%)" }}>
            <ArrowUp aria-hidden size={14} strokeWidth={2.2} />
            Better decisions out
          </Tag>
          <div className="lp-at" style={{ left: g.EX, top: EY, width: g.ER - g.EX, height: EH }}>
            <Engine wide />
          </div>
        </div>
      </div>
    </div>
  );
}
