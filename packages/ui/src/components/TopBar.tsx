"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Menu, Search } from "lucide-react";
import { cn, cnOverride } from "../utils/cn";
import { useShortcutLabel } from "../utils/shortcut";

/**
 * How wide the bar's left block is from `lg`, where the sidebar is in flow.
 *
 *  · `panel` — the rail and the panel are showing: the block is exactly the
 *    sidebar's width (316), and its right border continues the sidebar's.
 *  · `rail` — the person has hidden the panel: the rail's width (76).
 *  · `auto` — the section has no panel (Home): the block takes the width of
 *    what is in it, so the workspace name is never hidden on the one page
 *    everyone lands on.
 *
 * The block was a fixed 240px, while the sidebar was 316 or 76, so the
 * search field never started where the page did (audit B-1).
 */
export type TopBarSide = "panel" | "rail" | "auto";

export interface TopBarProps {
  /** The workspace switcher. Over the sidebar. */
  start?: ReactNode;
  /** Where you are: the location trail. Starts on the page gutter. */
  location?: ReactNode;
  /** The command bar's trigger, {@link TopBarSearch}. Centred over the content. */
  command?: ReactNode;
  /** The fixed right-hand cluster, ending with the account menu. */
  end?: ReactNode;
  /** See {@link TopBarSide}. Defaults to `auto`. */
  side?: TopBarSide;
  /**
   * Opens the off-canvas nav. The hamburger renders below `lg` only — at
   * that width the Sidebar is a drawer, so this is the sole way to reach
   * navigation and must not be omitted by the app shell.
   */
  onMenuClick?: () => void;
  className?: string;
}

/* Width and border from `lg`.

   With the panel showing, the block is the sidebar's width, so the
   location starts where the page does.
   The floating bar starts 8px in, where the rail does, so the width is 8px
   short of the sidebar's: the block still ends where the sidebar does.

   Otherwise it is as wide as what is in it, and never narrower. It was the
   rail's 60px with the panel hidden, and the workspace mark, the project
   and their switchers do not fit in 60px: they were cut off at both ends
   (owner, 19 Dec 2026). Nothing in the bar is ever clipped to line up with
   something below it. */
const SIDE: Record<TopBarSide, string> = {
  panel:
    /* No divider: the width alone lines the location up with the page
       (owner, 19 Dec 2026: "don't use the lines in between"). */
    "lg:w-[calc(var(--hl-sidebar-rail)_+_var(--hl-sidebar-panel)_-_0.5rem)] lg:pl-5",
  rail: "lg:pl-5",
  auto: "lg:pl-5",
};

/**
 * The global bar: the same on every in-app page, 48px tall at every width.
 *
 * Four slots on a grid rather than a prop bag, so what is in the bar is the
 * app's business and where it sits is this component's. The grid's second
 * and fourth columns share the free space, which centres the command field
 * over the content column and keeps it still however long the location
 * trail grows. Below `md` the right side packs to the end instead.
 */
export function TopBar({
  start,
  location,
  command,
  end,
  side = "auto",
  onMenuClick,
  className,
}: TopBarProps) {
  return (
    <header
      /* Menus opened from here drop to the deck's top line (Menu.tsx). */
      data-hl-topbar=""
      className={cn(
        "grid h-(--hl-topbar-h) shrink-0 items-center border-b border-line-subtle bg-toolbar",
        /* From lg a floating bar: a sheet like the rail and the panel below
           it, 8px off the window's edges, no hairline (owner, 19 Dec 2026). */
        "lg:mx-2 lg:mt-2 lg:overflow-hidden lg:rounded-lg lg:border-b-0 lg:bg-slab lg:shadow-slab",
        "grid-cols-[auto_minmax(0,1fr)_auto_auto] md:grid-cols-[auto_minmax(0,1fr)_auto_minmax(max-content,1fr)]",
        className,
      )}
    >
      <div
        data-side={side}
        className={cn(
          "flex h-full min-w-0 items-center gap-1 pl-2 sm:pl-3",
          /* The panel's own width animation, mirrored, so the bar and the
             sidebar move as one. To and from `auto` it snaps: `auto` is not
             a length. */
          "lg:transition-[width] lg:duration-(--hl-duration-base) lg:ease-out-hl motion-reduce:transition-none",
          SIDE[side],
        )}
      >
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="hl-focusable flex size-8 shrink-0 items-center justify-center rounded-md text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-toolbar-hover hover:text-fg lg:hidden"
          >
            <Menu className="size-4" strokeWidth={1.75} />
          </button>
        )}
        {start}
      </div>

      <div className="flex min-w-0 items-center px-(--hl-gutter)">{location}</div>

      <div className="flex min-w-0 items-center justify-end md:justify-center">{command}</div>

      <div className="flex items-center justify-end gap-2 pr-2 pl-2 sm:pr-3 lg:pr-4">{end}</div>
    </header>
  );
}

