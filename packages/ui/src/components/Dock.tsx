"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useLiquidThumb } from "../utils/liquid";
import { Anchor, type LinkComponent } from "../utils/link";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface DockTab {
  key: string;
  label: string;
  icon: IconType;
  /** A destination. Omit for a tab that opens something (More). */
  href?: string;
  onSelect?: () => void;
  /** Announced as a dialog trigger. */
  opensDialog?: boolean;
  /** Waiting for the person. */
  count?: number | null;
}

export interface DockProps {
  /** Three to five. */
  tabs: readonly DockTab[];
  /** The tab that is lit. None lights for a page outside them. */
  activeKey?: string;
  /** Slid away: scrolling down, keyboard up, or a screen's own bar in its place. */
  hidden?: boolean;
  linkComponent?: LinkComponent;
  /** Accessible name. */
  label?: string;
  className?: string;
}

/**
 * The phone's tab bar: one capsule of glass over the page, each tab an icon
 * and its name, the current one on a soft blue capsule that glides between
 * them. It hides by sliding down as you read, and never fades over content.
 */
export function Dock({ tabs, activeKey, hidden, linkComponent: Link = Anchor, label = "Main sections", className }: DockProps) {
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
        "fixed inset-x-(--hl-gutter) bottom-[calc(var(--hl-dock-gap)+var(--hl-safe-bottom))] z-(--hl-z-dock) mx-auto max-w-[560px]",
        "transition-[transform,opacity] duration-(--hl-duration-spring) ease-(--hl-spring) motion-reduce:transition-opacity",
        "data-hidden:pointer-events-none data-hidden:translate-y-[calc(100%+var(--hl-dock-gap)+var(--hl-safe-bottom)+8px)] motion-reduce:data-hidden:opacity-0",
        "print:hidden",
        className,
      )}
    >
      <div
        ref={rowRef}
        /* Equal tabs; on the narrowest phones each takes the room its name needs. */
        className="hl-glass relative grid h-(--hl-dock-h) items-center rounded-full px-1 max-[359px]:flex"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        <span ref={thumbRef} aria-hidden data-axis="x" className="hl-liquid rounded-full bg-brand-surface" />
        {tabs.map((t) => (
          <Tab key={t.key} tab={t} active={lit === t.key} Link={Link} onPress={press(t)} />
        ))}
      </div>
    </nav>
  );
}

function Tab({ tab, active, Link, onPress }: { tab: DockTab; active: boolean; Link: LinkComponent; onPress?: () => void }) {
  const Icon = tab.icon;
  const count = tab.count ?? 0;
  const body = (
    <>
      <Icon aria-hidden className="size-[23px]" strokeWidth={1.9} />
      <span aria-hidden className="max-w-full truncate text-micro leading-none font-semibold tracking-[-0.01em]">
        {tab.label}
      </span>
    </>
  );
  const cls = cn(
    "hl-focusable hl-press relative z-(--hl-z-raised) flex h-[54px] min-w-0 flex-col max-[359px]:flex-auto items-center justify-center gap-[5px] rounded-full transition-colors duration-(--hl-duration-fast)",
    active ? "bg-brand-surface text-brand-text" : "text-fg-secondary active:text-fg",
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

/** Space at the end of a scroller so its last row clears the tab bar. */
export function DockSpacer({ className }: { className?: string }): ReactNode {
  return <div aria-hidden className={cn("h-(--hl-dock-space) shrink-0 lg:hidden", className)} />;
}
