"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../utils/cn";

export type ModalSize = "sm" | "md" | "lg";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Sub-heading under the title. Announced as the dialog's description. */
  description?: ReactNode;
  children?: ReactNode;
  /** The action row. Primary action last, as everywhere else in the system. */
  footer?: ReactNode;
  /** The sheet's main action, at the right of its title: "Start", "Save". */
  action?: ReactNode;
  /** The way out, at the left of the title. */
  closeLabel?: string;
  size?: ModalSize;
  /**
   * Suppresses backdrop-click and Escape dismissal.
   *
   * For the one case that earns it: a dialog whose work is already underway
   * and cannot be abandoned half-done. Not for "are you sure" — a confirm
   * dialog the user cannot back out of is a trap, and the cancel button is
   * right there.
   */
  dismissible?: boolean;
  /**
   * Centred (the default), or 8px under the top bar: the command bar opens
   * where its field is, so it reads as the field growing (PLAN.md §5.4).
   */
  placement?: "center" | "top";
  /** Only what is inside, on glass, with the title kept for a screen reader: the search. */
  bare?: boolean;
  className?: string;
}

const SIZES: Record<ModalSize, string> = {
  sm: "max-w-[480px]",
  md: "max-w-[620px]",
  lg: "max-w-[760px]",
};

