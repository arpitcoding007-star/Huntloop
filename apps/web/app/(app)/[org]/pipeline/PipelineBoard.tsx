"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ChevronRight } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CompanyMark,
  Field,
  FormMessage,
  Input,
  Pager,
  PriorityBadge,
  ScrollRegion,
  Select,
  Sheet,
  SheetRow,
  useMedia,
  type Priority,
} from "@huntloop/ui";
import type { CompetitorOption } from "../../../../lib/data/competitors";
import type { PipelineExtra } from "../../../../lib/data/pipeline";
import type { Assignment } from "../../../../lib/data/team";
import { setOpportunityStatusAction } from "./actions";
import { sentenceCase } from "../../../../lib/sentence-case";

/**
 * The pipeline — the `opportunity_status` enum from `0003`, as a board.
 *
 * ── Why the columns are a subset, and why the rest are not hidden ────────
 *
 * The enum has eleven states. Eight of them are a pipeline — `discovered`
 * through `won` — and three are terminal or out of band: `lost`, `archived`,
 * and `ignore`-like states that would each add a column nobody drags into.
 * Rendering all eleven makes the board unreadable at the width a board is
 * useful; rendering eight and *dropping* the others would make an opportunity
 * disappear when it is marked lost, which is the worse failure. So the closed
 * states get one shared column at the end, and the count is honest.
 *
 * ── Why this is a select and not drag-and-drop ───────────────────────────
 *
 * A board implies dragging, and dragging that works properly is a keyboard
 * story, a touch story and a live-region story — A11Y-01/02/03 are in this
 * repo's history for a reason. A per-card stage select is operable by
 * everybody on day one and writes exactly the same column. When drag lands it
 * should be added alongside this control, not instead of it.
 */

/** In pipeline order. The order is the product's, not the enum's declaration. */
const STAGES = [
  { key: "discovered", label: "Discovered" },
  { key: "researching", label: "Researching" },
  { key: "qualified", label: "Qualified" },
  { key: "assigned", label: "Assigned" },
  { key: "contacted", label: "Contacted" },
  { key: "replied", label: "Replied" },
  { key: "meeting", label: "Meeting" },
  { key: "proposal", label: "Proposal" },
  { key: "won", label: "Won" },
] as const;

/** Everything that has left the pipeline, in one column rather than three. */
const CLOSED = ["lost", "archived"] as const;

const ALL_STATUSES = [...STAGES.map((s) => s.key), ...CLOSED] as const;

/** A stage as a person reads it: the menus used to show the stored value. */
function stageLabel(key: string): string {
  return STAGES.find((s) => s.key === key)?.label ?? sentenceCase(key);
}

