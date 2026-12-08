"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * Zooms the hero's loop picture to the room it has (owner, 9 Dec 2026: "see
 * everything fits good in each resize"): as wide as the frame, and no taller
 * than what the screen leaves under the headline, never past its own size.
 * Without script, v3.css steps the zoom down by screen width instead.
 */
export function FitZoom({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const flow = el?.parentElement;
    const pic = flow?.parentElement;
    const frame = pic?.parentElement;
    if (!el || !flow || !pic || !frame) return;
    const fit = () => {
      if (!flow.offsetWidth) return; // hidden: the phone column shows instead
      const cs = getComputedStyle(frame);
      const gap = parseFloat(cs.rowGap) || 0;
      /* What the frame holds besides the picture: the headline, the note and the gaps between. */
      let rest = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      for (const c of frame.children)
        if (c !== pic) rest += (c as HTMLElement).offsetHeight + gap;
      /* The screen under the 56px header, not the frame's own height, which grows with what it holds. */
      const room = innerHeight - 56 - rest;
      const z = Math.max(
        0.5,
        Math.min(1, flow.clientWidth / width, room / height),
      );
      el.style.zoom = String(Math.floor(z * 1000) / 1000);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(flow);
    for (const c of frame.children) if (c !== pic) ro.observe(c);
    addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      removeEventListener("resize", fit);
    };
  }, [width, height]);
  return (
    <div ref={ref} className="lh-zoom">
      {children}
    </div>
  );
}
