"use client";

import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { cn } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";
import { isPhone } from "../utils/phone";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

export interface MenuChoice {
  value: string;
  label: string;
  icon: IconType;
}

export interface MenuItem {
  label: string;
  icon?: IconType;
  /** A destination. Renders an anchor — mutually exclusive with `onSelect`. */
  href?: string;
  /** Opens `href` in a new tab. For destinations outside the product. */
  external?: boolean;
  onSelect?: () => void;
  /** Right-aligned secondary text — a keyboard shortcut, usually. */
  hint?: string;
  /** Destructive actions are the last item and the only coloured one. */
  tone?: "default" | "danger";
  disabled?: boolean;
  /** Draws a rule above this item. For separating a group, not decoration. */
  separated?: boolean;
  /**
   * Renders the row as an inline, icon-only single choice — the label on
   * the left, one `menuitemradio` per choice on the right. For a setting
   * with two to four options that is changed from the menu itself (theme),
   * where a submenu would be a second menu to open for one click.
   */
  choices?: {
    options: MenuChoice[];
    value: string | null;
    onChange: (value: string) => void;
  };
}

export interface MenuProps {
  /**
   * The control that opens the menu. Receives the props it must spread —
   * a render prop rather than a cloned child, because cloning breaks the
   * moment the trigger is wrapped in anything.
   */
  trigger: (props: {
    ref: (el: HTMLElement | null) => void;
    onClick: () => void;
    "aria-haspopup": "menu";
    "aria-expanded": boolean;
    "aria-controls": string | undefined;
  }) => ReactNode;
  items: MenuItem[];
  /** Non-interactive content above the items — who is signed in, say. */
  header?: ReactNode;
  /** Accessible name for the menu. Defaults to nothing, as before. */
  label?: string;
  /** Which edge of the trigger the menu lines up with. */
  align?: "start" | "end";
  /** Above or below the trigger. Flips automatically when there is no room. */
  side?: "top" | "bottom";
  linkComponent?: LinkComponent;
  className?: string;
}

/** One focus stop: a whole item, or one choice inside a `choices` row. */
interface Stop {
  item: number;
  choice?: number;
}

/**
 * A dropdown menu.
 *
 * ── Positioning ─────────────────────────────────────────────────────────
 *
 * Fixed, from the trigger's measured rect, rather than absolute inside a
 * relatively positioned wrapper. Every place this component is actually
 * used — a table row's overflow control, the top bar's account menu, a card
 * header — is inside something with `overflow: hidden` or `overflow: auto`,
 * and an absolutely positioned menu is clipped by the first such ancestor.
 * That is the bug this avoids, and it is worth the measurement.
 *
 * If the menu would run off the bottom of the viewport and there is more
 * room above, it opens upward; horizontally it is clamped inside the
 * viewport; and if it is taller than the room on either side, it caps its
 * own height and scrolls, so no item is ever unreachable off-screen.
 *
 * ── Keyboard ────────────────────────────────────────────────────────────
 *
 * `role="menu"` commits to a specific contract, so the contract is
 * implemented rather than half-implemented: arrows move within the menu
 * (Home/End to the ends), the items are not individually tabbable, Tab and
 * Escape both close, and focus returns to the trigger. A `role="menu"` you
 * can only operate with Tab is worse than a list of buttons, because it has
 * told the screen reader to expect the arrow keys.
 *
 * A `choices` row contributes one stop per option, so Up/Down walk through
 * them like any other item, and Left/Right move within the row.
 */