export function PipelineBoard({
  org,
  opportunities,
  competitors = [],
  canWrite,
  extras = {},
  now,
}: {
  org: string;
  opportunities: Assignment[];
  /** For "lost to whom". Empty when the workspace has named none. */
  competitors?: CompetitorOption[];
  canWrite: boolean;
  /** Last touch, next step, sequence progress and value per opportunity. */
  extras?: Record<string, PipelineExtra>;
  /** The server's clock, so every age on the board is measured from one instant. */
  now: string;
}) {
  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);

  const columns = useMemo(() => {
    const byStage = new Map<string, Assignment[]>();
    for (const stage of STAGES) byStage.set(stage.key, []);
    byStage.set("closed", []);

    for (const o of opportunities) {
      const key = (CLOSED as readonly string[]).includes(o.status) ? "closed" : o.status;
      // A status the board does not know about still has to appear somewhere,
      // or an opportunity silently vanishes from the only screen that shows
      // the whole pipeline.
      (byStage.get(key) ?? byStage.get("closed"))!.push(o);
    }
    return byStage;
  }, [opportunities]);
  /* On a phone the stages are pages you swipe between, one at a time
     (design/mobile/PLAN.md §5.6), starting on the first stage with deals. */
  const phone = useMedia("(max-width: 1023.98px)");
  const stages = [...STAGES, { key: "closed", label: "Closed" } as const];
  const cardsFor = (key: string) => {
    const cards = columns.get(key) ?? [];
    return cards.length === 0 ? (
      <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-caption text-fg-muted">
        Nothing here
      </p>
    ) : (
      cards.map((o) => (
        <PipelineCard
          key={o.id}
          org={org}
          opportunity={o}
          competitors={competitors}
          canWrite={canWrite}
          extra={extras[o.id]}
          now={now}
          onResult={setResult}
        />
      ))
    );
  };

  if (phone) {
    const firstFull = stages.find((st) => (columns.get(st.key) ?? []).length > 0)?.key;
    return (
      <div className="space-y-3">
        <FormMessage result={result} />
        <Pager
          label="Pipeline stages"
          memoryKey="pipeline-stages"
          initial={firstFull}
          className="-mx-(--hl-gutter)"
          pages={stages.map((stage) => {
            const cards = columns.get(stage.key) ?? [];
            const value = cards.reduce((sum, o) => sum + (extras[o.id]?.valueCents ?? 0), 0);
            return {
              key: stage.key,
              label: stage.label,
              count: cards.length,
              content: (
                <div className="space-y-2 px-(--hl-gutter) pt-3">
                  {value > 0 && <p className="font-mono text-caption text-fg-muted">{money(value)} in this stage</p>}
                  {cardsFor(stage.key)}
                </div>
              ),
            };
          })}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FormMessage result={result} />

      {/*
        The board scrolls inside its own container. The page body must never
        scroll sideways — ten columns at a readable width exceed any viewport,
        and a horizontally scrolling document drags the sidebar off with it.

        ── `relative` is load-bearing, and `overflow-x-auto` alone is not ──

        `overflow` only clips descendants it is the containing block for. An
        absolutely positioned element resolves its containing block to the
        nearest *positioned* ancestor, so while this div was `static` every
        `sr-only` span inside the board — one per `PriorityBadge`, one per
        stage `<select>` label — hung off an ancestor further up and escaped
        the clip entirely. Each sits at the x-offset of its column, up to
        2,500px out, and the document grew to match.

        It is invisible in every direction you would normally look. The spans
        are screen-reader-only so nothing appears on screen; the computed
        styles all read correctly (this box `overflow-x: auto` at 364px,
        `main` above it `overflow-y: auto`, the shell above that
        `overflow: hidden`); and walking the tree for wide elements finds
        nothing, because the offenders are 1px wide. The only symptom is
        `documentElement.scrollWidth` — 2493 against a 412 viewport — and a
        page that really does scroll sideways, dragging the sidebar with it.

        Making this div `relative` gives those spans a containing block inside
        the scroller, so it clips them. The same reason there is no
        `-mx-6 … px-6` bleed to the page edge: it widens this box past its
        container and leaks the overflow a second way, for a cosmetic gain.

        `e2e/engage.spec.ts` asserts the page cannot scroll sideways, on both
        viewport projects — which is what turns this from a comment into
        something that stays true. It was the mobile project that caught it.
      */}
      <PipelineShape
        stages={stages.map((s) => {
          const cards = columns.get(s.key) ?? [];
          return { key: s.key, label: s.label, count: cards.length, cents: cards.reduce((sum, o) => sum + (extras[o.id]?.valueCents ?? 0), 0) };
        })}
      />
      <ScrollRegion label="Pipeline stages" className="relative snap-x snap-mandatory pb-4 @max-2xl:scroll-px-0">
        <div className="flex min-w-max gap-3">
          {[...STAGES, { key: "closed", label: "Closed" } as const].map((stage) => {
            const cards = columns.get(stage.key) ?? [];
            const value = cards.reduce((s, o) => s + (extras[o.id]?.valueCents ?? 0), 0);
            return (
              <section key={stage.key} id={`stage-${stage.key}`} className="w-[260px] shrink-0 snap-start @max-2xl:w-[calc(100cqw-3.5rem)]">
                <header className="flex items-center justify-between px-1 pb-2">
                  <h2 className="text-ui font-semibold text-fg">
                    {stage.label}
                  </h2>
                  <span className="font-mono text-caption text-fg-muted">
                    {cards.length}
                    {value > 0 && <span className="ml-1.5">· {money(value)}</span>}
                  </span>
                </header>

                <div className="space-y-2">{cardsFor(stage.key)}</div>
              </section>
            );
          })}
        </div>
      </ScrollRegion>
    </div>
  );
}

