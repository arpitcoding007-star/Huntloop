"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

/**
 * The company the loop turned up, over Qualify (LoopHero.tsx). Each time a
 * better decision lands on Qualify (the `lp-land` animation, v3.css), the
 * next company comes up with its own reason and score (owner, 9 Dec 2026:
 * "every time a new company shall come up with different reason and
 * number"). With no animation running (reduced motion, no script, the phone
 * column) it stays on the first. Every company is invented.
 */
const LEADS = [
  {
    name: "Halden Health",
    reason: "Hiring a Head of Finance",
    source: "Job post · 3 days ago",
    score: 92,
    tone: "hot",
  },
  {
    name: "Orbitline",
    reason: "Raised a Series B",
    source: "Press release · yesterday",
    score: 90,
    tone: "hot",
  },
  {
    name: "Tallis Group",
    reason: "Named a new CRO",
    source: "Company blog · 4 days ago",
    score: 88,
    tone: "warm",
  },
  {
    name: "Brightwell Labs",
    reason: "Opened a Berlin office",
    source: "News · 5 days ago",
    score: 84,
    tone: "warm",
  },
  {
    name: "Kestrel Freight",
    reason: "Moving off its old ERP",
    source: "Job post · last week",
    score: 79,
    tone: "watch",
  },
  {
    name: "Norland Studio",
    reason: "Hiring two accountants",
    source: "Job post · 6 days ago",
    score: 76,
    tone: "warm",
  },
] as const;

export function LeadCard({
  style,
  rotate = false,
}: {
  style?: CSSProperties;
  rotate?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);

  useEffect(() => {
    const box = rotate ? ref.current?.closest(".lp-box") : null;
    if (!box) return;
    /* Qualify is the third stage; Discover lands too, so only Qualify counts. */
    const next = (e: Event) => {
      const a = e as AnimationEvent;
      if (
        a.animationName === "lp-land" &&
        (a.target as Element).matches(".lp-st:nth-child(3)")
      )
        setI((n) => (n + 1) % LEADS.length);
    };
    box.addEventListener("animationstart", next);
    box.addEventListener("animationiteration", next);
    return () => {
      box.removeEventListener("animationstart", next);
      box.removeEventListener("animationiteration", next);
    };
  }, [rotate]);

  const l = LEADS[i]!;
  return (
    <div ref={ref} className="lh-lead" style={style}>
      <div key={i} className="lh-lin">
        <div className="lh-lt">
          <p className="lh-ln">{l.name}</p>
          <p className="lh-lr">
            <span className="v3tone" data-tone={l.tone}>
              <i aria-hidden className="v3dot" />
              {l.reason}
            </span>
            <span> · {l.source}</span>
          </p>
        </div>
        <p className="lh-ls">
          {l.score}
          <span className="sr-only">
            {" "}
            out of 100, {l.score >= 85 ? "a strong fit" : "a good fit"}
          </span>
        </p>
      </div>
    </div>
  );
}
