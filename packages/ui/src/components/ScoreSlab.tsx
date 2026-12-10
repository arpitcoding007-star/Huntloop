"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { cn } from "../utils/cn";

export type ScoreSlabSize = "sm" | "md" | "lg";

export interface ScoreSlabProps {
  /** 0–100, clamped. A score is never drawn as a 0 here: callers with no score do not render a slab. */
  score: number;
  /** The small word under the number ("Fit"). Dropped at `sm`. */
  label?: string;
  size?: ScoreSlabSize;
  /**
   * Draws and counts only while true, and again each time it turns true. For a
   * slab inside a tab panel that is hidden until chosen. Default: always.
   */
  active?: boolean;
  /** The ring's colour. Default: the score's own band. */
  color?: string;
  /**
   * A parent animates it itself by writing `[data-ss-arc]`'s dash array and
   * `[data-ss-n]`'s text each frame (the home page's hero). The slab then
   * only draws the finished score and never counts on its own.
   */
  driven?: boolean;
  /** Decorative: the number is already named by a parent (a button with a label). */
  decorative?: boolean;
  className?: string;
}

/* The ring, the type and the slab's padding all come from one number, so a
   size can never be half-scaled. */
const RING: Record<ScoreSlabSize, number> = { sm: 28, md: 52, lg: 72 };

/** The same four bands as ScorePill (poor under 40, fair, good from 70, excellent from 90). */
function bandColor(score: number) {
  if (score >= 90) return "var(--hl-score-excellent)";
  if (score >= 70) return "var(--hl-score-good)";
  if (score >= 40) return "var(--hl-score-fair)";
  return "var(--hl-score-poor)";
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * The score as a slab: a rounded dark card with a glowing ring and the number
 * counting up beside it.
 *
 * Server markup is the finished slab, so with no script, or with reduced
 * motion, nothing ever animates and nothing is missing. With motion, once it
 * is on screen the ring draws and the number counts from 0 to the score in
 * 1.2s, on the same clock, so they never disagree.
 *
 * The slab is dark in both themes on purpose: it is a figure, like a photo,
 * and its ink is fixed against its own ground, not the page's.
 */
export function ScoreSlab({
  score,
  label,
  size = "md",
  active = true,
  color,
  driven = false,
  decorative = false,
  className,
}: ScoreSlabProps) {
  const final = Math.round(Math.min(100, Math.max(0, score)));
  const gid = `ss${useId().replace(/:/g, "")}`;
  const ref = useRef<HTMLSpanElement>(null);
  const [counted, setShown] = useState(final);
  const shown = driven ? final : counted;
  const [seen, setSeen] = useState(false);

  /* Seen once, the first time at least a third of it is on screen. */
  useEffect(() => {
    const el = ref.current;
    if (!el || seen || driven) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, driven]);

  /* Counts whenever it is both seen and active; rests at the final value. */
  useEffect(() => {
    if (!seen || !active || driven) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(final);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1200);
      setShown(Math.round(final * ease(k)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    setShown(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, active, final, driven]);

  const px = RING[size];
  const ink = color ?? bandColor(final);
  const style = {
    "--ss": `${px}px`,
    "--ss-ink": ink,
  } as CSSProperties;

  return (
    <span
      ref={ref}
      style={style}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full text-[#f4f2f0]",
        "bg-[linear-gradient(180deg,#4b4644,#383432)] shadow-[inset_0_1px_0_rgb(255_255_255/0.09),0_14px_30px_-16px_rgb(0_0_0/0.55)]",
        size === "sm" ? "gap-2 py-1 pr-3 pl-1" : size === "md" ? "gap-3.5 py-2.5 pr-6 pl-2.5" : "gap-4 py-3 pr-8 pl-3",
        className,
      )}
    >
      <span aria-hidden className="relative block shrink-0" style={{ width: "var(--ss)", height: "var(--ss)" }}>
        {/* The glow is its own layer, blurred as an element, so it fades out
            softly in every direction instead of stopping at a square edge. */}
        <svg
          viewBox="0 0 80 80"
          className="absolute inset-0 size-full"
          style={{ transform: "rotate(-90deg)", filter: "blur(calc(var(--ss) * 0.1))", opacity: 0.6 }}
        >
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke="var(--ss-ink)"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength={100}
            data-ss-arc
            strokeDasharray={`${Math.max(0.01, shown)} 100`}
          />
        </svg>
        <svg viewBox="0 0 80 80" className="absolute inset-0 size-full" style={{ transform: "rotate(-90deg)" }} shapeRendering="geometricPrecision">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: "color-mix(in srgb, var(--ss-ink) 78%, #fff)" }} />
              <stop offset="1" style={{ stopColor: "var(--ss-ink)" }} />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="34" fill="none" stroke="rgb(255 255 255 / 0.09)" strokeWidth="9" />
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke={`url(#${gid})`}
            strokeWidth="9"
            strokeLinecap="round"
            pathLength={100}
            data-ss-arc
            strokeDasharray={`${Math.max(0.01, shown)} 100`}
          />
        </svg>
      </span>
      <span className="flex flex-col" aria-hidden={decorative || undefined}>
        <span
          aria-hidden
          data-ss-n
          className="font-medium tracking-[-0.03em] tabular-nums"
          style={{ fontSize: `calc(var(--ss) * 0.5)`, lineHeight: 1 }}
        >
          {shown}
        </span>
        {!decorative && <span className="sr-only">{`${final} out of 100`}</span>}
        {label && size !== "sm" && (
          <span className="mt-1 text-[#bdb5b0]" style={{ fontSize: `max(12px, calc(var(--ss) * 0.2))`, lineHeight: 1.2 }}>
            {label}
          </span>
        )}
      </span>
    </span>
  );
}
