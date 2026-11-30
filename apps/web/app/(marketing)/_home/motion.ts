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
 */
export function useAutoplay(
  root: RefObject<HTMLElement | null>,
  step: () => void,
  { every, delay = 0, paused = false }: { every: number; delay?: number; paused?: boolean },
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
    const enter = (e: PointerEvent) => e.pointerType === "mouse" && (hover = true);
    const leave = () => (hover = false);
    el.addEventListener("pointerdown", touch);
    el.addEventListener("keydown", touch);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    const seen = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting), { threshold: 0.4 });
    seen.observe(el);
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        if (!visible || hover || document.hidden || performance.now() - touched < IDLE_MS) return;
        setLive("off");
        latest.current();
      }, every);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      seen.disconnect();
      el.removeEventListener("pointerdown", touch);
      el.removeEventListener("keydown", touch);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, [root, every, delay, paused]);

  return live;
}
