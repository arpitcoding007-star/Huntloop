import { useEffect, useRef, useState, type RefObject } from "react";

/** Read when a motion starts, so a changed system setting applies at once. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How long a hand keeps autoplay away after its last touch. */
export const IDLE_MS = 6000;

/** How long a resting mouse waits before a hover demo takes its first step. */
const HOVER_BEAT_MS = 500;

/**
 * Plays a demo by itself and still answers a hand at once (owner, 30 Nov and
 * 1 Dec 2026). `step` runs every `every` ms while the element is on screen,
 * the tab is visible, the pointer is not resting on it, nothing inside it was
 * pressed or typed in for IDLE_MS, and `paused` is false. Reduced motion: no
 * autoplay at all.
 *
 * Returns the value for the demo's `aria-live`: "polite" after a hand changed
 * it, "off" while it plays by itself, so a screen reader is not read a new
 * line every few seconds by something nobody touched.
 *
 * `onHover` (owner, 3 Dec 2026): play only while a mouse rests on the
 * element, stepping a beat after it arrives, instead of whenever on screen.
 * Touch screens have no hover, so there the demo moves only when pressed.
 */
export function useAutoplay(
  root: RefObject<HTMLElement | null>,
  step: () => void,
  {
    every,
    delay = 0,
    paused = false,
    onHover = false,
  }: { every: number; delay?: number; paused?: boolean; onHover?: boolean },
): "polite" | "off" {
  const latest = useRef(step);
  latest.current = step;
  const [live, setLive] = useState<"polite" | "off">("off");

  useEffect(() => {
    const el = root.current;
    if (!el || paused || reducedMotion()) return;
    let visible = false;
    let hover = false;
    /* `performance.now()` counts from page load, so 0 would read as a touch
       at load and hold autoplay for its first IDLE_MS. On a schedule that is
       a gentle start; under a hand it would ignore the first hover. */
    let touched = onHover ? -Infinity : 0;
    const touch = () => {
      touched = performance.now();
      setLive("polite");
    };
    const run = () => {
      setLive("off");
      latest.current();
    };
    /* The first step waits a beat after the mouse arrives, so a hand that
       came to press something presses before the demo moves under it. */
    let hoverStart: ReturnType<typeof setTimeout> | undefined;
    let hoverTimer: ReturnType<typeof setInterval> | undefined;
    const stopHover = () => {
      clearTimeout(hoverStart);
      clearInterval(hoverTimer);
    };
    const hoverTick = () => {
      if (document.hidden || performance.now() - touched < IDLE_MS) return;
      run();
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hover = true;
      if (!onHover) return;
      stopHover();
      hoverStart = setTimeout(() => {
        hoverTick();
        hoverTimer = setInterval(hoverTick, every);
      }, HOVER_BEAT_MS);
    };
    const leave = () => {
      hover = false;
      stopHover();
    };
    el.addEventListener("pointerdown", touch);
    el.addEventListener("keydown", touch);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    const seen = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting), { threshold: 0.4 });
    seen.observe(el);
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      if (onHover) return;
      timer = setInterval(() => {
        if (!visible || hover || document.hidden || performance.now() - touched < IDLE_MS) return;
        run();
      }, every);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      stopHover();
      seen.disconnect();
      el.removeEventListener("pointerdown", touch);
      el.removeEventListener("keydown", touch);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, [root, every, delay, paused, onHover]);

  return live;
}
