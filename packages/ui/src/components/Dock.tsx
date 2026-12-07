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
  /** The key's name; with `description`, what a screen reader says. */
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
 * The floating dock (design/mobile/PLAN.md §3.2): four tabs in a capsule of
 * smoked glass, and beside it, on its own, the round action key.
 *
 * Its shape is the owner's reference (8 Dec): icons only (their names go to
 * assistive tech), the lit tab's icon in the signature blue over a faint
 * capsule that slides from tab to tab, the key a circle of the same glass with the assistant's star turning
 * through its gradient (`hl-ai-flow`). No separators.
 * The glass is the dark one in both themes (owner, 8 Dec): it stands off any
 * page, light or dark. Its tokens are in tokens.css, `[data-hl-dock]`.
 *
 * The action key re-pops whenever what it does changes, so the change is
 * noticed. The dock hides by sliding down; it never fades over content.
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
      <div className="flex h-(--hl-dock-h) items-center gap-2.5">
        <div ref={rowRef} className="hl-dock-glass hl-dock-rim relative grid h-full min-w-0 flex-1 grid-cols-4 items-center rounded-full px-1.5">
          {/* The lit tab's capsule, one for all four: it flows from tab to tab. */}
          <span ref={thumbRef} aria-hidden data-axis="x" className="hl-liquid rounded-full bg-(--hl-dock-chip)" />
          <Tab tab={a} active={lit === a.key} Link={Link} onPress={press(a)} />
          <Tab tab={b} active={lit === b.key} Link={Link} onPress={press(b)} />
          <Tab tab={c} active={lit === c.key} Link={Link} onPress={press(c)} />
          <Tab tab={d} active={lit === d.key} Link={Link} onPress={press(d)} />
        </div>
        <ActionKey action={action} onMenu={onActionMenu} Link={Link} />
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
        <Icon className="size-6" strokeWidth={active ? 1.9 : 1.6} />
        {count > 0 && (
          <span
            key={count}
            className="hl-badge-pop absolute -top-2 left-3.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-(--hl-dock-key) px-1 text-micro leading-none font-semibold text-white"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
    </>
  );
  const cls = cn(
    "hl-focusable hl-press relative z-(--hl-z-raised) flex h-12 items-center justify-center rounded-full transition-colors duration-(--hl-duration-fast)",
    active ? "bg-(--hl-dock-chip) text-(--hl-smoke-lit)" : "text-(--hl-dock-ink) active:text-(--hl-dock-ink-on)",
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
 * The round key beside the bar. A tap does the screen's main job; holding it, or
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
    <span key={action.label} className="hl-dock-key flex">
      <Icon className="hl-ai-flow size-6" strokeWidth={1.8} />
    </span>
  );
  const cls =
    "hl-dock-glass hl-dock-rim hl-focusable hl-press flex size-(--hl-dock-h) shrink-0 select-none items-center justify-center rounded-full text-(--hl-dock-ink-on) [-webkit-touch-callout:none]";
  const name = action.description ?? action.label;
  const described = onMenu ? "Hold for everything you can create" : undefined;
  if (action.href) {
    return (
      <Link href={action.href} aria-label={name} title={described ?? name} className={cls} {...pointer}>
        {face}
      </Link>
    );
  }
  return (
    <button type="button" onClick={action.onPress} aria-label={name} title={described ?? name} className={cls} {...pointer}>
      {face}
    </button>
  );
}

/** Space at the end of a scroller so its last row clears the dock. */
export function DockSpacer({ className }: { className?: string }): ReactNode {
  return <div aria-hidden className={cn("h-(--hl-dock-space) shrink-0 lg:hidden", className)} />;
}
