"use client";

import { useCallback, useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { haptic } from "../utils/phone";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Names the sheet. Shown as its heading unless `hideTitle`. */
  title: ReactNode;
  hideTitle?: boolean;
  /** Under the heading, and the dialog's description. */
  description?: ReactNode;
  children?: ReactNode;
  /** A bar pinned to the sheet's bottom: its actions, primary last. */
  footer?: ReactNode;
  /**
   * How tall it opens: `auto` fits its content (up to 92%), `half` 55%,
   * `full` 92% of the screen. Dragging the handle up from `half` takes it
   * to full; dragging down past a third of its height, or flicking down,
   * dismisses it.
   */
  size?: "auto" | "half" | "full";
  className?: string;
}

const HEIGHTS = { auto: "max-h-[92dvh]", half: "h-[55dvh] max-h-[92dvh]", full: "h-[92dvh]" } as const;

/**
 * A bottom sheet: the phone's menu, popover and dialog (design/mobile/PLAN.md
 * §3.5).
 *
 * Built on `<dialog>` and `showModal()` like {@link Modal}, for the same
 * reasons: the page behind goes inert, focus is trapped and returns to the
 * opener, Escape closes, and it sits in the top layer above the dock.
 *
 * The handle and the header can be dragged. The sheet follows the finger one
 * to one; on release it dismisses when it travelled a third of its height or
 * was flicked down faster than 0.5px/ms, and otherwise springs back. A
 * `half` sheet dragged upward grows to full height.
 */
