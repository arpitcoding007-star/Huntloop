"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { PICKS } from "../_site/picks";

/**
 * The company the loop turned up, over Qualify (LoopHero.tsx). Each time a
 * better decision lands on Qualify (the `lp-land` animation, v3.css), the
 * next company comes up with its own reason and score (owner, 9 Dec 2026:
 * "every time a new company shall come up with different reason and
 * number"). With no animation running (reduced motion, no script, the phone
 * column) it stays on the first. The companies are the site's six picks
 * (_site/picks.ts), so each comes with a different kind of reason.
 */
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
        setI((n) => (n + 1) % PICKS.length);
    };
    box.addEventListener("animationstart", next);
    box.addEventListener("animationiteration", next);
    return () => {
      box.removeEventListener("animationstart", next);
      box.removeEventListener("animationiteration", next);
    };
  }, [rotate]);

  const l = PICKS[i]!;
  return (
    <div ref={ref} className="lh-lead" style={style}>
      <div key={i} className="lh-lin">
        <div className="lh-lt">
          <p className="lh-ln">{l.name}</p>
          <p className="lh-lr">
            <span className="v3tone" data-tone={l.tone}>
              <i aria-hidden className="v3dot" />
              {l.headline}
            </span>
            <span>
              {" "}
              · {l.source}, {l.when}
            </span>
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
