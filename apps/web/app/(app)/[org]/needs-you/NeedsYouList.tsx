"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type KeyboardEvent } from "react";
import { Badge, Button, ClaimBadge, Field, FormMessage, Menu, Select, SwipeRow, Textarea } from "@huntloop/ui";
import { ArrowRight, CalendarClock, Clock, MessageSquarePlus, MoreHorizontal, PenLine, Sunrise } from "lucide-react";
import { DockAction } from "../_phone/dock-action";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";
import type { AttentionGroup } from "../../../../lib/needs-you/rank";
import { logActivityAction } from "../opportunities/[id]/activity-actions";
import { snoozeAttentionAction } from "./actions";

/**
 * "Needs you" items, rendered — shared by the dashboard rail and the full
 * `/needs-you` page so the two can never disagree about what an item says.
 *
 * Each item shows four things in a fixed order: what kind of work it is (the
 * badge), whose account it is (the title), why it is here (one sentence the
 * ranker wrote from the facts), and the one action that resolves it. Items
 * about reaching someone also carry the opportunity's why-now and who to
 * reach, and can be logged or drafted from here — the daily loop without a
 * page load per account. Snooze
 * sits beside the action rather than replacing "dismiss": an item that is
 * still true should come back, and dismissing a real reply forever is how a
 * queue starts lying.
 */

const GROUP_LABEL: Record<AttentionGroup, string> = {
  conversations: "Conversations",
  "follow-ups": "Follow-ups",
  opportunities: "New opportunities",
  workspace: "Workspace health",
};

const GROUP_ORDER: AttentionGroup[] = ["conversations", "follow-ups", "opportunities", "workspace"];

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

/** The keys the full page answers, for `aria-keyshortcuts` and the hint. */
const KEYS = "j k ArrowDown ArrowUp Home End Enter s";

/**
 * Keyboard triage on the full page (ML-24): with an item focused, j / ↓ and
 * k / ↑ move between items, Home and End jump, Enter opens the item's action
 * and s opens its snooze menu.
 *
 * Only while an item itself has focus, never inside its buttons or the Log
 * touch form, which is both what makes typing safe and what WCAG 2.1.4 asks
 * of single-character shortcuts ("active only on focus"). One item is in the
 * tab order at a time (a roving tabindex), so the list is a single tab stop
 * rather than one per card.
 */
function onTriageKey(event: KeyboardEvent<HTMLElement>) {
  const card = event.target as HTMLElement;
  if (!card.hasAttribute("data-needs-you-item") || event.ctrlKey || event.metaKey || event.altKey) return;
  const cards = [...(event.currentTarget.querySelectorAll<HTMLElement>("[data-needs-you-item]") ?? [])];
  const at = cards.indexOf(card);
  const go = (i: number) => cards[Math.max(0, Math.min(cards.length - 1, i))]?.focus();
  switch (event.key) {
    case "j":
    case "ArrowDown":
      go(at + 1);
      break;
    case "k":
    case "ArrowUp":
      go(at - 1);
      break;
    case "Home":
      go(0);
      break;
    case "End":
      go(cards.length - 1);
      break;
    case "Enter":
      card.querySelector<HTMLElement>("[data-primary] a[href]")?.click();
      break;
    case "s":
      card.querySelector<HTMLElement>("button[aria-label^='Snooze ']")?.click();
      break;
    default:
      return;
  }
  event.preventDefault();
}