export function Sheet({ open, onClose, title, hideTitle, description, children, footer, size = "auto", className }: SheetProps) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closing = useRef(false);

  /* Slides away, then tells the owner. Interrupting it is harmless: the
     dialog closes either way. */
  const dismiss = useCallback(
    (from = 0) => {
      const p = panel.current;
      if (closing.current) return;
      closing.current = true;
      const finish = () => {
        closing.current = false;
        onClose();
      };
      if (!p || typeof p.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      const a = p.animate([{ transform: `translateY(${from}px)` }, { transform: "translateY(100%)" }], {
        duration: 220,
        easing: "cubic-bezier(0.4, 0, 1, 1)",
        fill: "forwards",
      });
      a.onfinish = finish;
      a.oncancel = finish;
    },
    [onClose],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      panel.current?.getAnimations?.().forEach((a) => a.cancel());
      if (panel.current) panel.current.style.height = "";
      el.showModal();
    }
    if (!open && el.open) el.close();
  }, [open]);

  /* ── History (Android back) ──────────────────────────────────────────────
     An open sheet owns one history entry at the same URL, so the system Back
     gesture closes the sheet instead of leaving the page. Next's router
     accepts an outside pushState without a URL and copies its own state into
     it, so popping that entry is a no-op navigation to the page already shown.
       · Back pressed: the entry is gone, so the sheet slides away.
       · Closed any other way (Escape, scrim, drag, an action): the entry is
         popped with history.back(), unless something else (a navigation) has
         already pushed on top of it.
       · A link inside the sheet: its click is held, the entry is popped, then
         the click is replayed, so the new page lands where the sheet's entry
         was and Back from it returns to this page, not to a dead step. */
  const entry = useRef<string | null>(null);
  const dismissRef = useRef(dismiss);
  useEffect(() => {
    dismissRef.current = dismiss;
  }, [dismiss]);
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const key = `${id}-${Date.now()}`;
    const ours = () => (window.history.state as { hlSheet?: string } | null)?.hlSheet === key;
    /* A tick later, so React's development double-run (mount, unmount,
       mount) cancels the first push rather than racing its own back(). */
    const push = window.setTimeout(() => {
      window.history.pushState({ hlSheet: key }, "");
      entry.current = key;
    }, 0);
    let held: HTMLAnchorElement | null = null;
    let replaying = false;
    const onPop = () => {
      if (ours()) return;
      entry.current = null;
      if (held) {
        const a = held;
        held = null;
        replaying = true;
        a.click();
        replaying = false;
      }
      dismissRef.current();
    };
    const onLinkClick = (e: MouseEvent) => {
      if (replaying || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== window.location.origin) return;
      if (!ours()) return;
      e.preventDefault();
      e.stopPropagation();
      held = a;
      window.history.back();
    };
    const el = ref.current;
    window.addEventListener("popstate", onPop);
    el?.addEventListener("click", onLinkClick, true);
    return () => {
      window.clearTimeout(push);
      window.removeEventListener("popstate", onPop);
      el?.removeEventListener("click", onLinkClick, true);
      if (entry.current === key && ours()) window.history.back();
      entry.current = null;
    };
  }, [open, id]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      dismiss();
    };
    /* A tap on the backdrop: the dialog's own box spans it. */
    const onClick = (e: MouseEvent) => {
      if (e.target === el) dismiss();
    };
    el.addEventListener("cancel", onCancel);
    el.addEventListener("click", onClick);
    return () => {
      el.removeEventListener("cancel", onCancel);
      el.removeEventListener("click", onClick);
    };
  }, [dismiss]);

  /* ── Dragging ────────────────────────────────────────────────────────── */
  const drag = useRef<{ y: number; t: number; dy: number; v: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    /* Buttons in the header stay buttons. */
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) return;
    drag.current = { y: e.clientY, t: e.timeStamp, dy: 0, v: 0, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const p = panel.current;
    if (!d || !p || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y;
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = (dy - d.dy) / dt;
    d.dy = dy;
    d.t = e.timeStamp;
    /* Upward travel is resisted: the sheet stretches a little, no more. */
    const shown = dy >= 0 ? dy : -Math.sqrt(-dy) * 3;
    p.style.transform = `translateY(${shown}px)`;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    const p = panel.current;
    drag.current = null;
    if (!d || !p || e.pointerId !== d.id) return;
    const h = p.getBoundingClientRect().height;
    if (d.dy > h / 3 || (d.v > 0.5 && d.dy > 24)) {
      haptic();
      p.style.transform = "";
      dismiss(d.dy);
      return;
    }
    if (size === "half" && d.dy < -40) p.style.height = "92dvh";
    const from = p.style.transform;
    p.style.transform = "";
    if (typeof p.animate === "function" && from) {
      const spring = getComputedStyle(document.documentElement).getPropertyValue("--hl-spring").trim();
      try {
        p.animate([{ transform: from }, { transform: "none" }], { duration: 380, easing: spring || "ease-out" });
      } catch {
        p.animate([{ transform: from }, { transform: "none" }], { duration: 300, easing: "ease-out" });
      }
    }
  };
  const dragProps = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      aria-describedby={description ? `${id}-d` : undefined}
      className={cn(
        "visible m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 open:flex flex-col justify-end",
        "backdrop:bg-overlay",
      )}
    >
      <div
        ref={panel}
        className={cn(
          "hl-sheet-rise relative mx-auto flex w-full max-w-[640px] flex-col overflow-hidden rounded-t-xl bg-(--hl-sheet) shadow-modal",
          "pb-(--hl-safe-bottom)",
          HEIGHTS[size],
          className,
        )}
      >
        <div {...dragProps} className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing">
          <div aria-hidden className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-fg/25" />
          <header className={cn("grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3.5 pt-1.5 pb-2", hideTitle && "sr-only")}>
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => dismiss()} className="hl-focusable hl-press min-h-11 justify-self-start rounded-button px-2.5 text-ui font-semibold text-brand-text">
              Close
            </button>
            <h2 id={`${id}-t`} className="c-hd text-fg">
              {title}
            </h2>
            <span />
          </header>
          {description && (
            <p id={`${id}-d`} className={cn("px-6 pb-2 text-ui text-fg-muted", hideTitle && "sr-only")}>
              {description}
            </p>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1.5 pb-7 max-sm:px-4">{children}</div>
        {footer && <footer className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-4">{footer}</footer>}
      </div>
    </dialog>
  );
}

/**
 * A row in a sheet: 52px tall, an icon, a label and an optional note. A link
 * when given `href` (rendered by `as`), otherwise a button.
 */
export function SheetRow({
  icon: Icon,
  label,
  note,
  tone = "default",
  trailing,
  selected,
  ...rest
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: ReactNode;
  note?: ReactNode;
  tone?: "default" | "danger";
  trailing?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  "aria-expanded"?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      aria-current={selected || undefined}
      className={cn(
        "hl-focusable flex min-h-[52px] w-full items-center gap-3.5 px-[18px] text-left text-body transition-colors",
        "active:bg-hover disabled:opacity-50",
        tone === "danger" ? "text-danger" : selected ? "text-brand-text" : "text-fg",
      )}
    >
      {Icon && <Icon className={cn("size-5 shrink-0", tone === "danger" ? "" : "text-brand-text")} strokeWidth={1.9} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {note && <span className="block truncate text-caption text-fg-muted">{note}</span>}
      </span>
      {trailing}
    </button>
  );
}
