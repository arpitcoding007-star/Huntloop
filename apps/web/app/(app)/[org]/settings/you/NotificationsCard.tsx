"use client";

import { useState, useTransition } from "react";
import { Card, CardBody, CardHeader, FormMessage } from "@huntloop/ui";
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
    <Card id="notifications">
      <CardHeader
        title="Notifications"
        description="What reaches the bell in the top bar. Work that waits on you always stays in Needs you."
      />
      <CardBody className="space-y-3">
        <ul className="space-y-2">
          {CATEGORIES.filter((c) => MUTABLE_CATEGORIES.includes(c.id)).map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={!off.has(c.id)}
                  disabled={pending || !live}
                  onChange={(e) => toggle(c.id, e.target.checked)}
                />
                <span>
                  <span className="block text-ui font-medium text-fg">{c.label}</span>
                  {HINT[c.id] && <span className="block text-caption text-fg-muted">{HINT[c.id]}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}