export function Menu({
  trigger,
  items,
  header,
  label,
  align = "end",
  side = "bottom",
  linkComponent: Link = Anchor,
  className,
}: MenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  /** Index into `stops`. -1 = nothing focused yet, so the first ArrowDown lands on 0. */
  const [cursor, setCursor] = useState(-1);
  /** On a phone the menu is a bottom sheet (design/mobile/PLAN.md §3.5):
      decided when it opens, so a rotation mid-menu does not reshape it. */
  const [sheet, setSheet] = useState(false);

  const triggerEl = useRef<HTMLElement | null>(null);
  const menuEl = useRef<HTMLDivElement>(null);
  /** Where the trigger was when the menu was placed. */
  const anchor = useRef<{ top: number; left: number } | null>(null);
  /* Where the panel renders: the app shell (so its phone measures still
     apply), else the body. Found once mounted; nothing renders on the server. */
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setPortalTarget(triggerEl.current?.closest<HTMLElement>(".hl-app") ?? document.body);
  }, []);
  const stopEls = useRef<(HTMLElement | null)[]>([]);

  const stops: Stop[] = [];
  items.forEach((item, i) => {
    if (item.disabled) return;
    if (item.choices) item.choices.options.forEach((_, c) => stops.push({ item: i, choice: c }));
    else stops.push({ item: i });
  });
  const stopIndex = (item: number, choice?: number) =>
    stops.findIndex((s) => s.item === item && s.choice === choice);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    setCursor(-1);
    setPos(null);
    if (restoreFocus) triggerEl.current?.focus();
  }, []);

  /* Measured after layout and before paint, so the menu never renders one
     frame at the wrong place. */
  useLayoutEffect(() => {
    if (!open) return;
    if (sheet) {
      setPos({ top: 0, left: 0, maxHeight: 0 });
      return;
    }
    const t = triggerEl.current?.getBoundingClientRect();
    const m = menuEl.current;
    if (!t || !m) return;
    anchor.current = { top: t.top, left: t.left };

    const EDGE = 8;
    const height = m.scrollHeight;
    const width = m.getBoundingClientRect().width;
    /* Opened from the app's top bar: the menu starts on the line the decks
       start on (the bar's bottom plus the decks' 8px margin), and one
       aligned to the end finishes on their right edge, so it reads as one
       more floating panel rather than a box hung off a button. */
    const bar = triggerEl.current?.closest("[data-hl-topbar]")?.getBoundingClientRect();
    const GAP = bar ? bar.bottom + EDGE - t.bottom : 6;
    const roomBelow = window.innerHeight - t.bottom - GAP - EDGE;
    const roomAbove = t.top - GAP - EDGE;

    const openDown =
      side === "bottom" ? height <= roomBelow || roomBelow >= roomAbove : !(height <= roomAbove || roomAbove >= roomBelow);
    const maxHeight = Math.max(120, openDown ? roomBelow : roomAbove);
    const shown = Math.min(height, maxHeight);

    const top = openDown ? t.bottom + GAP : t.top - GAP - shown;
    const rawLeft = align === "end" ? (bar ? window.innerWidth - width - EDGE : t.right - width) : t.left;
    /* Clamped into the viewport, so a trigger near the right edge does not
       push the menu off-screen. */
    const left = Math.min(Math.max(EDGE, rawLeft), Math.max(EDGE, window.innerWidth - width - EDGE));

    setPos({ top, left, maxHeight });
    /* `portalTarget` too: pressed before it is known, the menu has nothing to
       measure yet, and without a second look it would stay off-screen. */
  }, [open, sheet, align, side, items.length, portalTarget]);

  /* Dismissal: a click anywhere outside, or the page moving under it. A
     menu that stays pinned to where the trigger *was* after a scroll is the
     single most common bug in fixed-positioned popovers. A scroll *inside*
     the menu (when it is capped and scrolls) is not the page moving. */
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuEl.current?.contains(target)) return;
      if (triggerEl.current?.contains(target)) return;
      close(false);
    };
    const onScroll = (e: Event) => {
      if (sheet) return;
      if (menuEl.current && e.target instanceof Node && menuEl.current.contains(e.target)) return;
      /* A scroll that did not move the trigger (one already under way when
         the menu opened, or another pane's) leaves the menu where it belongs. */
      const now = triggerEl.current?.getBoundingClientRect();
      if (now && anchor.current && Math.abs(now.top - anchor.current.top) < 2 && Math.abs(now.left - anchor.current.left) < 2) return;
      close(false);
    };
    /* A phone's keyboard or URL bar resizes the window; a sheet stays. */
    const onResize = () => {
      if (!sheet) close(false);
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    // `capture: true` so a scroll inside any container, not just the window,
    // dismisses it.
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, sheet, close]);

  /* Move DOM focus to match the cursor, so the screen reader follows. Until
     an arrow key is pressed, focus sits on the menu itself so its keydown
     handler — and Escape — work straight after a pointer open. */
  useEffect(() => {
    if (!open || !pos) return;
    if (cursor >= 0) stopEls.current[cursor]?.focus();
    else menuEl.current?.focus();
  }, [open, pos, cursor]);

  const step = (delta: number) => {
    if (stops.length === 0) return;
    const next = cursor === -1 ? (delta > 0 ? 0 : stops.length - 1) : cursor + delta;
    // Wraps: from the last item, down goes to the first.
    setCursor(((next % stops.length) + stops.length) % stops.length);
  };

  /** Left/Right inside a choices row; elsewhere they do nothing. */
  const stepWithinRow = (delta: number) => {
    const at = stops[cursor];
    if (!at || at.choice === undefined) return;
    const count = items[at.item]?.choices?.options.length ?? 0;
    const target = stopIndex(at.item, (((at.choice + delta) % count) + count) % count);
    if (target >= 0) setCursor(target);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        step(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        step(-1);
        break;
      case "ArrowRight":
        e.preventDefault();
        stepWithinRow(1);
        break;
      case "ArrowLeft":
        e.preventDefault();
        stepWithinRow(-1);
        break;
      case "Home":
        e.preventDefault();
        if (stops.length) setCursor(0);
        break;
      case "End":
        e.preventDefault();
        if (stops.length) setCursor(stops.length - 1);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        // Not prevented: Tab should leave, and leaving should close.
        close(false);
        break;
    }
  };

  const rowClasses = (item: MenuItem) =>
    cn(
      sheet
        ? "hl-focusable hl-press flex h-12 w-full items-center gap-3.5 rounded-md px-3 text-left text-lead"
        : "hl-focusable flex h-10 w-full items-center gap-3 rounded-control px-3 text-left text-ui font-medium",
      "transition-colors duration-(--hl-duration-fast)",
      item.disabled
        ? "cursor-not-allowed text-fg-muted/60"
        : item.tone === "danger"
          ? "text-danger hover:bg-danger-surface focus-visible:bg-danger-surface"
          : "text-fg hover:bg-hover focus-visible:bg-hover",
    );

  /* A long list on a phone goes two abreast, so the sheet covers half the page rather than all of it. */
  const wide = sheet && items.length > 8 && !items.some((i) => i.choices);

  return (
    <>
      {trigger({
        ref: (el) => {
          triggerEl.current = el;
        },
        onClick: () => (open ? close() : (setSheet(isPhone()), setOpen(true), setCursor(-1))),
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
      })}

      {/* In the document's body, not where the trigger is: an ancestor with a
          transform, a filter or a backdrop-filter (the phone header's glass
          capsules) would otherwise become the containing block of this
          `fixed` panel, and an ancestor's z-index would cap it under the dock. */}
      {portalTarget && createPortal(
      <>
      {open && sheet && (
        <div aria-hidden className="hl-enter-fade fixed inset-0 z-(--hl-z-popover) bg-overlay" onPointerDown={() => close(false)} />
      )}
      {open && (
        <div
          ref={menuEl}
          id={id}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          style={
            sheet
              ? undefined
              : {
                  top: pos?.top ?? -9999,
                  left: pos?.left ?? -9999,
                  maxHeight: pos?.maxHeight,
                }
          }
          className={
            sheet
              ? /* The caller's width is for a dropdown; a sheet is the screen's width. */
                cn("hl-sheet-rise fixed inset-x-0 bottom-0 z-(--hl-z-popover) mx-auto max-h-[85dvh] w-full max-w-[640px] overflow-y-auto overscroll-contain rounded-t-sheet bg-panel px-2 pt-2 pb-[calc(12px+var(--hl-safe-bottom))] shadow-modal outline-none", wide && "grid grid-cols-2")
              : cn(
                  "fixed z-(--hl-z-popover) min-w-[180px] overflow-y-auto overscroll-contain hl-glass rounded-callout p-1.5 outline-none",
                  // Hidden until measured, rather than rendered off-screen and
                  // moved: a menu that visibly jumps on open reads as a bug.
                  pos ? "hl-enter-pop origin-top opacity-100" : "opacity-0",
                  className,
                )
          }
        >
          {sheet && <div aria-hidden className="col-span-2 mx-auto mb-2 h-[5px] w-9 rounded-full bg-fg/25" />}
          {sheet && label && !header && (
            <div role="none" className="col-span-2 px-3 pt-1 pb-2 font-display text-section font-semibold text-fg">
              {label}
            </div>
          )}
          {header && (
            <div role="none" className="col-span-2 px-2 pt-1.5 pb-2 mb-1">
              {header}
            </div>
          )}

          {items.map((item, i) => {
            const Icon = item.icon;
            const rule = item.separated && i > 0 && (
              <hr aria-hidden className="my-1.5 border-0" />
            );

            if (item.choices) {
              const { options, value, onChange } = item.choices;
              return (
                <div key={item.label} role="group" aria-label={item.label}>
                  {rule}
                  <div className={sheet ? "flex h-12 items-center gap-3.5 px-3 text-lead text-fg-secondary" : "flex h-10 items-center gap-3 px-3 text-ui text-fg-secondary"}>
                    {Icon && <Icon className="size-4 shrink-0" strokeWidth={1.6} />}
                    <span aria-hidden className="min-w-0 flex-1 truncate">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-0.5 rounded-[calc(var(--hl-radius-sm)+2px)] border border-line-subtle bg-surface p-0.5">
                      {options.map((option, c) => {
                        const at = stopIndex(i, c);
                        const checked = value === option.value;
                        const OptionIcon = option.icon;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="menuitemradio"
                            aria-checked={checked}
                            aria-label={option.label}
                            title={option.label}
                            tabIndex={cursor === at ? 0 : -1}
                            ref={(el) => {
                              stopEls.current[at] = el;
                            }}
                            /* Stays open: the point of an inline choice is
                               to see the effect and keep going. */
                            onClick={() => {
                              onChange(option.value);
                              setCursor(at);
                            }}
                            className={cn(
                              "hl-focusable flex size-6 pointer-coarse:size-8 items-center justify-center rounded-sm transition-colors duration-(--hl-duration-fast)",
                              checked
                                ? "bg-toolbar-hover text-fg"
                                : "text-fg-muted hover:bg-hover hover:text-fg",
                            )}
                          >
                            <OptionIcon className="size-3.5" strokeWidth={1.75} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            }

            const at = stopIndex(i);
            const content = (
              <>
                {Icon && <Icon className="size-4 shrink-0" strokeWidth={1.6} />}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.hint && (
                  <kbd className="shrink-0 font-sans text-micro text-fg-muted">{item.hint}</kbd>
                )}
              </>
            );

            return (
              <div key={item.label} className={wide && item.separated ? "col-span-2" : "min-w-0"}>
                {rule}
                {item.href && !item.disabled ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    tabIndex={cursor === at ? 0 : -1}
                    {...(item.external ? { target: "_blank", rel: "noreferrer" } : {})}
                    ref={(el: HTMLElement | null) => {
                      stopEls.current[at] = el;
                    }}
                    onClick={() => close(false)}
                    className={rowClasses(item)}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={at >= 0 && cursor === at ? 0 : -1}
                    disabled={item.disabled}
                    ref={(el) => {
                      if (at >= 0) stopEls.current[at] = el;
                    }}
                    onClick={() => {
                      if (item.disabled) return;
                      item.onSelect?.();
                      close();
                    }}
                    className={rowClasses(item)}
                  >
                    {content}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      </>,
        portalTarget,
      )}
    </>
  );
}