export function NeedsYouList({
  org,
  items,
  canWrite = false,
  grouped = false,
  compact = false,
}: {
  org: string;
  items: NeedsYouItem[];
  /** Whether to offer Log touch and Draft. A rendering decision; RLS refuses the write regardless. */
  canWrite?: boolean;
  /** Group under headings (the full page) or keep one ranked list (the rail). */
  grouped?: boolean;
  /** The rail: tighter cards, the reason clamped to two lines. */
  compact?: boolean;
}) {
  const [result, setResult] = useState<Result>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const visible = items.filter((i) => !hidden.has(i.key));
  /* The one item in the tab order; the first until another is focused. */
  const [active, setActive] = useState<string | null>(null);
  const current = visible.some((i) => i.key === active) ? active : (visible[0]?.key ?? null);

  const onSnoozed = (key: string, res: Result) => {
    setResult(res);
    if (res?.ok) setHidden((prev) => new Set(prev).add(key));
  };

  if (!grouped) {
    return (
      /* Sized by the room it actually has (a container, not the window):
         the AI panel docked beside the page takes 400px of it. */
      <div className={compact ? "@container" : undefined}>
        <FormMessage result={result} className="mb-2" />
        {/* On a phone Home shows one card at a time, a stack you work
            through (design/mobile/PLAN.md §5.1): swipe it right to act,
            left to snooze, and the next one comes up. */}
        {compact && visible.length > 1 && (
          <p className="col-span-full flex items-center gap-2 mb-2 text-caption text-fg-muted lg:hidden">
            <span className="flex gap-1" aria-hidden>
              {visible.slice(0, 8).map((i, n) => (
                <span key={i.key} className={`h-1 w-4 rounded-full ${n === 0 ? "bg-brand-vivid" : "bg-line"}`} />
              ))}
            </span>
            1 of {visible.length} · swipe right to act, left for tomorrow
          </p>
        )}
      {/* Only cards in this grid: the odd-one-out rules count its children. */}
      <div
        className={
          /* The dashboard rail: one column beside the page at 1440px and up.
             Stacked under the title: three across when they fit, else two,
             and an odd card out spans the row, so there is never a hole
             beside the last one. Each card is as tall as what it says
             (`items-start`): stretched to the tallest in its row, a one-line
             item was mostly empty card. Same `grid-cols-1` reasoning as the
             grouped list below. */
          compact
            ? [
                "grid grid-cols-1 items-start gap-2",
                "@min-[600px]:grid-cols-2 @min-[600px]:[&>div:last-child:nth-child(odd)]:col-span-2",
                "@min-[920px]:grid-cols-3 @min-[920px]:[&>div:last-child:nth-child(odd)]:col-span-1",
                "min-[1440px]:grid-cols-1! min-[1440px]:[&>div]:col-span-1!",
              ].join(" ")
            : "flex flex-col gap-2"
        }
      >
        {visible.map((item, n) => (
          <ItemCard
            key={item.key}
            org={org}
            item={item}
            canWrite={canWrite}
            compact={compact}
            onSnoozed={onSnoozed}
            onLogged={setResult}
            className={compact && n > 0 ? "max-lg:hidden" : undefined}
          />
        ))}
      </div>
      </div>
    );
  }

  return (
    /* Delegation, not a widget of its own: the keys act only on the focused
       item cards (each one tabbable, see onTriageKey), and this wrapper is
       where their events bubble to. */
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="space-y-stack" onKeyDown={onTriageKey}>
      <FormMessage result={result} />
      {/* On a phone the dock's key opens the top item (design/mobile/PLAN.md §3.3). */}
      {visible[0] && (
        <DockAction label="Next" icon="next" href={visible[0].href} description={`Open the next item: ${visible[0].title}`} />
      )}
      {visible.length > 1 && (
        <p className="text-caption text-fg-muted max-lg:hidden">
          Keyboard: Tab to the list, then <kbd className="font-mono">j</kbd> and <kbd className="font-mono">k</kbd> move
          between items, <kbd className="font-mono">Enter</kbd> opens one, <kbd className="font-mono">s</kbd> snoozes it.
        </p>
      )}
      {GROUP_ORDER.map((group) => {
        const inGroup = visible.filter((i) => i.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`needs-you-${group}`}>
            <h2
              id={`needs-you-${group}`}
              className="mb-2 text-micro font-semibold tracking-label text-fg-muted uppercase"
            >
              {GROUP_LABEL[group]} · {inGroup.length}
            </h2>
            {/* `grid-cols-1` (= minmax(0, 1fr)) rather than the implicit auto
                column: a card's one-line "why now" is truncated, so nowrap, and
                an auto column grew to fit it — the page scrolled sideways on a
                phone. */}
            <div className="grid grid-cols-1 items-start gap-2 @3xl:grid-cols-2">
              {inGroup.map((item) => (
                <ItemCard
                  key={item.key}
                  org={org}
                  item={item}
                  canWrite={canWrite}
                  compact={false}
                  onSnoozed={onSnoozed}
                  onLogged={setResult}
                  triage={{ tabIndex: item.key === current ? 0 : -1, onFocus: () => setActive(item.key) }}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function ItemCard({
  org,
  item,
  canWrite,
  compact,
  onSnoozed,
  onLogged,
  triage,
  className,
}: {
  className?: string;
  org: string;
  item: NeedsYouItem;
  canWrite: boolean;
  compact: boolean;
  onSnoozed: (key: string, res: Result) => void;
  onLogged: (res: Result) => void;
  /** Set on the full page only: this card's place in the keyboard triage. */
  triage?: { tabIndex: 0 | -1; onFocus: () => void };
}) {
  const [pending, start] = useTransition();
  const [logging, setLogging] = useState(false);
  /* Only items with `context` are about reaching someone (see withContext);
     conversations are answered in the inbox and workspace items have no one. */
  const reachable = Boolean(item.context && item.opportunityId);
  const opportunityHref = item.opportunityId ? `/${org}/opportunities/${item.opportunityId}` : null;

  const router = useRouter();
  const snooze = (until: Date) =>
    start(async () => {
      const res = await snoozeAttentionAction(org, item.key, until.toISOString());
      onSnoozed(item.key, res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });

  /* On a touch screen the card swipes (design/mobile/PLAN.md §4): right does
     its one action, left snoozes it to tomorrow morning. Both stay buttons
     on the card, so the swipe is only ever a shortcut. */
  return (
    <SwipeRow
      className={["rounded-lg", className].filter(Boolean).join(" ")}
      faceClassName="rounded-lg"
      right={{ label: item.actionLabel, icon: ArrowRight, tone: "brand", onCommit: () => router.push(item.href) }}
      left={{ label: "Tomorrow", icon: Sunrise, tone: "warning", onCommit: () => snooze(tomorrowMorning()) }}
    >
    <article
      data-boxed=""
      className={["rounded-lg border border-line-subtle bg-surface py-3", "px-card", triage ? "hl-focusable" : ""].join(" ")}
      aria-label={`${item.label}: ${item.title}`}
      {...(triage
        ? {
            tabIndex: triage.tabIndex,
            "data-needs-you-item": "",
            "aria-keyshortcuts": KEYS,
            onFocus: (e: React.FocusEvent<HTMLElement>) => {
              if (e.target === e.currentTarget) triage.onFocus();
            },
          }
        : {})}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={item.tone} size="sm">
              {item.label}
            </Badge>
            {/* The verdict as a second word — unless the badge already says it
                (a "Hot" item does not need "Hot" twice). */}
            {item.priority &&
              item.priority !== "watch" &&
              item.group !== "workspace" &&
              item.label.toLowerCase() !== item.priority && (
                <span className="text-micro text-fg-muted capitalize">{item.priority}</span>
              )}
          </div>
          <div className="mt-1.5 truncate text-ui font-medium text-fg">{item.title}</div>
        </div>
        <Menu
          label={`Snooze ${item.title}`}
          align="end"
          trigger={(props) => (
            <button
              {...props}
              type="button"
              disabled={pending}
              aria-label={`Snooze ${item.title}`}
              className="hl-focusable hl-hit inline-flex shrink-0 items-center justify-center rounded-sm p-1.5 text-fg-muted pointer-coarse:size-8 pointer-coarse:p-0 transition-colors duration-(--hl-duration-fast) hover:text-fg-secondary disabled:opacity-50"
            >
              {/* ⋯, not a lone clock in the corner (AUDIT §4): the menu holds the
                  snooze times, and the left swipe is its shortcut. */}
              <MoreHorizontal className="size-4" strokeWidth={1.75} />
            </button>
          )}
          items={[
            { label: "Later today", icon: Clock, onSelect: () => snooze(laterToday()) },
            { label: "Tomorrow morning", icon: Sunrise, onSelect: () => snooze(tomorrowMorning()) },
            { label: "Next week", icon: CalendarClock, onSelect: () => snooze(nextMonday()) },
          ]}
        />
      </div>

      <p
        className={[
          "mt-1.5 text-caption leading-normal text-fg-secondary",
          compact ? "line-clamp-3" : "",
        ].join(" ")}
      >
        {item.why}
      </p>

      {item.context && (
        <dl className="mt-1.5 space-y-0.5 text-caption leading-normal">
          {item.context.whyNow && (
            <div className="flex min-w-0 gap-1.5 max-lg:flex-col max-lg:gap-0.5">
              <dt className="shrink-0 text-fg-muted">Why now</dt>
              {/* PANEL-103: model prose, so it carries the inference label and
                  the date it was written, as on the opportunity page. */}
              <dd className="flex min-w-0 items-center gap-1.5 text-fg-secondary">
                <ClaimBadge kind="inference" />
                {/* A phone gives the line its full width and two lines (AUDIT §4:
                    the badge leads the line, it is not squeezed beside a label). */}
                <span className="min-w-0 truncate max-lg:line-clamp-2 max-lg:whitespace-normal" title={item.context.whyNow}>
                  {item.context.whyNow}
                </span>
                {item.context.whyNowWrittenAt && (
                  <span className="shrink-0 text-fg-muted">
                    ·{" "}
                    {new Date(item.context.whyNowWrittenAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      timeZone: "UTC",
                    })}
                  </span>
                )}
              </dd>
            </div>
          )}
          <div className="flex min-w-0 gap-1.5">
            <dt className="shrink-0 text-fg-muted">Reach</dt>
            <dd className="min-w-0 truncate text-fg-secondary">
              {item.context.buyer ? (
                <>
                  {item.context.buyer.name}
                  {item.context.buyer.title && <span className="text-fg-muted">, {item.context.buyer.title}</span>}
                </>
              ) : opportunityHref ? (
                <Link href={`${opportunityHref}#decision-makers`} className="hl-focusable rounded-sm underline underline-offset-2">
                  No contact yet, find one
                </Link>
              ) : (
                "No contact yet"
              )}
            </dd>
          </div>
        </dl>
      )}

      {/* Phone (AUDIT §4): the one action full width, Log touch and Draft as two
          equal buttons under it. */}
      <div className="mt-2.5 flex flex-wrap gap-1.5 max-lg:grid max-lg:grid-cols-2" data-primary>
        {/* Full width in the dashboard's narrow rail and on a phone; its own
            width beside the other actions in the queue's wide cards, where a
            600px "Reply" bar outweighed the item it acts on. */}
        <Button
          size="sm"
          variant="primary"
          href={item.href}
          linkComponent={Link}
          className={compact ? "flex-1 max-lg:col-span-2" : "flex-1 max-lg:col-span-2 @2xl:min-w-28 @2xl:flex-none"}
        >
          {item.actionLabel}
        </Button>
        {canWrite && reachable && opportunityHref && (
          <>
            <Button
              size="sm"
              variant="ghost"
              icon={MessageSquarePlus}
              aria-expanded={logging}
              onClick={() => setLogging((open) => !open)}
            >
              Log touch
            </Button>
            {/* To the opportunity's assistant with "What should I write?" in
                the box — not sent. Opening a page should not spend money. */}
            <Button
              size="sm"
              variant="ghost"
              icon={PenLine}
              href={`${opportunityHref}?ask=write#ask`}
              linkComponent={Link}
            >
              Draft
            </Button>
          </>
        )}
      </div>

      {logging && item.opportunityId && (
        <LogTouch
          org={org}
          opportunityId={item.opportunityId}
          company={item.title}
          onDone={(res) => {
            setLogging(false);
            onLogged(res);
          }}
          onCancel={() => setLogging(false)}
        />
      )}
      </article>
    </SwipeRow>
  );
}

/**
 * The one-step version of the opportunity page's Log activity form: what
 * channel, which way, and an optional note. It writes through the same action,
 * so the stage moves forward and replies become outcomes exactly as they do
 * there. The server revalidates this page, so a resolved item leaves the queue
 * because it is resolved, not because the browser hid it.
 */
function LogTouch({
  org,
  opportunityId,
  company,
  onDone,
  onCancel,
}: {
  org: string;
  opportunityId: string;
  company: string;
  onDone: (res: Result) => void;
  onCancel: () => void;
}) {
  const [channel, setChannel] = useState("linkedin");
  const [direction, setDirection] = useState<"outbound" | "inbound">("outbound");
  const [note, setNote] = useState("");
  const [error, setError] = useState<Result>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const res = await logActivityAction(org, opportunityId, {
        kind: channel === "phone" ? "call" : "message",
        channel,
        direction,
        body: note.trim() || undefined,
      });
      if (res.ok) onDone({ ok: true, message: `${company}: ${res.message ?? "Logged."}` });
      else setError({ ok: false, error: res.error });
    });

  return (
    <div className="mt-2.5 space-y-2 rounded-md border border-line bg-canvas p-2.5">
      <div className="flex flex-wrap gap-2">
        <Field label="Channel" className="min-w-[120px] flex-1">
          {(field) => (
            <Select {...field} value={channel} onChange={(e) => setChannel(e.target.value)} disabled={pending} className="h-8 text-ui">
              <option value="linkedin">LinkedIn</option>
              <option value="email">Email</option>
              <option value="phone">Phone</option>
              <option value="other">Other</option>
            </Select>
          )}
        </Field>
        <Field label="What happened" className="min-w-[120px] flex-1">
          {(field) => (
            <Select
              {...field}
              value={direction}
              onChange={(e) => setDirection(e.target.value === "inbound" ? "inbound" : "outbound")}
              disabled={pending}
              className="h-8 text-ui"
            >
              <option value="outbound">I reached out</option>
              <option value="inbound">They replied</option>
            </Select>
          )}
        </Field>
      </div>
      <Textarea
        aria-label="Note (optional)"
        placeholder="Note (optional)"
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        disabled={pending}
        className="text-ui"
      />
      <FormMessage result={error} />
      <div className="flex gap-1.5">
        <Button size="sm" variant="primary" onClick={submit} disabled={pending}>
          {pending ? "Logging…" : "Log it"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/* ── Snooze times, in the viewer's own clock ─────────────────────────────── */

function laterToday(): Date {
  return new Date(Date.now() + 4 * 3600_000);
}

function tomorrowMorning(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
}

function nextMonday(): Date {
  const d = new Date();
  const add = ((8 - d.getDay()) % 7) || 7;
  d.setDate(d.getDate() + add);
  d.setHours(9, 0, 0, 0);
  return d;
}