/**
 * Where deals are piling up, as a line of stops: one round count per stage,
 * in order, each bringing its column into view.
 *
 * It replaced ten equal bars (owner, 16 Dec 2026), which squeezed with the
 * window until the names read "Di…" and drew as pills. Each stop keeps a
 * minimum width, so a narrow window scrolls the line sideways rather than
 * cutting a name, and a wide one spreads it out. A phone never sees it: there
 * the stages are pager tabs that already carry their counts.
 */
function PipelineShape({ stages }: { stages: { key: string; label: string; count: number; cents: number }[] }) {
  const most = Math.max(1, ...stages.map((s) => s.count));
  const show = (key: string) => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(`stage-${key}`)?.scrollIntoView({ behavior: still ? "auto" : "smooth", inline: "start", block: "nearest" });
  };
  return (
    <Card>
    <ScrollRegion label="Deals in each stage" className="relative">
      <div role="group" aria-label="Deals in each stage" data-testid="pipeline-shape" className="relative flex min-w-max gap-1">
        {stages.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => show(s.key)}
            aria-label={`${s.label}: ${s.count}${s.cents > 0 ? `, ${money(s.cents)}` : ""}. Show this stage`}
            className="hl-focusable group/stop flex w-24 flex-1 flex-col rounded-md px-3 pt-3 pb-2.5 text-left transition-colors duration-(--hl-duration-fast) hover:bg-hover"
          >
            {/* Columns to one scale, so the stage where deals pile up is the tall one. */}
            <span aria-hidden className="flex h-16 items-end">
              <span
                className={`w-full rounded-t-sm transition-[filter] group-hover/stop:brightness-110 ${s.count === 0 ? "bg-surface-active" : s.key === "won" ? "bg-success" : s.key === "closed" ? "bg-ignore-dot" : "bg-brand-vivid"}`}
                style={{ height: s.count === 0 ? 3 : `${Math.max(8, (s.count / most) * 100)}%` }}
              />
            </span>
            <span aria-hidden className={`mt-2 text-heading leading-7 font-semibold ${s.count === 0 ? "text-fg-muted" : "text-fg"}`}>{s.count}</span>
            <span aria-hidden className="text-caption whitespace-nowrap text-fg-secondary group-hover/stop:text-fg">{s.label}</span>
            <span aria-hidden className="hl-tabular min-h-5 text-caption whitespace-nowrap text-fg-muted">{s.cents > 0 ? money(s.cents) : ""}</span>
          </button>
        ))}
      </div>
    </ScrollRegion>
    </Card>
  );
}

