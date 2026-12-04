"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { haptic } from "../utils/phone";
import { Sheet, SheetRow } from "./Sheet";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

/**
 * Something a row can do, offered three ways on a phone (design/mobile/PLAN.md
 * §12): in the long-press sheet always, and as the left or right swipe when
 * `swipe` says so. Every one must also exist as a visible control somewhere on
 * the page: a gesture is a shortcut, never the only way (PLAN §8).
 */
export interface RowAction {
  label: string;
  icon: IconType;
  /** The colour a swipe fills with once it will commit; danger reads red in the sheet. */
  tone?: "brand" | "success" | "warning" | "neutral" | "danger";
  onSelect: () => void;
  /** Swiping right (the positive action) or left (the deferring one) commits it. */
  swipe?: "left" | "right";
  /** Shown but not selectable, with this reason as its note. */
  disabledReason?: string;
}

export const ROW_ACTION_TONE: Record<NonNullable<RowAction["tone"]>, string> = {
  brand: "bg-action text-action-ink",
  success: "bg-success text-white",
  warning: "bg-warning text-white",
  neutral: "bg-fg-muted text-canvas",
  danger: "bg-danger text-white",
};

/** Travel at which a release commits, as a share of the row's width. */
const COMMIT = 0.38;
/** How long a still finger must rest before the row's sheet opens. */
const LONG_PRESS_MS = 480;
/** Movement that turns a press into a scroll or a swipe. */
const SLOP = 8;

/**
 * Touch gestures for one row: long-press opens its sheet, a horizontal drag
 * swipes it. Writes the drag distance to `--hl-swipe` on the row so its
 * cells can follow (and a rail behind them can show the action), and says
 * which side is showing so the caller can draw that rail.
 *
 * Mouse and pen are left alone: a desktop drag selects text as it always has,
 * and a right-click is the browser's.
 */
export function useRowGestures({
  actions,
  onMenu,
  enabled = true,
}: {
  actions: RowAction[];
  onMenu?: () => void;
  enabled?: boolean;
}) {
  const right = actions.find((a) => a.swipe === "right" && !a.disabledReason);
  const left = actions.find((a) => a.swipe === "left" && !a.disabledReason);
  const g = useRef<{
    x: number;
    y: number;
    dx: number;
    id: number;
    lock: "x" | "y" | null;
    armed: boolean;
    timer: number;
    el: HTMLElement;
  } | null>(null);
  const swallowClick = useRef(false);
  const [side, setSide] = useState<"left" | "right" | null>(null);
  const [armed, setArmed] = useState(false);

  const setOffset = (el: HTMLElement, dx: number, animate: boolean) => {
    el.style.setProperty("--hl-swipe-ease", animate ? "translate 320ms var(--hl-spring, ease-out)" : "none");
    el.style.setProperty("--hl-swipe", `${dx}px`);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || e.pointerType !== "touch") return;
    if ((e.target as HTMLElement).closest("input, select, textarea, [data-no-row-gesture]")) return;
    const el = e.currentTarget;
    const timer = window.setTimeout(() => {
      const s = g.current;
      if (!s || s.lock) return;
      haptic();
      swallowClick.current = true;
      g.current = null;
      onMenu?.();
    }, LONG_PRESS_MS);
    g.current = { x: e.clientX, y: e.clientY, dx: 0, id: e.pointerId, lock: null, armed: false, timer, el };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = g.current;
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.lock) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      window.clearTimeout(s.timer);
      /* A swipe only where the row draws its rail (the phone layout), and
         only toward a side that has an action. Anything else is a scroll. */
      const phone = getComputedStyle(s.el).display !== "table-row" && window.matchMedia("(max-width: 1023.98px)").matches;
      s.lock = phone && Math.abs(dx) > Math.abs(dy) * 1.2 && ((dx > 0 && right) || (dx < 0 && left)) ? "x" : "y";
      if (s.lock === "y") {
        g.current = null;
        return;
      }
      s.el.setPointerCapture?.(e.pointerId);
    }
    const allowed = (dx > 0 && right) || (dx < 0 && left) ? dx : dx / 6;
    s.dx = allowed;
    setOffset(s.el, allowed, false);
    const nextSide = allowed > 0 ? "right" : allowed < 0 ? "left" : null;
    setSide(nextSide);
    const width = s.el.getBoundingClientRect().width;
    const isArmed = Math.abs(allowed) > width * COMMIT && Boolean(nextSide === "right" ? right : left);
    if (isArmed !== s.armed) {
      s.armed = isArmed;
      setArmed(isArmed);
      if (isArmed) haptic();
    }
  };

  const end = (e: React.PointerEvent<HTMLElement>) => {
    const s = g.current;
    g.current = null;
    if (!s || e.pointerId !== s.id) return;
    window.clearTimeout(s.timer);
    if (s.lock !== "x") return;
    swallowClick.current = true;
    const commit = s.armed ? (s.dx > 0 ? right : left) : undefined;
    setOffset(s.el, 0, true);
    setArmed(false);
    window.setTimeout(() => setSide(null), 320);
    commit?.onSelect();
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  /* Android fires its own context menu on a long press; the row's sheet is that menu. */
  const onContextMenu = (e: React.MouseEvent) => {
    if (enabled && onMenu && (e.nativeEvent as PointerEvent).pointerType === "touch") e.preventDefault();
  };

  return {
    handlers: enabled
      ? { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end, onClickCapture, onContextMenu }
      : {},
    side,
    armed,
    shown: side === "right" ? right : side === "left" ? left : undefined,
  };
}

