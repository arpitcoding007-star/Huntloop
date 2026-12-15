"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LayoutGrid, MessageCircleQuestion, MoreHorizontal, PenLine } from "lucide-react";
import { ActionBar, Button, Sheet, useMedia } from "@huntloop/ui";

const MORE_EVENT = "hl:opportunity-more";

/**
 * Puts a question in the opportunity's assistant box and takes you to it.
 * The question is written, never sent: opening a draft spends nothing.
 * React owns the textarea's value, so it is set the way typing sets it.
 */
function askInPage(question: string) {
  const box = document.querySelector<HTMLTextAreaElement>("#ask textarea");
  if (!box) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  if (question && !box.value.trim()) {
    setter?.call(box, question);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
  box.scrollIntoView({ block: "center", behavior: "smooth" });
  box.focus({ preventScroll: true });
}

/**
 * The opportunity's own bar on a phone (design/mobile/PLAN.md §5.3), in the
 * dock's place: Draft outreach first, then Ask about it, and a way back to
 * the dock. Everything here also exists on the page itself.
 */
export function PhoneOpportunityBar({ company }: { company: string }) {
  const phone = useMedia("(max-width: 1023.98px)");
  const [dismissed, setDismissed] = useState(false);
  if (!phone || dismissed) return null;
  return (
    <ActionBar label={`Actions for ${company}`}>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Show the main sections"
        className="hl-focusable hl-press flex size-11 shrink-0 items-center justify-center rounded-md text-fg-muted active:bg-hover"
      >
        <LayoutGrid className="size-5" strokeWidth={1.7} />
      </button>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(MORE_EVENT))}
        aria-label={`More actions for ${company}`}
        className="hl-focusable hl-press flex size-11 shrink-0 items-center justify-center rounded-md text-fg-muted active:bg-hover"
      >
        <MoreHorizontal className="size-5" strokeWidth={1.7} />
      </button>
      <Button
        variant="secondary"
        size="lg"
        icon={MessageCircleQuestion}
        aria-label="Ask"
        className="max-[24rem]:w-11 max-[24rem]:px-0"
        onClick={() => askInPage("")}>
        <span className="max-[24rem]:sr-only">Ask</span>
      </Button>
      <Button
        variant="primary"
        size="lg"
        icon={PenLine}
        aria-label="Draft outreach"
        onClick={() => askInPage("What should I write?")}
        className="min-w-0 flex-1 max-[22rem]:px-2 max-[22rem]:pointer-coarse:px-2 max-[22rem]:[&>svg]:hidden"
      >
        <span>
          Draft<span className="max-[18rem]:hidden"> outreach</span>
        </span>
      </Button>
    </ActionBar>
  );
}

/**
 * The header's action strip (owner, campaign, Disagree, Not a fit). On a
 * desktop it sits in the header; on a phone it moves into a sheet opened from
 * the action bar's ⋯ (design/mobile/AUDIT.md §4, opportunity detail), so the
 * header keeps only the score and status.
 */
export function PhoneMoreActions({ company, children }: { company: string; children: ReactNode }) {
  const phone = useMedia("(max-width: 1023.98px)");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(MORE_EVENT, show);
    return () => window.removeEventListener(MORE_EVENT, show);
  }, []);
  if (!phone) return <>{children}</>;
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title={`More for ${company}`}>
      <div className="flex flex-wrap items-center gap-2 px-1 pb-2">{children}</div>
    </Sheet>
  );
}
