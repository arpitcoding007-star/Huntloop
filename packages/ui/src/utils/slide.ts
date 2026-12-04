import { useLayoutEffect, type RefObject } from "react";

/**
 * Where each sliding indicator last sat, by name. A segmented control that
 * navigates is rendered again by the next page, so the indicator could not
 * otherwise know where it came from; with this it glides from the old
 * segment to the new one even across a route change (a FLIP from memory).
 */
const last = new Map<string, { x: number; w: number }>();

/**
 * Places `indicator` under the sibling marked
 * `data-active="true"`, and springs it there from wherever it last was.
 * Sets `data-slid` on the container once placed, so the active item can
 * drop its own fill (it keeps it until then, for the server render).
 */
export function useSlidingIndicator(
  indicator: RefObject<HTMLElement | null>,
  activeKey: string | undefined,
  memoryKey: string,
) {
  useLayoutEffect(() => {
    const ind = indicator.current;
    const box = ind?.parentElement;
    if (!box || !ind) return;

    const place = (animate: boolean) => {
      const active = box.querySelector<HTMLElement>('[data-active="true"]');
      if (!active) {
        ind.style.opacity = "0";
        delete box.dataset.slid;
        return;
      }
      const to = { x: active.offsetLeft, w: active.offsetWidth };
      ind.style.opacity = "1";
      ind.style.top = `${active.offsetTop}px`;
      ind.style.height = `${active.offsetHeight}px`;
      ind.style.width = `${to.w}px`;
      ind.style.transform = `translateX(${to.x}px)`;
      box.dataset.slid = "";
      const from = last.get(memoryKey);
      last.set(memoryKey, to);
      if (!animate || !from || (from.x === to.x && from.w === to.w)) return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      if (typeof ind.animate !== "function") return;
      const frames = [
        { transform: `translateX(${from.x}px)`, width: `${from.w}px` },
        { transform: `translateX(${to.x}px)`, width: `${to.w}px` },
      ];
      const spring = getComputedStyle(document.documentElement).getPropertyValue("--hl-spring").trim();
      try {
        ind.animate(frames, { duration: 460, easing: spring || "ease-out" });
      } catch {
        /* A browser without `linear()` easing. */
        ind.animate(frames, { duration: 320, easing: "cubic-bezier(0.34, 1.3, 0.64, 1)" });
      }
    };

    place(true);
    if (typeof ResizeObserver === "undefined") return;
    /* Fonts landing or the container resizing move the segments: follow
       them without a slide. */
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [indicator, activeKey, memoryKey]);
}
