"use client";

import { useEffect } from "react";

/**
 * The hand-over between screens (owner, 6 Dec 2026): each time a section
 * snaps in, its heading, lead and demo arrive one after another (snap.css,
 * `[data-in]`), and they go back to waiting once it has left, so coming
 * back plays it again. It marks the page only once it is running, so with
 * no script, or with reduced motion, every section simply shows.
 */
export function SnapStage() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector<HTMLElement>(".hm.snap");
    if (!root) return;
    /* The hero is watched too, only so its loop runs while it is on screen:
       snap.css reveals only the sections after it. */
    const sections = [...root.querySelectorAll<HTMLElement>("main > section")];
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          if (e.intersectionRatio >= 0.45) el.dataset.in = "";
          else if (!e.isIntersecting) delete el.dataset.in;
        }
      },
      { threshold: [0, 0.45] },
    );
    // Whatever is already on screen starts shown, not hidden then played.
    const h = innerHeight;
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top < h * 0.55 && r.bottom > h * 0.45) s.dataset.in = "";
      seen.observe(s);
    }
    root.dataset.stage = "";
    return () => {
      seen.disconnect();
      delete root.dataset.stage;
      for (const s of sections) delete s.dataset.in;
    };
  }, []);
  return null;
}