/**
 * The command bar's trigger: "Search or jump to…" with ⌘K.
 *
 * Collapses to a 32px icon button below `md`; the labelled field cannot
 * share a phone's width with the workspace and the controls. Its width is
 * a third of the window between 240 and 520px.
 */
export function TopBarSearch({
  onClick,
  shortcut,
}: {
  onClick: () => void;
  /** Overrides the platform's ⌘K / Ctrl K label. */
  shortcut?: string;
}) {
  const platformShortcut = useShortcutLabel();
  const kbd = shortcut ?? platformShortcut;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search or jump to"
      aria-haspopup="dialog"
      aria-keyshortcuts="Meta+K Control+K"
      className="hl-focusable flex size-8 shrink-0 items-center justify-center gap-2.5 rounded-md border border-transparent bg-toolbar-well text-ui text-fg-muted transition-colors duration-(--hl-duration-fast) ease-out-hl hover:border-line hover:bg-toolbar-hover hover:text-fg-secondary max-md:size-7 max-md:rounded-tile max-md:bg-transparent max-md:hover:border-transparent max-md:hover:bg-nav-hover max-md:pointer-coarse:size-8 md:w-[clamp(15rem,34vw,32.5rem)] md:justify-start md:px-3"
    >
      <Search className="size-4 shrink-0 text-fg" strokeWidth={1.75} />
      <span className="hidden flex-1 truncate text-left md:inline">Search or jump to…</span>
      {kbd && (
        <kbd className="hidden shrink-0 rounded-sm bg-canvas px-1.5 py-0.5 font-mono text-micro font-normal text-fg-muted md:inline">
          {kbd}
        </kbd>
      )}
    </button>
  );
}

/**
 * The same command trigger, set as the reference's panel search: a
 * pressed-in well the width of the panel, with the shortcut on a raised
 * key chip.
 */
export function SidebarSearch({ onClick, shortcut }: { onClick: () => void; shortcut?: string }) {
  const platformShortcut = useShortcutLabel();
  const kbd = shortcut ?? platformShortcut;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search or jump to"
      aria-haspopup="dialog"
      aria-keyshortcuts="Meta+K Control+K"
      className="hl-focusable flex h-10 w-full items-center gap-2.5 rounded-control bg-well px-3 text-ui text-fg-muted shadow-inset transition-colors duration-(--hl-duration-fast) ease-out-hl hover:text-fg-secondary"
    >
      <Search className="size-4 shrink-0" strokeWidth={1.75} />
      <span className="flex-1 truncate text-left">Search</span>
      {kbd && (
        <kbd className="shrink-0 rounded-md bg-raised px-1.5 py-0.5 font-mono text-micro font-normal text-fg-muted shadow-raised">
          {kbd}
        </kbd>
      )}
    </button>
  );
}

/** "Dana Whitfield" → "DW", "dana@acme.com" → "DA", "Demo workspace" → "DW". */
function toInitials(name: string): string {
  const words = name.split(/[\s@._-]+/).filter(Boolean);
  const letters =
    words.length >= 2 && !name.includes("@")
      ? words[0]![0]! + words[1]![0]!
      : name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2);
  return letters.toUpperCase();
}

/**
 * A picture this component will draw: an https URL, or an uploaded JPEG data
 * URL. The app checks the same rule before storing (migration 0072); it is
 * repeated here so a value that got past it still never reaches `<img>`.
 */
export function isAvatarSrc(src: string | null | undefined): src is string {
  if (!src) return false;
  if (src.startsWith("data:image/jpeg;base64,")) return src.length <= 48_000;
  return /^https:\/\//.test(src) && src.length <= 2048;
}

export function Avatar({
  initials,
  src,
  className,
}: {
  initials: string;
  /** The person's picture (V-18). Initials when absent, unsafe, or failing to load. */
  src?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  /* A new picture gets its own chance to load. */
  useEffect(() => setFailed(false), [src]);
  const shows = isAvatarSrc(src) && !failed;
  return (
    <div
      className={cnOverride(
        "flex size-7 items-center justify-center overflow-hidden rounded-control bg-ai-surface text-micro font-semibold text-ai-text",
        className,
      )}
    >
      {shows ? (
        /* Decorative: whoever renders an avatar names the person beside it
           or on the control around it. `next/image` is not available in
           this framework-free kit, and the picture is 256px at most. */
        <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        toInitials(initials)
      )}
    </div>
  );
}
