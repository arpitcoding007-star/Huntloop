"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";
import { useLiquidThumb } from "../utils/liquid";
import { haptic } from "../utils/phone";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface DockTab {
  key: string;
  label: string;
  icon: IconType;
  /** A destination. Otherwise `onSelect` (the Menu tab opens a sheet). */
  href?: string;
  onSelect?: () => void;
  /** A count that wants attention. Absent, not zero, when there is none. */
  count?: number | null;
  /** True when this tab opens something rather than going somewhere. */
  opensDialog?: boolean;
}

export interface DockAction {
  /** Said under the key and, with `description`, to a screen reader. */
  label: string;
  icon: IconType;
  /** The full name for assistive tech: "Draft outreach to Alphio AI". */
  description?: string;
  href?: string;
  onPress?: () => void;
}

export interface DockProps {
  tabs: [DockTab, DockTab, DockTab, DockTab];
  /** The tab that is lit. None lights for a page outside the four. */
  activeKey?: string;
  action: DockAction;
  /** Long-press or swipe up on the action key: everything you can make. */
  onActionMenu?: () => void;
  /** Slid away: scrolling down, keyboard up, or a screen's own bar in its place. */
  hidden?: boolean;
  linkComponent?: LinkComponent;
  /** Accessible name. */
  label?: string;
  className?: string;
}

const LONG_PRESS_MS = 450;

/**
 * The floating dock (design/mobile/PLAN.md §3.2): four tabs and the
 * contextual action key between them, floating above the home indicator.
 *
 * Its shape is the owner's reference (6 Dec): a notch rises behind the
 * action key so the key sits in the bar rather than on it, and a blue line
 * glows along the bottom edge under the key. The lit tab is blue. Its
 * material is the desktop rail's solid slab, following the theme: a cool grey a
 * step darker than the white cards in light mode (so it never reads as one
 * more card), near-black with a light one in dark mode
 * (tokens.css, [data-hl-dock]). The bar is drawn in three
 * pieces that share that material: the two sides stretch, the notch keeps
 * its shape (an SVG mask, with its outline drawn on top).
 *
 * A rounded rectangle, never a capsule (owner, 6 Dec). The action key re-pops
 * whenever what it does changes, so the change is noticed. It hides by
 * sliding down; it never fades over content.
 */
export function Dock({ tabs, activeKey, action, onActionMenu, hidden, linkComponent: Link = Anchor, label = "Main sections", className }: DockProps) {
  const [a, b, c, d] = tabs;
  /* The thumb leaves on the tap, not when the next page arrives: a tapped
     tab lights at once and the route catches up (cleared when it does). */
  const [pending, setPending] = useState<{ key: string; from: string | undefined } | null>(null);
  const lit = pending && pending.from === activeKey ? pending.key : activeKey;
  const rowRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  useLiquidThumb(rowRef, thumbRef, "x", lit);
  const press = (t: DockTab) => () => t.href && t.key !== activeKey && setPending({ key: t.key, from: activeKey });

  return (
    <nav
      aria-label={label}
      data-hl-dock=""
      data-hidden={hidden ? "" : undefined}
      className={cn(
        /* Clearly inside the cards' edges (12px in from the gutter), so it
           reads as a floating island; edges that nearly match look like a
           misalignment. */
        "fixed inset-x-[calc(var(--hl-gutter)+12px)] bottom-[calc(var(--hl-dock-gap)+var(--hl-safe-bottom))] z-(--hl-z-dock) mx-auto max-w-[560px]",
        "transition-[transform,opacity] duration-(--hl-duration-spring) ease-(--hl-spring) motion-reduce:transition-opacity",
        "data-hidden:pointer-events-none data-hidden:translate-y-[calc(100%+var(--hl-dock-gap)+var(--hl-safe-bottom)+8px)] motion-reduce:data-hidden:opacity-0",
        "print:hidden",
        className,
      )}
    >
      <div className="relative h-[calc(var(--hl-dock-h)+var(--hl-dock-notch))]">
        {/* The shadow, on its own: a filter or shadow on the glass itself
            would cut the blur off from the page behind it. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-1 bottom-0 h-(--hl-dock-h) rounded-(--hl-dock-radius) shadow-(--hl-dock-shadow)" />
        <div aria-hidden className="pointer-events-none absolute inset-0 flex">
          <div className="hl-dock-slab mt-(--hl-dock-notch) min-w-0 flex-1 rounded-l-(--hl-dock-radius) border border-r-0 border-(--hl-dock-line)" />
          <div className="hl-dock-slab hl-dock-notch relative w-36 shrink-0">
            <svg viewBox="0 0 144 70" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none">
              <path d="M0 14.5C15 14.5 20 2.5 38 2.5H106C124 2.5 129 14.5 144 14.5M0 69.5H144" stroke="var(--hl-dock-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className="hl-dock-slab mt-(--hl-dock-notch) min-w-0 flex-1 rounded-r-(--hl-dock-radius) border border-l-0 border-(--hl-dock-line)" />
        </div>
        {/* The key's light on the bar's bottom edge. */}
        <span aria-hidden className="pointer-events-none absolute -bottom-2 left-1/2 h-4 w-40 -translate-x-1/2 rounded-full bg-(--hl-dock-key) opacity-(--hl-dock-glow) blur-xl" />
        <span aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-px w-[56%] -translate-x-1/2 bg-[linear-gradient(90deg,transparent,var(--hl-dock-key),transparent)]" />
        <div ref={rowRef} className="absolute inset-x-0 bottom-0 grid h-(--hl-dock-h) grid-cols-5 items-center px-1">
        {/* The lit tab's chip, one for all four: it flows from tab to tab. */}
        <span
          ref={thumbRef}
          aria-hidden
          data-axis="x"
          className="hl-liquid rounded-(--hl-dock-chip-radius) bg-[color-mix(in_oklab,var(--hl-dock-key)_16%,transparent)] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
        />
        <Tab tab={a} active={lit === a.key} Link={Link} onPress={press(a)} />
        <Tab tab={b} active={lit === b.key} Link={Link} onPress={press(b)} />
        <ActionKey action={action} onMenu={onActionMenu} Link={Link} />
        <Tab tab={c} active={lit === c.key} Link={Link} onPress={press(c)} />
        <Tab tab={d} active={lit === d.key} Link={Link} onPress={press(d)} />
        </div>
      </div>
    </nav>
  );
}

