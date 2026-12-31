"use client";

import { useTransition } from "react";
import { CalendarClock, Clock, Sunrise } from "lucide-react";
import { Button, Menu, type MenuItem } from "@huntloop/ui";
import { snoozeAttentionAction } from "../needs-you/actions";
import type { Result } from "./types";

/* Snooze times, in the viewer's own clock. */
export function laterToday(): Date {
  return new Date(Date.now() + 4 * 3600_000);
}
export function tomorrowMorning(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
}
export function nextMonday(): Date {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  d.setHours(9, 0, 0, 0);
  return d;
}

/** Sets a queue item aside until a time the person picks. It comes back on its own. */
export function Later({ org, itemKey, title, onDone, extra = [] }: { org: string; itemKey: string; title: string; onDone: (r: Result) => void; extra?: MenuItem[] }) {
  const [pending, start] = useTransition();
  const until = (at: Date) =>
    start(async () => {
      const res = await snoozeAttentionAction(org, itemKey, at.toISOString());
      onDone(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });
  return (
    <Menu
      label={`Snooze ${title}`}
      align="start"
      trigger={(props) => (
        <Button type="button" {...props} size="lg" disabled={pending} data-work-later="" aria-label={`Snooze ${title}`}>
          Later
        </Button>
      )}
      items={[
        { label: "Later today", icon: Clock, onSelect: () => until(laterToday()) },
        { label: "Tomorrow morning", icon: Sunrise, onSelect: () => until(tomorrowMorning()) },
        { label: "Next week", icon: CalendarClock, onSelect: () => until(nextMonday()) },
        ...extra,
      ]}
    />
  );
}
