"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarClock, ChevronRight, Clock, MessageSquarePlus, PenLine, Sunrise } from "lucide-react";
import { Button, FormMessage, Menu, Modal } from "@huntloop/ui";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";
import { headlineFor, sinceFor } from "../../../../lib/needs-you/headline";
import { snoozeAttentionAction } from "../needs-you/actions";
import { laterToday, nextMonday, tomorrowMorning } from "../_work/Later";
import { LogTouch } from "../_work/LogTouch";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const DOT: Record<NeedsYouItem["tone"], string> = {
  danger: "bg-dot-hot",
  warning: "bg-dot-warm",
  success: "bg-dot-good",
  ai: "bg-ai",
  info: "bg-fg-muted",
  neutral: "bg-fg-muted",
};

/**
 * Today's one thing: the first item of Needs you, as a sentence with its
 * action (design/calm/mock/1-screens.jpg). "Later" sets it aside and the next
 * one takes its place; nothing is lost, and the page says when it comes back.
 */
export function TodayHero({ org, items, canWrite, now }: { org: string; items: NeedsYouItem[]; canWrite: boolean; now: string }) {
  /* Snoozed items leave at once; the server catches up on the next load. */
  const [snoozed, setSnoozed] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<Result>(null);
  const [logging, setLogging] = useState(false);
  const [pending, start] = useTransition();
  const item = items.find((i) => !snoozed.has(i.key));

  const snooze = (key: string, until: Date) =>
    start(async () => {
      const res = await snoozeAttentionAction(org, key, until.toISOString());
      if (res.ok) setSnoozed((s) => new Set(s).add(key));
      setNotice(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });

  if (!item) {
    return (
      <section aria-label="Needs you" className="c-card flex min-h-[312px] flex-col justify-center gap-3.5 !p-8">
        <h2 className="c-t1">You’re caught up.</h2>
        <p className="c-body c-sec max-w-[46ch]">New replies, drafts and reminders appear here, most urgent first.</p>
        <FormMessage result={notice} />
      </section>
    );
  }
  const opportunity = item.opportunityId ? `/${org}/opportunities/${item.opportunityId}` : null;
  const since = sinceFor(item.at, new Date(now));

  return (
    <section aria-label="Needs you" aria-live="polite" className="c-card flex min-h-[312px] flex-col gap-3.5 !p-8 max-md:!p-[22px]">
      <p className="c-sm c-sec flex items-center gap-3">
        <span className="c-st">
          <i aria-hidden className={`c-dot ${DOT[item.tone]}`} />
          {item.label}
        </span>
        {since && <span>{since}</span>}
      </p>
      <h2 className="c-t1 max-w-[17ch]">{headlineFor(item)}</h2>
      <p className="c-body c-sec max-w-[46ch]">{item.why}</p>
      <FormMessage result={notice} />
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
        <Button variant="primary" size="lg" href={item.href} linkComponent={Link}>
          {canWrite ? item.actionLabel : "Open"}
        </Button>
        <Menu
          label={`Snooze ${item.title}`}
          align="start"
          trigger={(props) => (
            <Button type="button" {...props} size="lg" disabled={pending} aria-label={`Later: ${item.title}`}>
              Later
            </Button>
          )}
          items={[
            { label: "Later today", icon: Clock, onSelect: () => snooze(item.key, laterToday()) },
            { label: "Tomorrow morning", icon: Sunrise, onSelect: () => snooze(item.key, tomorrowMorning()) },
            { label: "Next week", icon: CalendarClock, onSelect: () => snooze(item.key, nextMonday()) },
            /* What else can be done about it, for someone who may. */
            ...(canWrite && item.context && opportunity
              ? [
                  { label: "Write a message", icon: PenLine, href: `${opportunity}?ask=write#ask`, separated: true },
                  { label: "Log a touch", icon: MessageSquarePlus, onSelect: () => setLogging(true) },
                ]
              : []),
          ]}
          linkComponent={Link}
        />
      </div>
      {item.opportunityId && (
        <Modal open={logging} onClose={() => setLogging(false)} title="Log a touch">
          <LogTouch
            org={org}
            opportunityId={item.opportunityId}
            company={item.title}
            onDone={(res) => {
              setLogging(false);
              setNotice(res);
            }}
            onCancel={() => setLogging(false)}
          />
        </Modal>
      )}
    </section>
  );
}

/** The rest of the queue, four rows, each leading to the item itself. */
export function NextUp({ org, items, total, now }: { org: string; items: NeedsYouItem[]; total: number; now: string }) {
  return (
    <section aria-label="Next up">
      <div className="mt-9 mb-3.5 flex items-center gap-3">
        <h2 className="c-t3">Next up</h2>
        <Link href={`/${org}/needs-you`} className="hl-focusable ml-auto inline-flex min-h-11 items-center rounded-control px-2.5 text-ui font-semibold text-brand-text hover:underline">
          See all {total}
        </Link>
      </div>
      <ul className="c-list">
        {items.map((i) => (
          <li key={i.key}>
            <Link href={i.href} className="c-li hl-focusable">
              <span aria-hidden className="c-mk">
                {initials(i.title)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{i.title}</span>
                <span className="c-sm c-sec block truncate">{i.label === "Approve" ? "A draft is ready for you" : i.label}</span>
              </span>
              <span className="c-sm c-sec shrink-0">{sinceFor(i.at, new Date(now))}</span>
              <ChevronRight aria-hidden className="c-sec size-[18px] shrink-0" strokeWidth={2} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
