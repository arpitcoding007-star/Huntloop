"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronRight, PenLine } from "lucide-react";
import { Button, Card, ClaimBadge, PriorityWord } from "@huntloop/ui";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";

/**
 * Home's first screen (design/interaction-and-depth/SPEC.md, mockup
 * design/mockups/iso-dark/home-v4-1-home-dark.png): two cards side by side,
 * level at the top and the bottom (owner, 8 Dec: "why aren't the two on the
 * same line?").
 *
 * Left, what is waiting: the four priority counts as tiles that filter the
 * opportunity list, then the queue's first items as rows. Right, the why-now
 * of the selected row, so the reason for an item sits beside the item and
 * not one page away. Selecting a row never navigates; the card's first button
 * does, and the row's chevron says the item opens from there.
 *
 * Below the container's 4xl width the cards stack, the list first.
 */

type Counts = { hot: number; warm: number; watch: number; ignore: number };

const PRIORITIES = ["hot", "warm", "watch", "ignore"] as const;
const PRIORITY_WORD: Record<(typeof PRIORITIES)[number], string> = {
  hot: "Hot",
  warm: "Warm",
  watch: "Watch",
  ignore: "Ignore",
};
const PRIORITY_DOT: Record<(typeof PRIORITIES)[number], string> = {
  hot: "bg-hot-dot",
  warm: "bg-warm-dot",
  watch: "bg-watch-dot",
  ignore: "bg-ignore-dot",
};
const PRIORITY_TEXT: Record<(typeof PRIORITIES)[number], string> = {
  hot: "text-hot",
  warm: "text-warm",
  watch: "text-watch",
  ignore: "text-ignore",
};

/** The score's band, in the same steps and colours as ScorePill. */
function band(score: number): { word: string; className: string } {
  if (score >= 90) return { word: "Exceptional", className: "text-[var(--hl-score-excellent-text)]" };
  if (score >= 70) return { word: "Strong", className: "text-success-text" };
  if (score >= 40) return { word: "Fair", className: "text-warning-text" };
  return { word: "Weak", className: "text-danger-text" };
}

/** The tone of an item's one-line status, as text colour (SPEC §5). */
const TONE_TEXT: Record<NeedsYouItem["tone"], string> = {
  danger: "text-danger-text",
  warning: "text-warning-text",
  success: "text-success-text",
  ai: "text-ai-text",
  info: "text-fg-secondary",
  neutral: "text-fg-secondary",
};
const TONE_DOT: Record<NeedsYouItem["tone"], string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  success: "bg-success",
  ai: "bg-ai",
  info: "bg-fg-muted",
  neutral: "bg-fg-muted",
};

