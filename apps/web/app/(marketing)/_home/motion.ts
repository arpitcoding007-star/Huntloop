import { useEffect, useRef, useState, type RefObject } from "react";

/** Read when a motion starts, so a changed system setting applies at once. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How long a hand keeps autoplay away after its last touch. */
export const IDLE_MS = 6000;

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
 * element, stepping once as it arrives, instead of whenever it is on screen.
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
    let touched = 0;
    const touch = () => {
      touched = performance.now();
      setLive("polite");
    };
    const run = () => {
      setLive("off");
      latest.current();
    };
    let hoverTimer: ReturnType<typeof setInterval> | undefined;
    const enter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hover = true;
      if (!onHover) return;
      clearInterval(hoverTimer);
      if (performance.now() - touched >= IDLE_MS) run();
      hoverTimer = setInterval(() => {
        if (document.hidden || performance.now() - touched < IDLE_MS) return;
        run();
      }, every);
    };
    const leave = () => {
      hover = false;
      clearInterval(hoverTimer);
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
      clearInterval(hoverTimer);
      seen.disconnect();
      el.removeEventListener("pointerdown", touch);
      el.removeEventListener("keydown", touch);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, [root, every, delay, paused, onHover]);

  return live;
}