function PipelineCard({
  org,
  opportunity,
  competitors,
  canWrite,
  extra,
  now,
  onResult,
}: {
  org: string;
  opportunity: Assignment;
  competitors: CompetitorOption[];
  canWrite: boolean;
  extra: PipelineExtra | undefined;
  now: string;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
}) {
  const [pending, start] = useTransition();
  /* Choosing Lost asks why before it moves (0037). The select's own value
     stays on the current stage until the reason panel commits or is skipped,
     so cancelling leaves the card exactly where it was. */
  const [askingWhy, setAskingWhy] = useState(false);
  const [moving, setMoving] = useState(false);

  const move = (status: string, why?: { category: string | null; competitorId: string | null; reason: string }) =>
    start(async () => {
      const res = await setOpportunityStatusAction(org, opportunity.id, status, why ?? null);
      onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
      if (res.ok) setAskingWhy(false);
    });

  return (
    <Card tone="item" className="p-3">
      <Link
        href={`/${org}/opportunities/${opportunity.id}`}
        className="hl-focusable flex min-w-0 items-center gap-2 rounded-sm text-ui font-medium text-fg underline-offset-2 hover:underline pointer-coarse:-my-2 pointer-coarse:py-2"
      >
        <CompanyMark name={opportunity.company} size="sm" />
        <span className="truncate">{opportunity.company}</span>
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <PriorityBadge
          priority={opportunity.priority as Priority}
          reason={opportunity.priorityReason}
        />
        {opportunity.ownerId ? (
          <Badge variant="neutral">{opportunity.ownerIsYou ? "Yours" : "Assigned"}</Badge>
        ) : (
          <Badge variant="neutral">Unassigned</Badge>
        )}
        {extra?.valueCents ? (
          <span className="hl-tabular text-caption text-fg-secondary">{money(extra.valueCents)}</span>
        ) : null}
      </div>

      {extra && <CardFacts extra={extra} now={now} />}

      {/* Phone (design/mobile/AUDIT.md §4): "Move to…" opens a sheet of stages
          in 44px rows, not a native select squeezed into the card. */}
      {canWrite && (
        <>
          <button
            type="button"
            disabled={pending}
            onClick={() => setMoving(true)}
            className="hl-focusable mt-2 flex min-h-11 w-full items-center justify-between rounded-(--hl-radius-control) border border-line px-3 text-ui text-fg-secondary lg:hidden"
          >
            <span>
              Move to… <span className="text-fg-muted">· now {stageLabel(opportunity.status)}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 text-fg-faint" />
          </button>
          <Sheet open={moving} onClose={() => setMoving(false)} title={`Move ${opportunity.company}`}>
            {ALL_STATUSES.map((st) => (
              <SheetRow
                key={st}
                label={stageLabel(st)}
                selected={st === opportunity.status}
                disabled={pending || st === opportunity.status}
                onClick={() => {
                  setMoving(false);
                  if (st === "lost") setAskingWhy(true);
                  else move(st);
                }}
              />
            ))}
          </Sheet>
        </>
      )}
      {canWrite && (
        <label className="mt-2 block max-lg:hidden">
          <span className="sr-only">Stage for {opportunity.company}</span>
          <Select
            value={opportunity.status}
            disabled={pending}
            className="mt-0 h-9 text-caption"
            onChange={(e) => {
              if (e.target.value === "lost") {
                setAskingWhy(true);
                return;
              }
              move(e.target.value);
            }}
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {stageLabel(s)}
              </option>
            ))}
          </Select>
        </label>
      )}

      {canWrite && askingWhy && (
        <LostReason
          company={opportunity.company}
          competitors={competitors}
          pending={pending}
          onCommit={(why) => move("lost", why)}
          onSkip={() => move("lost")}
          onCancel={() => setAskingWhy(false)}
        />
      )}
    </Card>
  );
}

const CHANNEL: Record<string, string> = {
  email: "email",
  linkedin: "LinkedIn",
  phone: "phone",
  meeting: "meeting",
  chat: "chat",
  other: "other",
};

/** "today", "1 day ago", "12 days ago" — whole days on the server's clock. */
function ago(iso: string, now: string): string {
  const days = Math.max(0, Math.floor((Date.parse(now) - Date.parse(iso)) / 86_400_000));
  return days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
}

function due(iso: string, now: string): { text: string; late: boolean } {
  const days = Math.floor((Date.parse(iso) - Date.parse(now)) / 86_400_000);
  if (days < 0) return { text: `overdue ${-days} ${days === -1 ? "day" : "days"}`, late: true };
  if (days === 0) return { text: "due today", late: false };
  return { text: `due in ${days} ${days === 1 ? "day" : "days"}`, late: false };
}