/**
 * A modal dialog, built on the native `<dialog>` element.
 *
 * ── Why native, and not a div with `role="dialog"` ──────────────────────
 *
 * Because `showModal()` gives, for free, the four things hand-rolled modals
 * consistently get wrong: the rest of the document goes inert (so a screen
 * reader cannot wander out of the dialog and a Tab cannot land behind it),
 * focus moves in and is trapped, Escape closes, and the dialog is promoted
 * to the top layer — above every `z-index` on the page, including the
 * sidebar's rail tooltip, without joining the z-index arms race.
 *
 * The parts that still need writing are the parts the platform leaves open:
 * the backdrop click (the element's own click target spans the backdrop, so
 * "outside" has to be measured against the panel's rect), and telling React
 * about a close the browser performed itself.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  action,
  closeLabel = "Cancel",
  size = "md",
  dismissible = true,
  placement = "center",
  bare = false,
  className,
}: ModalProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  /* Drive the element from the prop. `showModal()` is not idempotent — it
     throws if the dialog is already open — so both directions check first. */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  /*
   * Escape is handled by the browser, which fires `cancel` and then closes
   * the element without telling React. Left alone, the dialog vanishes while
   * `open` stays true, and the next `open={true}` render is a no-op — the
   * dialog can never be reopened. Preventing the default and routing through
   * `onClose` keeps the element's state and the prop in step.
   */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const onCancel = (e: Event) => {
      e.preventDefault();
      if (dismissible) onClose();
    };

    /* True only while a press is in progress that began on the backdrop. */
    let pressedOutside = false;

    const outside = (e: MouseEvent) => {
      const box = panel.current?.getBoundingClientRect();
      if (!box) return false;
      return (
        e.clientX < box.left ||
        e.clientX > box.right ||
        e.clientY < box.top ||
        e.clientY > box.bottom
      );
    };

    const onMouseDown = (e: MouseEvent) => {
      pressedOutside = outside(e);
    };
    const onClick = (e: MouseEvent) => {
      if (dismissible && pressedOutside && outside(e)) onClose();
      pressedOutside = false;
    };

    el.addEventListener("cancel", onCancel);
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("click", onClick);
    return () => {
      el.removeEventListener("cancel", onCancel);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("click", onClick);
    };
  }, [dismissible, onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className={cn(
        // The element's own box is the full viewport; the visible panel is
        // the div inside. `open:flex` because <dialog> is display:none until
        // it is open, and a flex display would override that.
        // `visible`: it may be rendered inside the phone shell's hidden
        // sidebar (the command bar is), and the top layer does not reset
        // an inherited visibility.
        "visible m-0 h-full max-h-none w-full max-w-none bg-transparent p-4 open:flex",
        // On a phone (design/mobile/PLAN.md §3.5) a dialog is a sheet on the
        // bottom edge, and the command bar is the whole screen.
        placement === "top"
          ? "items-start justify-center pt-2 max-sm:p-0 sm:pt-[9vh]"
          : "items-center justify-center max-sm:items-end max-sm:p-0",
        // Styling the backdrop is the one thing that must reach outside the
        // element, and the pseudo-element is how.
        "backdrop:bg-overlay ",
      )}
    >
      <div
        ref={panel}
        className={cn(
          "flex max-h-full w-full flex-col overflow-hidden rounded-xl shadow-modal supports-[corner-shape:squircle]:rounded-[38px] supports-[corner-shape:squircle]:[corner-shape:squircle]",
          // Entrance. `open:` rather than a mount transition, because the
          // element is in the DOM the whole time.
          bare ? "hl-glass relative" : "bg-(--hl-sheet)",
          "hl-enter-modal",
          placement === "top" ? "hl-modal-full" : "hl-modal-sheet",
          SIZES[size],
          className,
          placement === "top"
            ? "max-sm:h-full max-sm:max-h-none max-sm:max-w-none max-sm:rounded-none max-sm:pt-[env(safe-area-inset-top)]"
            : "max-sm:max-h-[92dvh] max-sm:max-w-none max-sm:rounded-none max-sm:rounded-t-sheet max-sm:pb-(--hl-safe-bottom)",
        )}
      >
        {/* The title in the middle, the way out on the left, the action on
            the right: one line, always in reach however long the sheet. */}
        {bare && (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        )}
        {!bare && (
        <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3.5 pt-3 pb-2">
          <span className="justify-self-start">
            {dismissible && (
              <button type="button" onClick={onClose} className="hl-focusable hl-press min-h-11 rounded-button px-2.5 text-ui font-semibold text-brand-text hover:bg-hover">
                {closeLabel}
              </button>
            )}
          </span>
          <h2 id={titleId} className="c-hd text-fg">
            {title}
          </h2>
          <span className="justify-self-end">{action}</span>
        </header>
        )}
        {description && (
          <p id={descId} className="px-6 pb-2 text-ui text-fg-muted">
            {description}
          </p>
        )}

        {bare ? children : children && <div data-sheet-body="" className="flex min-h-0 flex-1 flex-col gap-[22px] overflow-y-auto px-6 pt-1.5 pb-7 text-body text-fg">{children}</div>}

        {footer && (
          <footer className="flex items-center justify-end gap-2.5 px-6 pt-3 pb-6">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

/**
 * A question with two answers, over everything: "Send this message?". Glass,
 * narrow, centred; the action on the right, and Cancel is always there.
 */
export function Alert({ open, onClose, title, children, actions }: { open: boolean; onClose: () => void; title: string; children?: ReactNode; actions: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    el.addEventListener("cancel", onCancel);
    return () => el.removeEventListener("cancel", onCancel);
  }, [open, onClose]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-t`}
      aria-describedby={children ? `${id}-d` : undefined}
      className="visible m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-transparent p-6 backdrop:bg-overlay open:flex"
    >
      <div className="hl-glass hl-enter-pop relative w-full max-w-[340px] rounded-[26px] px-5 pt-6 pb-[18px] text-center text-fg supports-[corner-shape:squircle]:rounded-[34px] supports-[corner-shape:squircle]:[corner-shape:squircle]">
        <h2 id={`${id}-t`} className="c-hd mb-1.5">
          {title}
        </h2>
        {children && (
          <p id={`${id}-d`} className="c-sm">
            {children}
          </p>
        )}
        <div className="mt-5 flex gap-2.5 [&>*]:flex-1">{actions}</div>
      </div>
    </dialog>
  );
}
