"use client";

import { useState, useTransition } from "react";
import { FormMessage, Group, SwitchRow } from "@huntloop/ui";
import type { ActionResult } from "../../../../../lib/data/org";
import { CATEGORIES, MUTABLE_CATEGORIES, type Category } from "../../../../../lib/notifications/model";
import { setMutedCategoriesAction } from "../../updates/actions";

const HINT: Partial<Record<Category, string>> = {
  for_you: "Opportunities assigned to you.",
  replies: "Prospect replies on accounts you own.",
  opportunities: "Accounts that turn Hot.",
  team: "Join requests and people joining (owners and admins).",
  system: "Plan limits at four fifths and at the limit (owners and admins).",
};

/**
 * Which kinds of notification reach this person's bell (PLAN.md §5.6
 * "Preferences"). A muted kind is not written at all, so it never counts.
 * The Exchange keeps its own alert settings.
 */
export function NotificationsCard({ org, muted, live }: { org: string; muted: Category[]; live: boolean }) {
  const [off, setOff] = useState(new Set(muted));
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = (c: Category, on: boolean) => {
    const next = new Set(off);
    if (on) next.delete(c);
    else next.add(c);
    setOff(next);
    startTransition(async () => {
      const res = await setMutedCategoriesAction(org, [...next]);
      setResult(res.ok ? { ok: true, data: null, message: "Saved." } : res);
      if (!res.ok) setOff(off);
    });
  };

  return (
    <Group id="notifications" title="Tell me about" note="What reaches the bell. Work that waits on you always stays in Needs you.">
      {CATEGORIES.filter((c) => MUTABLE_CATEGORIES.includes(c.id)).map((c) => (
        <SwitchRow key={c.id} label={c.label} hint={HINT[c.id]} checked={!off.has(c.id)} disabled={pending || !live} onChange={(on) => toggle(c.id, on)} />
      ))}
      <FormMessage result={result} className="mx-[18px] mb-3.5" />
    </Group>
  );
}
