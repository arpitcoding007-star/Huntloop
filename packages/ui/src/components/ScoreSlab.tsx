"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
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
  /** The ring's colour. Default: Huntloop's blue. */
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

/* The ring and the number inside it come from one number, so a size can
   never be half-scaled. */
const RING: Record<ScoreSlabSize, number> = { sm: 42, md: 64, lg: 88 };
/** The ring is round, so its trigger's focus ring is too. */
export const SCORE_SLAB_RADIUS: Record<ScoreSlabSize, string> = { sm: "rounded-full", md: "rounded-full", lg: "rounded-full" };

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * The score as a loop: Huntloop's own mark, closing as the match gets better,
 * with the number inside. One blue whatever the score: how full the loop is
 * says how good, and the panel beside it says so in words.
 *
 * Server markup is the finished slab, so with no script, or with reduced
 * motion, nothing ever animates and nothing is missing. With motion, once it
 * is on screen the ring draws and the number counts from 0 to the score in
 * 1.2s, on the same clock, so they never disagree.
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
  const ink = color ?? "var(--hl-brand-vivid)";
  const style = {
    "--ss": `${px}px`,
    "--ss-ink": ink,
  } as CSSProperties;

  return (
    <span
      ref={ref}
      style={style}
      className={cn("inline-flex shrink-0 flex-col items-center gap-1 rounded-full text-(--hl-score-slab-ink)", className)}
    >
      <span className="relative grid shrink-0 place-items-center" style={{ width: "var(--ss)", height: "var(--ss)" }}>
        <svg aria-hidden viewBox="0 0 80 80" className="absolute inset-0 size-full -rotate-90" shapeRendering="geometricPrecision">
          <circle cx="40" cy="40" r="35.5" fill="none" stroke="var(--hl-score-slab-track)" strokeWidth="7.4" />
          <circle
            cx="40"
            cy="40"
            r="35.5"
            fill="none"
            stroke="var(--ss-ink)"
            strokeWidth="7.4"
            strokeLinecap="round"
            pathLength={100}
            data-ss-arc
            strokeDasharray={`${Math.max(0.01, shown)} 100`}
          />
        </svg>
        <span
          aria-hidden
          data-ss-n
          className="relative font-semibold tracking-[-0.03em] tabular-nums"
          style={{ fontSize: size === "sm" ? "calc(var(--ss) * 0.34)" : "calc(var(--ss) * 0.32)", lineHeight: 1 }}
        >
          {shown}
        </span>
      </span>
      {!decorative && <span className="sr-only">{`${final} out of 100`}</span>}
      {label && size !== "sm" && (
        <span aria-hidden={decorative || undefined} className="text-micro leading-tight text-(--hl-score-slab-label)">
          {label}
        </span>
      )}
    </span>
  );
}
