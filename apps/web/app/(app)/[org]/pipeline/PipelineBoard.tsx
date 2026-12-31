"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowUpRight, Check, Ellipsis } from "lucide-react";
import { Button, FormMessage, Menu, Modal, PriorityWord, type Priority } from "@huntloop/ui";
import type { CompetitorOption } from "../../../../lib/data/competitors";
import type { PipelineExtra } from "../../../../lib/data/pipeline";
import type { Assignment } from "../../../../lib/data/team";
import { sentenceCase } from "../../../../lib/sentence-case";
import { setOpportunityStatusAction } from "./actions";
import { LostReason } from "./LostReason";

/**
 * The pipeline: the `opportunity_status` enum from `0003`, as a board
 * (design/calm/mock/1).
 *
 * A card moves three ways, all writing the same column: drag it, press "Move
 * to" for the next stage, or pick any stage from its menu. The last two are
 * the ones a keyboard, a screen reader and a phone use, so dragging is never
 * the only way.
 *
 * Nine stages are lanes. What has left the pipeline (lost, archived) shares
 * one at the end, so a deal never disappears by being lost, and a status the
 * board does not know lands there rather than nowhere.
 */

/** In pipeline order. The order is the product's, not the enum's declaration. */
const STAGES = ["discovered", "researching", "qualified", "assigned", "contacted", "replied", "meeting", "proposal", "won"] as const;
const CLOSED = ["lost", "archived"] as const;
const ALL = [...STAGES, ...CLOSED] as const;
const LANES = [...STAGES, "closed"] as const;
/** Cards a lane shows before "27 more". */
const FIRST = 3;

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;
type Why = { category: string | null; competitorId: string | null; reason: string };

/** Where a card goes next, in the order the work happens. Assigning is a choice of person, so it is skipped. */
function nextStage(status: string): string | null {
  const order = STAGES.filter((s) => s !== "assigned");
  const at = status === "assigned" ? order.indexOf("qualified") : order.indexOf(status as (typeof order)[number]);
  return at < 0 ? null : (order[at + 1] ?? null);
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
  const [result, setResult] = useState<Result>(null);
  const [, start] = useTransition();
  /* Where a card was put a moment ago, until the server says the same. */
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [seen, setSeen] = useState(opportunities);
  if (seen !== opportunities) {
    setSeen(opportunities);
    setMoved({});
  }
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  /* Choosing Lost asks why before it moves (0037), so cancelling leaves the card where it was. */
  const [asking, setAsking] = useState<Assignment | null>(null);
  const board = useRef<HTMLDivElement>(null);

  const lanes = useMemo(() => {
    const by = new Map<string, Assignment[]>(LANES.map((k) => [k, []]));
    for (const o of opportunities) {
      const status = moved[o.id] ?? o.status;
      const lane = by.get(status) ?? by.get("closed")!;
      if (moved[o.id]) lane.unshift(o);
      else lane.push(o);
    }
    return by;
  }, [opportunities, moved]);

  /* The board opens on Qualified, where the work with people starts. What is
     only found or being researched is one swipe back. */
  const later = LANES.slice(2).some((k) => lanes.get(k)!.length > 0);
  useEffect(() => {
    const el = board.current;
    const lane = el?.querySelector<HTMLElement>('[data-lane="qualified"]');
    if (el && lane && later) el.scrollLeft = lane.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft);
  }, []); // where it opens, once

  const move = (o: Assignment, status: string, why?: Why) => {
    setAsking(null);
    setResult(null);
    setMoved((m) => ({ ...m, [o.id]: status }));
    start(async () => {
      const res = await setOpportunityStatusAction(org, o.id, status, why ?? null);
      setResult(res.ok ? { ok: true, message: res.message ?? `${o.company} moved to ${sentenceCase(status)}.` } : { ok: false, error: res.error });
      if (!res.ok) setMoved(({ [o.id]: _, ...rest }) => rest);
    });
  };
  const choose = (o: Assignment, status: string) => (status === "lost" ? setAsking(o) : move(o, status));
  const drop = (lane: string) => {
    const o = opportunities.find((x) => x.id === drag);
    setDrag(null);
    setOver(null);
    if (o && !lanes.get(lane)!.includes(o)) choose(o, lane === "closed" ? "lost" : lane);
  };

  return (
    <>
      <FormMessage result={result} className="mb-3" />
      {/* It scrolls inside itself; the page never does. `relative`, so the
          hidden words on far lanes are clipped here too. */}
      <div ref={board} role="region" aria-label="Pipeline stages" tabIndex={0} className="c-bd hl-focusable relative">
        {LANES.map((key) => {
          const cards = lanes.get(key)!;
          /* Few workspaces use Assigned as a stage; it takes a lane once something is in it. */
          if (key === "assigned" && cards.length === 0) return null;
          const shown = opened.has(key) ? cards : cards.slice(0, FIRST);
          const label = key === "closed" ? "Closed" : sentenceCase(key);
          return (
            <section
              key={key}
              data-lane={key}
              aria-label={label}
              className="c-lane"
              data-over={over === key ? "" : undefined}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                if (over !== key) setOver(key);
              }}
              onDrop={(e) => {
                e.preventDefault();
                drop(key);
              }}
            >
              <div className="c-body flex px-1.5 py-1">
                <h2 className="c-hd">{label}</h2>
                <span className="hl-tabular c-sec ml-auto">{cards.length}</span>
              </div>
              {shown.map((o) => (
                <DealCard
                  key={o.id}
                  org={org}
                  deal={o}
                  status={moved[o.id] ?? o.status}
                  extra={extras[o.id]}
                  canWrite={canWrite}
                  now={now}
                  onChoose={(status) => choose(o, status)}
                  onDrag={setDrag}
                  onDragEnd={() => {
                    setDrag(null);
                    setOver(null);
                  }}
                />
              ))}
              {cards.length > shown.length && (
                <button type="button" onClick={() => setOpened((s) => new Set(s).add(key))} className="c-sm c-sec hl-focusable self-start rounded-control px-1.5 py-1 hover:text-fg">
                  {cards.length - shown.length} more
                </button>
              )}
            </section>
          );
        })}
      </div>

      <Modal open={asking !== null} onClose={() => setAsking(null)} title={asking ? `Why was ${asking.company} lost?` : "Why was it lost?"} size="sm">
        {asking && <LostReason competitors={competitors} pending={false} onCommit={(why) => move(asking, "lost", why)} onSkip={() => move(asking, "lost")} onCancel={() => setAsking(null)} />}
      </Modal>
    </>
  );
}

