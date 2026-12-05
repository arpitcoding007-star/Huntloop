"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * The liquid thumb (owner, 6 Dec 2026: the tour tabs' feel, everywhere a
 * choice moves). One surface behind a set of choices glides to the chosen
 * one, its leading edge first and its trailing edge after, so it stretches
 * toward where it is going and settles there (tokens.css, `.hl-liquid`).
 *
 * The container is positioned; the thumb is an absolutely placed child of
 * it; the chosen element carries `data-liquid-on`. Until the thumb has been
 * placed the chosen element draws its own background, so nothing is lost
 * before the script runs; after, `data-liquid-ready` on the container hands
 * the background to the thumb.
 *
 * `key` is whatever names the choice: the thumb moves when it changes.
 * `scrollers` are inner elements that scroll the choices under the thumb.
 */
export function useLiquidThumb(
  containerRef: RefObject<HTMLElement | null>,
  thumbRef: RefObject<HTMLElement | null>,
  axis: "x" | "y",
  key: unknown,
  scrollers?: RefObject<HTMLElement | null>[],
) {
  const last = useRef<number | null>(null);
  const gliding = useRef(0);

  useLayoutEffect(() => {
    const box = containerRef.current;
    const thumb = thumbRef.current;
    if (!box || !thumb) return;

    const place = (animate: boolean) => {
      const on = box.querySelector<HTMLElement>("[data-liquid-on]");
      if (!on) {
        delete thumb.dataset.show;
        thumb.dataset.dir = "";
        last.current = null;
        return;
      }
      const b = box.getBoundingClientRect();
      const r = on.getBoundingClientRect();
      const left = r.left - b.left - box.clientLeft + box.scrollLeft;
      const top = r.top - b.top - box.clientTop + box.scrollTop;
      const right = box.clientWidth - left - r.width;
      const bottom = box.clientHeight - top - r.height;
      const start = axis === "x" ? left : top;
      const moved = last.current === null || Math.abs(start - last.current) > 0.5;
      if (animate) {
        // A thumb that was hidden appears where it lands; one that was showing travels.
        thumb.dataset.dir = last.current !== null && moved ? (start > last.current! ? "f" : "b") : "";
        if (thumb.dataset.dir) gliding.current = performance.now() + 700;
      } else if (moved && performance.now() > gliding.current) {
        // A resize or a scroll moved it: follow at once, no glide. Mid-glide
        // the glide just retargets, so a layout nudge cannot cut it short.
        thumb.dataset.dir = "";
      }
      last.current = start;
      thumb.style.left = `${left}px`;
      thumb.style.right = `${right}px`;
      thumb.style.top = `${top}px`;
      thumb.style.bottom = `${bottom}px`;
      thumb.dataset.show = "";
      box.dataset.liquidReady = "";
    };

    place(true);
    const still = () => place(false);
    // Absent in some test environments; nothing to follow there.
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(still);
    ro?.observe(box);
    const scrolling = (scrollers ?? []).map((s) => s.current).filter((s): s is HTMLElement => !!s);
    scrolling.forEach((s) => s.addEventListener("scroll", still, { passive: true }));
    return () => {
      ro?.disconnect();
      scrolling.forEach((s) => s.removeEventListener("scroll", still));
    };
    // `key` is the trigger; the refs are stable.
  }, [key, axis]);
}
