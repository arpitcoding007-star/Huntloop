"use client";

import { useEffect, useRef } from "react";
import { BrandMark } from "@huntloop/ui";

/**
 * The closing section's mark. It rests as the finished mark (no script, or
 * reduced motion), and the first time it is half on screen it starts its loop:
 * the line draws in and closes on the dot (v3.css, .v3end-m[data-play]).
 */
export function ClosingMark() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.play = "";
        io.disconnect();
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden className="v3end-m">
      <BrandMark className="v3end-s" />
    </div>
  );
}