function Tab({ tab, active, Link, onPress }: { tab: DockTab; active: boolean; Link: LinkComponent; onPress?: () => void }) {
  const Icon = tab.icon;
  const count = tab.count ?? 0;
  const body = (
    <>
      <span className="relative">
        <Icon className="size-5" strokeWidth={active ? 2 : 1.6} />
        {count > 0 && (
          <span
            key={count}
            className="hl-badge-pop absolute -top-2 left-3.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-(--hl-dock-key) px-1 text-micro leading-none font-semibold text-white shadow-[0_2px_8px_-2px_var(--hl-dock-key)]"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      <span className="text-micro leading-none font-medium">{tab.label}</span>
    </>
  );
  const cls = cn(
    "hl-focusable hl-press relative z-(--hl-z-raised) flex h-12 flex-col items-center justify-center gap-0.5 rounded-(--hl-dock-chip-radius)",
    active ? "bg-[color-mix(in_oklab,var(--hl-dock-key)_16%,transparent)] text-brand-text" : "text-fg-muted active:text-fg",
  );
  const a11y = count > 0 ? `${tab.label}, ${count} waiting` : tab.label;
  if (tab.href) {
    return (
      <Link href={tab.href} onClick={onPress} data-liquid-on={active ? "" : undefined} data-active={active ? "true" : undefined} aria-current={active ? "page" : undefined} aria-label={a11y} className={cls}>
        {body}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={tab.onSelect}
      data-liquid-on={active ? "" : undefined}
      data-active={active ? "true" : undefined}
      aria-haspopup={tab.opensDialog ? "dialog" : undefined}
      aria-label={a11y}
      className={cls}
    >
      {body}
    </button>
  );
}

/**
 * The key in the middle. A tap does the screen's main job; holding it, or
 * swiping up from it, opens everything else you can make (`onMenu`).
 */
function ActionKey({ action, onMenu, Link }: { action: DockAction; onMenu?: () => void; Link: LinkComponent }) {
  const Icon = action.icon;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef<{ y: number } | null>(null);
  const held = useRef(false);

  const openMenu = () => {
    held.current = true;
    haptic(12);
    onMenu?.();
  };
  const pointer = onMenu
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          held.current = false;
          start.current = { y: e.clientY };
          clearTimeout(timer.current);
          timer.current = setTimeout(openMenu, LONG_PRESS_MS);
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (!start.current || held.current) return;
          if (start.current.y - e.clientY > 28) {
            clearTimeout(timer.current);
            openMenu();
          } else if (Math.abs(start.current.y - e.clientY) > 10) clearTimeout(timer.current);
        },
        onPointerUp: () => {
          clearTimeout(timer.current);
          start.current = null;
        },
        onPointerCancel: () => {
          clearTimeout(timer.current);
          start.current = null;
        },
        onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
        /* A long press already did its thing: swallow the click after it. */
        onClickCapture: (e: React.MouseEvent) => {
          if (held.current) {
            e.preventDefault();
            e.stopPropagation();
            held.current = false;
          }
        },
      }
    : {};

  const face = (
    <>
      <span
        key={action.label}
        className="hl-dock-key flex size-[46px] items-center justify-center rounded-callout bg-(--hl-dock-key) bg-[linear-gradient(180deg,rgb(255_255_255/0.22),transparent_60%)] text-white shadow-(--hl-dock-key-shadow) [--hl-ai-grad-from:#ffffff] [--hl-ai-grad-to:#ddd6fe]"
      >
        <Icon className="size-[22px]" strokeWidth={1.9} />
      </span>
      <span key={`l-${action.label}`} className="hl-enter-fade max-w-full truncate px-0.5 text-micro leading-none font-semibold text-fg">
        {action.label}
      </span>
    </>
  );
  const cls = "hl-focusable hl-press relative -mt-2 flex select-none flex-col items-center gap-1 rounded-callout [-webkit-touch-callout:none]";
  const name = action.description ?? action.label;
  const described = onMenu ? "Hold for everything you can create" : undefined;
  if (action.href) {
    return (
      <Link href={action.href} aria-label={name} title={described} className={cls} {...pointer}>
        {face}
      </Link>
    );
  }
  return (
    <button type="button" onClick={action.onPress} aria-label={name} title={described} className={cls} {...pointer}>
      {face}
    </button>
  );
}

/** Space at the end of a scroller so its last row clears the dock. */
export function DockSpacer({ className }: { className?: string }): ReactNode {
  return <div aria-hidden className={cn("h-(--hl-dock-space) shrink-0 lg:hidden", className)} />;
}