export function HomeFocus({
  org,
  items,
  total,
  counts,
  canWrite,
}: {
  org: string;
  items: NeedsYouItem[];
  total: number;
  counts: Counts;
  canWrite: boolean;
}) {
  const [selectedKey, setSelectedKey] = useState(items[0]?.key ?? null);
  const selected = items.find((i) => i.key === selectedKey) ?? items[0] ?? null;

  return (
    <section aria-label="Needs you" className="grid gap-5 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @4xl:items-stretch">
      <Card className="flex min-w-0 flex-col p-5 @2xl:p-6">
        <div className="flex min-h-8 items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-fg">Waiting for you · {total}</h2>
          <Link
            href={`/${org}/needs-you`}
            className="hl-focusable hl-hit inline-flex items-center gap-1.5 rounded-sm text-ui font-medium text-brand-text hover:underline hover:underline-offset-3"
          >
            {total > items.length ? `See all ${total}` : "Open the queue"}
            <ArrowRight aria-hidden className="size-3.5" strokeWidth={2} />
          </Link>
        </div>

        {/* Tiles, not bare numbers: each one filters the opportunity list
            (SPEC §2 rule 4). */}
        <ul className="mt-4 grid grid-cols-2 gap-2 @md:grid-cols-4" aria-label="Opportunities by priority">
          {PRIORITIES.map((p) => (
            <li key={p} className="min-w-0">
              <Link
                href={`/${org}/opportunities?priority=${p}`}
                aria-label={`${counts[p]} ${PRIORITY_WORD[p]}, open the list`}
                className="hl-focusable flex min-h-16 flex-col justify-center gap-0.5 rounded-md bg-well px-3 py-2 transition-[background-color,box-shadow] duration-(--hl-duration-fast) hover:bg-surface-hover hover:shadow-raised active:shadow-inset"
              >
                <span className="hl-tabular text-xl leading-7 font-normal text-fg">{counts[p]}</span>
                <span className={`inline-flex items-center gap-1.5 truncate text-caption font-medium ${PRIORITY_TEXT[p]}`}>
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${PRIORITY_DOT[p]}`} />
                  {PRIORITY_WORD[p]}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <ul className="mt-3 flex flex-col gap-2" aria-label="Waiting for you">
          {items.map((item) => {
            const on = item.key === selected?.key;
            const b = typeof item.score === "number" ? band(item.score) : null;
            return (
              <li key={item.key}>
                <button
                  type="button"
                  aria-current={on ? "true" : undefined}
                  aria-controls="home-why-now"
                  onClick={() => setSelectedKey(item.key)}
                  className={[
                    "hl-focusable group/row relative flex min-h-15 w-full items-center gap-3 overflow-hidden rounded-md py-2.5 pr-2.5 pl-4 text-left",
                    "transition-[background-color,box-shadow] duration-(--hl-duration-fast) active:shadow-inset",
                    on
                      ? "bg-surface-hover shadow-raised before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-r-sm before:bg-brand"
                      : "bg-well hover:bg-surface-hover hover:shadow-raised",
                  ].join(" ")}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={`truncate text-ui text-fg ${on ? "font-semibold" : "font-medium"}`}>{item.title}</span>
                    <span className={`inline-flex min-w-0 items-center gap-1.5 text-caption ${TONE_TEXT[item.tone]}`}>
                      <span aria-hidden className={`size-2 shrink-0 rounded-full ${TONE_DOT[item.tone]}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                  </span>
                  {b && (
                    <span className={`shrink-0 text-right leading-tight ${b.className}`}>
                      <span className="hl-tabular block text-ui font-semibold">{item.score}</span>
                      <span className="block text-micro font-medium">{b.word}</span>
                    </span>
                  )}
                  <ChevronRight
                    aria-hidden
                    className="size-4 shrink-0 text-fg-muted transition-transform duration-(--hl-duration-fast) group-hover/row:translate-x-0.5 group-hover/row:text-fg"
                    strokeWidth={1.75}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card id="home-why-now" aria-live="polite" className="flex min-w-0 flex-col p-5 @2xl:p-6">
        <div className="flex min-h-8 items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-fg">Why now</h2>
        </div>
        {selected && <Detail org={org} item={selected} canWrite={canWrite} />}
      </Card>
    </section>
  );
}

function Detail({ org, item, canWrite }: { org: string; item: NeedsYouItem; canWrite: boolean }) {
  const opportunityHref = item.opportunityId ? `/${org}/opportunities/${item.opportunityId}` : null;
  const whyNow = item.context?.whyNow ?? null;
  const writtenAt = item.context?.whyNowWrittenAt ?? null;
  const buyer = item.context?.buyer ?? null;
  /* The verdict as its own word, unless the label already says it ("Hot · Hot"). */
  const showPriority = Boolean(item.priority) && item.group !== "workspace" && item.label.toLowerCase() !== item.priority;

  return (
    <div className="mt-3 flex flex-1 flex-col">
      <p className="flex flex-wrap items-center gap-x-1.5 text-caption text-fg-muted">
        {showPriority && item.priority && <PriorityWord priority={item.priority} />}
        {showPriority && <span aria-hidden>·</span>}
        <span>{item.label}</span>
        {writtenAt && (
          <>
            <span aria-hidden>·</span>
            <span>
              {new Date(writtenAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
            </span>
          </>
        )}
      </p>
      <h3 className="mt-1.5 text-lg leading-snug font-medium text-fg">{item.title}</h3>
      <p className="mt-2 max-w-[68ch] text-ui leading-relaxed text-fg-secondary">{item.why}</p>

      {(whyNow || item.context) && (
        <ul className="mt-4 flex flex-col gap-2">
          {whyNow && (
            <li className="flex min-h-12 items-start gap-3 rounded-md bg-well px-4 py-3">
              {/* Model prose, so it carries the inference label (PANEL-103). */}
              <span className="min-w-0 flex-1 text-ui leading-relaxed text-fg">{whyNow}</span>
              <span className="shrink-0 pt-0.5">
                <ClaimBadge kind="inference" />
              </span>
            </li>
          )}
          {item.context && (
            <li>
              {buyer ? (
                <div className="flex min-h-12 items-center gap-3 rounded-md bg-well px-4 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-ui text-fg">
                    Reach {buyer.name}
                    {buyer.title && <span className="text-fg-muted">, {buyer.title}</span>}
                  </span>
                </div>
              ) : opportunityHref ? (
                <Link
                  href={`${opportunityHref}#decision-makers`}
                  className="hl-focusable group/row flex min-h-12 items-center gap-3 rounded-md bg-well px-4 py-2.5 transition-[background-color,box-shadow] duration-(--hl-duration-fast) hover:bg-surface-hover hover:shadow-raised"
                >
                  <span className="min-w-0 flex-1 truncate text-ui text-fg">No contact yet, find one</span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted group-hover/row:translate-x-0.5" strokeWidth={1.75} />
                </Link>
              ) : null}
            </li>
          )}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
        <Button variant="neutral" href={item.href} linkComponent={Link} className="font-semibold">
          {item.actionLabel}
          <ChevronRight aria-hidden className="size-4" strokeWidth={2} />
        </Button>
        {canWrite && item.context && opportunityHref && (
          <Button variant="neutral" icon={PenLine} href={`${opportunityHref}?ask=write#ask`} linkComponent={Link}>
            Draft
          </Button>
        )}
      </div>
    </div>
  );
}