function DealCard({
  org,
  deal: o,
  status,
  extra,
  canWrite,
  now,
  onChoose,
  onDrag,
  onDragEnd,
}: {
  org: string;
  deal: Assignment;
  status: string;
  extra: PipelineExtra | undefined;
  canWrite: boolean;
  now: string;
  onChoose: (status: string) => void;
  onDrag: (id: string) => void;
  onDragEnd: () => void;
}) {
  const next = nextStage(status);
  const owner = o.ownerId ? (o.ownerIsYou ? "You own it" : `${o.ownerName ?? "A teammate"} owns it`) : "Nobody owns it yet";
  return (
    <article
      className="c-kcard group/deal relative"
      draggable={canWrite}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", o.company);
        e.dataTransfer.effectAllowed = "move";
        onDrag(o.id);
      }}
      onDragEnd={onDragEnd}
    >
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="c-mk">
          {o.company
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() ?? "")
            .join("")}
        </span>
        <Link href={`/${org}/opportunities/${o.id}`} draggable={false} className="hl-focusable c-body flex min-h-[38px] min-w-0 flex-1 items-center rounded-control leading-[1.25] font-semibold hover:underline">
          {o.company}
        </Link>
        <Menu
          label={`Stage for ${o.company}`}
          align="end"
          linkComponent={Link}
          header={<p className="c-sm c-sec">{owner}</p>}
          items={[
            ...(canWrite ? ALL.map((s) => ({ label: s === "lost" ? "Lost…" : sentenceCase(s), icon: s === status ? Check : undefined, disabled: s === status, onSelect: () => onChoose(s) })) : []),
            { label: "Open it", icon: ArrowUpRight, href: `/${org}/opportunities/${o.id}`, separated: canWrite },
          ]}
          trigger={(props) => (
            <button {...props} type="button" aria-label={`Move ${o.company} to another stage`} className="hl-focusable hl-hit absolute top-2 right-2 grid size-8 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-hover hover:text-fg focus-visible:opacity-100 aria-expanded:bg-hover aria-expanded:opacity-100 pointer-fine:bg-surface pointer-fine:opacity-0 pointer-fine:group-hover/deal:opacity-100">
              <Ellipsis aria-hidden className="size-[18px]" strokeWidth={2} />
            </button>
          )}
        />
      </div>
      <p className="c-sm c-sec">{noteFor(extra, now)}</p>
      <div className="c-sm flex items-center">
        <PriorityWord priority={o.priority as Priority} />
        {extra?.valueCents ? <span className="hl-tabular ml-auto font-semibold">{money(extra.valueCents)}</span> : null}
      </div>
      {canWrite && next && (
        <Button className="w-full text-[0.9375rem]" onClick={() => onChoose(next)} aria-label={`Move ${o.company} to ${sentenceCase(next)}`}>
          Move to {sentenceCase(next)}
        </Button>
      )}
    </article>
  );
}

const plural = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/**
 * Whether the deal is moving, in one line: a step that is due, else the last
 * thing that happened, and how far a running sequence has got.
 */
function noteFor(extra: PipelineExtra | undefined, now: string): string {
  const age = (iso: string) => Math.floor((Date.parse(now) - Date.parse(iso)) / 86_400_000);
  if (extra?.nextStep) {
    const late = extra.nextStepDueAt ? age(extra.nextStepDueAt) : null;
    return `${extra.nextStep}${late === null ? "" : late > 0 ? `, ${plural(late)} late` : late === 0 ? ", due today" : `, due in ${plural(-late)}`}`;
  }
  const sent = extra?.sequence ? `, ${extra.sequence.sent} of ${extra.sequence.total} emails sent` : "";
  const last = extra?.lastTouch;
  if (!last) return `No message yet${sent}`;
  const days = age(last.at);
  const when = days <= 0 ? "today" : `${days}d`;
  return `${last.direction === "inbound" ? "They answered" : "Waiting for an answer"}, ${when}${sent}`;
}

function money(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}
