"use client";

import { useEffect } from "react";

/**
 * The home page's motion under normal scroll (flow.css). Two marks per
 * section:
 *
 *   data-seen  set once, the first time a section comes into view: its
 *              heading, lead and demo come up one after another.
 *   data-in    set while a section is on screen, so the hero's loop and the
 *              funnel's scan (v3.css) run only while someone can see them.
 *
 * It marks the page only once it is running, so with no script, or with
 * reduced motion, every section simply shows and nothing loops.
 */
export function FlowStage() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector<HTMLElement>(".hm.flow");
    if (!root) return;
    const sections = [...root.querySelectorAll<HTMLElement>("main > section")];
    const onScreen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) el.dataset.in = "";
        else delete el.dataset.in;
      }
    });
    /* A section counts as seen once its top is a sixth of the way up the
       screen, however tall the section is. */
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.seen = "";
          seen.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -16% 0px" },
    );
    // Whatever is already on screen starts shown, not hidden then played.
    const h = innerHeight;
    for (const s of sections) {
      if (s.getBoundingClientRect().top < h * 0.84) s.dataset.seen = "";
      else seen.observe(s);
      onScreen.observe(s);
    }
    root.dataset.stage = "";
    return () => {
      onScreen.disconnect();
      seen.disconnect();
      delete root.dataset.stage;
      for (const s of sections) {
        delete s.dataset.in;
        delete s.dataset.seen;
      }
    };
  }, []);
  return null;
}
