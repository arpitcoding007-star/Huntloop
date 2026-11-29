"use client";

import { useState, useTransition } from "react";
import { Check, Handshake, X } from "lucide-react";
import { Button, ConfirmButton } from "@huntloop/ui";
import type { FeedItem } from "../../../../lib/notifications/model";
import { approveJoinAction, declineJoinAction } from "../team/actions";
import { decideIntroAction } from "../exchange/actions";

/**
 * The actions a notification can take from its own row (design/navigation/
 * PLAN.md §5.6), only where acting from the row is safe:
 *
 *   · a join request: Approve or Decline, the same server actions as Team;
 *   · an introduction request (the buyer's): Accept or Decline. Accepting
 *     names both parties, so it arms in place and asks once more.
 *
 * Everything else is a link to where the work is (a reply to its thread, an
 * approval to the draft): nothing sends from a notification.
 */
export function FeedActions({
  org,
  item,
  canAdmin,
  onDone,
}: {
  org: string;
  item: FeedItem;
  canAdmin: boolean;
  /** Called once the action succeeded: read the row, refresh the counts. */
  onDone: (item: FeedItem, message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const id = item.subjectId;
  if (!id) return null;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, message: string) =>
    startTransition(async () => {
      const res = await fn();
      if (res.ok) onDone(item, message);
      else setError(res.error ?? "That did not save.");
    });

  let buttons: React.ReactNode = null;
  if (item.kind === "join_requested" && item.source === "app" && canAdmin) {
    buttons = (
      <>
        <Button size="sm" variant="secondary" icon={Check} disabled={pending} onClick={() => run(() => approveJoinAction(org, id), "Approved.")}>
          Approve
        </Button>
        <Button size="sm" variant="ghost" icon={X} disabled={pending} onClick={() => run(() => declineJoinAction(org, id), "Declined.")}>
          Decline
        </Button>
      </>
    );
  } else if (item.kind === "intro_requested" && item.source === "exchange") {
    buttons = (
      <>
        <ConfirmButton
          size="sm"
          icon={Handshake}
          label="Accept"
          confirmLabel="Accept and name both sides"
          pending={pending}
          onConfirm={() => run(() => decideIntroAction(org, id, true), "Accepted.")}
        />
        <Button size="sm" variant="ghost" icon={X} disabled={pending} onClick={() => run(() => decideIntroAction(org, id, false), "Declined.")}>
          Decline
        </Button>
      </>
    );
  }
  if (!buttons) return null;

  return (
    <div className="relative z-(--hl-z-sticky) mt-2 flex flex-wrap items-center gap-2">
      {buttons}
      {error && <p className="w-full text-caption text-danger">{error}</p>}
    </div>
  );
}