/**
 * Whether the deal is moving, in three short lines: the last touch (which way,
 * on what, how long ago), the next step and when it is due, and how far an
 * active sequence has got. A line with nothing to say is left out rather than
 * filled with a dash.
 */
function CardFacts({ extra, now }: { extra: PipelineExtra; now: string }) {
  const step = extra.nextStep ? (extra.nextStepDueAt ? due(extra.nextStepDueAt, now) : null) : null;
  return (
    <dl className="mt-2 space-y-0.5 text-caption leading-[1.45]">
      <div className="flex gap-1.5">
        <dt className="shrink-0 text-fg-muted">Last touch</dt>
        <dd className="min-w-0 truncate text-fg-secondary">
          {extra.lastTouch
            ? `${extra.lastTouch.direction === "inbound" ? "They replied" : "Reached out"} · ${CHANNEL[extra.lastTouch.channel] ?? extra.lastTouch.channel} · ${ago(extra.lastTouch.at, now)}`
            : "None yet"}
        </dd>
      </div>
      {extra.nextStep && (
        <div className="flex gap-1.5">
          <dt className="shrink-0 text-fg-muted">Next</dt>
          <dd className="min-w-0 truncate text-fg-secondary" title={extra.nextStep}>
            {extra.nextStep}
            {step && <span className={step.late ? "text-warning-text" : "text-fg-muted"}> · {step.text}</span>}
          </dd>
        </div>
      )}
      {extra.sequence && (
        <div className="flex gap-1.5">
          <dt className="shrink-0 text-fg-muted">Sequence</dt>
          <dd className="text-fg-secondary">
            {extra.sequence.sent}/{extra.sequence.total} emails sent
          </dd>
        </div>
      )}
    </dl>
  );
}

function money(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}

const LOSS_REASONS = [
  { value: "no_response", label: "They stopped responding" },
  { value: "chose_competitor", label: "Chose a competitor" },
  { value: "no_budget", label: "No budget" },
  { value: "timing", label: "Wrong time" },
  { value: "no_need", label: "No real need" },
  { value: "missing_capability", label: "Needed something we do not offer" },
  { value: "not_a_fit", label: "Not a fit after all" },
  { value: "wrong_contact", label: "Never reached the right person" },
  { value: "other", label: "Something else" },
];

/**
 * Why a deal was lost — asked at the moment it is lost, when the answer is
 * still remembered. Skippable, because a forced field gets "other".
 */
function LostReason({
  company,
  competitors,
  pending,
  onCommit,
  onSkip,
  onCancel,
}: {
  company: string;
  competitors: CompetitorOption[];
  pending: boolean;
  onCommit: (why: { category: string | null; competitorId: string | null; reason: string }) => void;
  onSkip: () => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState("no_response");
  const [competitorId, setCompetitorId] = useState("");
  const [reason, setReason] = useState("");

  return (
    <div className="mt-3 space-y-2 rounded-md border border-line bg-canvas p-2.5">
      <p className="text-caption text-fg-secondary">Why was {company} lost?</p>
      <Field label="Reason">
        {(field) => (
          <Select {...field} value={category} disabled={pending} className="mt-1 h-9 text-caption" onChange={(e) => setCategory(e.target.value)}>
            {LOSS_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {category === "chose_competitor" && competitors.length > 0 && (
        <Field label="To whom">
          {(field) => (
            <Select {...field} value={competitorId} disabled={pending} className="mt-1 h-9 text-caption" onChange={(e) => setCompetitorId(e.target.value)}>
              <option value="">Not sure</option>
              {competitors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field label={category === "missing_capability" ? "What did they need?" : "Detail (optional)"}>
        {(field) => (
          <Input {...field} value={reason} maxLength={1000} disabled={pending} className="mt-1 h-9 text-caption" onChange={(e) => setReason(e.target.value)} />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="primary"
          disabled={pending}
          onClick={() => onCommit({ category, competitorId: competitorId || null, reason })}
        >
          {pending ? "Saving…" : "Mark lost"}
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={onSkip}>
          Skip
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
