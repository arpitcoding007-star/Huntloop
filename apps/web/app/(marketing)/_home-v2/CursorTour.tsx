"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * A pointer that shows how a still card is used (owner, 9 Dec 2026: "make
 * these 2 animated with cursors"). It glides to each step's target, rests,
 * presses where a step says to, and the card answers through `data-step` on
 * the wrapper, which v3.css styles (a row lit, a source opened, a draft
 * sent). Then it fades and starts again.
 *
 * Only while the card is on screen, and never under reduced motion: then the
 * card stays the still picture it was. The pointer is decoration, so it is
 * hidden from assistive tech, and the card underneath says everything.
 */
export type TourStep = {
  /** A selector inside the wrapper, or none to leave the pointer where it is. */
  to?: string;
  /** Where on the target, as fractions across and down. */
  at?: [number, number];
  /** What the card shows while this step lasts (`data-step`). */
  name: string;
  /** How long the step lasts, in ms, the glide included. */
  ms: number;
  /** Press on arrival. */
  click?: boolean;
};

const GLIDE = 700;

export function CursorTour({ steps, children }: { steps: TourStep[]; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = host.current;
    const cur = pointer.current;
    if (!root || !cur) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer = 0;
    let i = 0;
    let running = false;
    /* Which run is current, so a late timer from an earlier step does nothing. */
    let turn = 0;

    /* Where a target sits inside the wrapper, in the wrapper's own pixels:
       a snap transform on the section scales both rects alike. */
    const place = (step: TourStep) => {
      if (!step.to) return;
      const el = root.querySelector<HTMLElement>(step.to);
      if (!el) return;
      const box = root.getBoundingClientRect();
      const scale = box.width / root.offsetWidth || 1;
      const r = el.getBoundingClientRect();
      const [fx, fy] = step.at ?? [0.5, 0.5];
      const x = (r.left - box.left + r.width * fx) / scale;
      const y = (r.top - box.top + r.height * fy) / scale;
      cur.style.transform = `translate(${x}px, ${y}px)`;
    };

    const run = () => {
      const step = steps[i]!;
      const mine = ++turn;
      cur.dataset.on = step.name === "" ? "" : "1";
      place(step);
      /* The card answers when the pointer arrives, not as it sets off. */
      if (step.to)
        window.setTimeout(() => {
          if (running && mine === turn) root.dataset.step = step.name;
        }, GLIDE - 80);
      else root.dataset.step = step.name;
      if (step.click) {
        window.setTimeout(() => {
          if (mine !== turn) return;
          cur.dataset.press = "1";
          window.setTimeout(() => delete cur.dataset.press, 220);
        }, GLIDE);
      }
      i = (i + 1) % steps.length;
      timer = window.setTimeout(run, step.ms);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting && !running) {
          running = true;
          i = 0;
          root.dataset.tour = "1";
          run();
        } else if (!e?.isIntersecting && running) {
          running = false;
          turn++;
          window.clearTimeout(timer);
          root.dataset.step = "";
          cur.dataset.on = "";
        }
      },
      { threshold: 0.5 },
    );
    io.observe(root);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [steps]);

  return (
    <div ref={host} className="ct">
      {children}
      <span ref={pointer} aria-hidden className="ct-ptr">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path
            d="M5 3.2v15.6c0 .5.6.8 1 .4l3.7-3.6 2.5 5.6c.2.4.6.6 1 .4l2-.9c.4-.2.6-.6.4-1l-2.5-5.5h5.2c.5 0 .8-.6.4-1L6 2.8c-.4-.3-1-.1-1 .4Z"
            fill="#fff"
            stroke="#111"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </div>
  );
}