/**
 * The rail behind a swiping item: the action's icon and label on the strip
 * the item has uncovered, in the action's colour once release commits.
 */
export function SwipeRail({
  side,
  armed,
  shown,
  className,
}: {
  side: "left" | "right" | null;
  armed: boolean;
  shown: RowAction | undefined;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-rail=""
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 flex items-center px-5 text-ui font-medium transition-colors duration-(--hl-duration-fast)",
        side === "left"
          ? "justify-end [clip-path:inset(0_0_0_calc(100%+var(--hl-swipe,0px)))]"
          : "justify-start [clip-path:inset(0_calc(100%-var(--hl-swipe,0px))_0_0)]",
        shown && armed ? ROW_ACTION_TONE[shown.tone ?? "brand"] : "bg-well text-fg-muted",
        !side && "invisible",
        className,
      )}
    >
      {shown && (
        <span className="flex items-center gap-2">
          <shown.icon className="size-4" strokeWidth={1.75} />
          {shown.label}
        </span>
      )}
    </div>
  );
}

/**
 * Any list item with the phone's row gestures (a card, a list row): swipe it
 * for its `swipe` actions, long-press it for all of them in a sheet. Only
 * below `lg`; on a larger screen it is a plain wrapper.
 */
export function GestureItem({
  actions,
  title,
  children,
  className,
}: {
  actions: RowAction[];
  /** The sheet's title: the item's name. */
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const [menu, setMenu] = useState(false);
  const { handlers, side, armed, shown } = useRowGestures({ actions, onMenu: () => setMenu(true) });
  return (
    <div
      {...handlers}
      className={cn(
        "relative isolate max-lg:touch-pan-y max-lg:[-webkit-touch-callout:none]",
        "[&>:not([data-rail])]:translate-x-(--hl-swipe,0px) [&>:not([data-rail])]:[transition:var(--hl-swipe-ease,none)]",
        className,
      )}
    >
      {children}
      <SwipeRail side={side} armed={armed} shown={shown} className="rounded-(--hl-radius-card) lg:hidden" />
      <Sheet open={menu} onClose={() => setMenu(false)} title={title}>
        {actions.map((action) => (
          <SheetRow
            key={action.label}
            icon={action.icon}
            label={action.label}
            note={action.disabledReason}
            tone={action.tone === "danger" ? "danger" : "default"}
            disabled={Boolean(action.disabledReason)}
            onClick={() => {
              setMenu(false);
              action.onSelect();
            }}
          />
        ))}
      </Sheet>
    </div>
  );
}
