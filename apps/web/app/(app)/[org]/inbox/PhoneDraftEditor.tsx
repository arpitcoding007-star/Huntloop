"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button, Field, Input, Textarea, useKeyboardInset } from "@huntloop/ui";
import { Check, X } from "lucide-react";

/**
 * A draft's edit on a phone (design/mobile/AUDIT.md §4, Inbox): the whole
 * screen for the words, and Save and Approve on a bar that rides on top of
 * the keyboard, so finishing the edit and sending it is one thumb away.
 *
 * Not a `<dialog>`: the bar has to follow the keyboard, which the top layer
 * would cover. Portalled to `<body>`, since a card or the page transition
 * above it may hold a transform that would trap a fixed layer. It sits above the dock and the header, takes focus on open,
 * Escape cancels, and focus goes back to the Edit button when it closes.
 */
export function PhoneDraftEditor({
  to,
  subject,
  body,
  errors,
  pending,
  canApprove,
  onSubject,
  onBody,
  onCancel,
  onSave,
  onSaveAndApprove,
}: {
  to: string | null;
  subject: string;
  body: string;
  errors: Record<string, string>;
  pending: boolean;
  canApprove: boolean;
  onSubject: (v: string) => void;
  onBody: (v: string) => void;
  onCancel: () => void;
  onSave: () => void;
  onSaveAndApprove: () => void;
}) {
  const inset = useKeyboardInset();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    root.current?.querySelector("textarea")?.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
  }, []);

  /* Escape cancels, as on any dialog; not while a save is in flight. */
  const cancel = useRef(onCancel);
  cancel.current = pending ? () => {} : onCancel;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-draft-editor-title"
      className="fixed inset-0 z-(--hl-z-drawer) flex flex-col bg-canvas pt-[env(safe-area-inset-top)] lg:hidden"
      style={inset ? { paddingBottom: inset } : undefined}
    >
      <header className="flex shrink-0 items-center gap-2 px-3 py-2">
        <Button size="sm" variant="ghost" icon={X} disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <h2 id="phone-draft-editor-title" className="flex-1 truncate text-center text-ui font-semibold text-fg">
          Edit draft
        </h2>
        <span className="w-[76px]" aria-hidden />
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-4">
        <p className="text-caption text-fg-muted">
          To <span className="font-mono text-fg-secondary">{to ?? "no address"}</span>
        </p>
        <Field label="Subject" error={errors.subject}>
          {(field) => <Input {...field} value={subject} maxLength={200} disabled={pending} onChange={(e) => onSubject(e.target.value)} />}
        </Field>
        <Field label="Body" error={errors.body} hint="Sentences you add are yours: the cited evidence covers only what the engine wrote.">
          {(field) => (
            <Textarea
              {...field}
              rows={12}
              value={body}
              maxLength={8000}
              disabled={pending}
              onChange={(e) => onBody(e.target.value)}
            />
          )}
        </Field>
      </div>

      <div
        role="toolbar"
        aria-label="Draft actions"
        className="flex shrink-0 items-center gap-2 bg-panel px-3 pt-2 pb-[calc(0.5rem+var(--hl-safe-bottom))]"
      >
        <Button variant="secondary" className="flex-1" disabled={pending} onClick={onSave}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button
          variant="primary"
          icon={Check}
          className="flex-1"
          disabled={pending}
          pending={canApprove ? undefined : "This draft has no recipient address, so it cannot be sent."}
          onClick={onSaveAndApprove}
        >
          Save and approve
        </Button>
      </div>
    </div>,
    document.body,
  );
}
