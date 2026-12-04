"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { haptic } from "../utils/phone";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface SwipeAction {
  label: string;
  icon: IconType;
  /** The colour it fills with once the swipe will commit. */
  tone: "brand" | "success" | "warning" | "neutral" | "danger";
  onCommit: () => void;
}

export interface SwipeRowProps {
  /** Revealed by swiping right: the row's positive action. */
  right?: SwipeAction;
  /** Revealed by swiping left: the deferring one. */
  left?: SwipeAction;
  children: ReactNode;
  className?: string;
  /** The moving face. Give it the row's own background: it covers the action. */
  faceClassName?: string;
}

const TONE: Record<SwipeAction["tone"], string> = {
  brand: "bg-action text-action-ink",
  success: "bg-success text-white",
  warning: "bg-warning text-white",
  neutral: "bg-fg-muted text-canvas",
  danger: "bg-danger text-white",
};

/** Travel at which a release commits, as a share of the row's width. */
const COMMIT = 0.38;

/**
 * A row that can be swiped (design/mobile/PLAN.md §4): right for the
 * positive action, left for the deferring one.
 *
 * Touch only. A mouse drag on a desktop selects text as it always has, and
 * every action here must also exist as a visible control or in the row's own
 * menu: a swipe is a shortcut, never the only way (§8). The row follows the
 * finger; past the commit line the action's colour fills in with a tick of
 * haptics, and releasing there commits it. Anywhere short of it the row
 * springs back. A mostly vertical drag is a scroll, and is left alone.
 */
export function SwipeRow({ right, left, children, className, faceClassName }: SwipeRowProps) {
  const row = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const g = useRef<{ x: number; y: number; dx: number; locked: "x" | "y" | null; id: number; armed: boolean } | null>(null);
  const [side, setSide] = useState<"left" | "right" | null>(null);
  const [armed, setArmed] = useState(false);

  if (!right && !left) return <div className={className}>{children}</div>;

  const set = (dx: number) => {
    if (face.current) face.current.style.transform = dx ? `translateX(${dx}px)` : "";
  };
  const springBack = (from: number) => {
    const el = face.current;
    set(0);
    if (!el || typeof el.animate !== "function" || !from) return;
    const spring = getComputedStyle(document.documentElement).getPropertyValue("--hl-spring").trim();
    try {
      el.animate([{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: 420, easing: spring || "ease-out" });
    } catch {
      el.animate([{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: 300, easing: "ease-out" });
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    g.current = { x: e.clientX, y: e.clientY, dx: 0, locked: null, id: e.pointerId, armed: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = g.current;
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.locked = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      if (s.locked === "x") row.current?.setPointerCapture(e.pointerId);
    }
    if (s.locked !== "x") return;
    const action = dx > 0 ? right : left;
    /* No action that way: the row resists, then stops. */
    const travel = action ? dx : Math.sign(dx) * Math.min(24, Math.sqrt(Math.abs(dx)) * 3);
    s.dx = travel;
    set(travel);
    setSide(dx > 0 ? "right" : "left");
    const width = row.current?.offsetWidth ?? 320;
    const nowArmed = Boolean(action) && Math.abs(travel) > width * COMMIT;
    if (nowArmed !== s.armed) {
      s.armed = nowArmed;
      setArmed(nowArmed);
      if (nowArmed) haptic();
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = g.current;
    g.current = null;
    if (!s || e.pointerId !== s.id || s.locked !== "x") return;
    const action = s.dx > 0 ? right : left;
    if (s.armed && action) {
      const el = face.current;
      const width = row.current?.offsetWidth ?? 320;
      const to = Math.sign(s.dx) * (width + 24);
      const done = () => {
        action.onCommit();
        set(0);
        setSide(null);
        setArmed(false);
      };
      if (el && typeof el.animate === "function") {
        const a = el.animate([{ transform: `translateX(${s.dx}px)` }, { transform: `translateX(${to}px)` }], { duration: 200, easing: "ease-in", fill: "forwards" });
        a.onfinish = () => {
          a.cancel();
          done();
        };
      } else done();
      return;
    }
    springBack(s.dx);
    setArmed(false);
  };

  const action = side === "right" ? right : side === "left" ? left : undefined;
  const Icon = action?.icon;

  return (
    <div
      ref={row}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={cn("relative touch-pan-y overflow-hidden", className)}
    >
      {action && Icon && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center px-6 transition-colors duration-150",
            side === "right" ? "justify-start" : "justify-end",
            armed ? TONE[action.tone] : "bg-surface-active text-fg-secondary",
          )}
        >
          <span className={cn("flex flex-col items-center gap-1 text-caption font-medium transition-transform duration-200", armed && "scale-110")}>
            <Icon className="size-5" strokeWidth={1.9} />
            {action.label}
          </span>
        </div>
      )}
      <div ref={face} className={cn("relative", faceClassName ?? "bg-canvas")}>
        {children}
      </div>
    </div>
  );
}
