import Link from "next/link";
import type { ComponentType } from "react";
import { ArrowRight, CalendarCheck, MessageSquareText, Reply, Search, Target, Trophy } from "lucide-react";
import { nextStop, type LoopCounts, type LoopStop } from "../../../../lib/pictures/loop";

/**
 * The week as one picture: a closed track with six stops, in the order work
 * moves through them, and the next thing to do in the middle. It replaced
 * seven number cards (owner, 15 Dec 2026).
 *
 * The figures are the week's own events, so a later stop can be larger than
 * an earlier one. That is why the track only says whether a stop was reached,
 * and draws no share or rate between two stops.
 */

interface Stop {
  key: LoopStop;
  label: string;
  path: string;
  /** Where the middle sends you, when that is not the stop's own screen. */
  nextPath?: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  /** The middle's words while this is the first stop nothing has reached. */
  next: string;
  cta: string;
}

const STOPS: readonly Stop[] = [
  { key: "discovered", label: "Found", path: "opportunities", icon: Target, nextPath: "sources", next: "Nothing found yet", cta: "Check your sources" },
  { key: "researched", label: "Researched", path: "companies", nextPath: "analyze", icon: Search, next: "Nothing researched yet", cta: "Research a company" },
  { key: "contacted", label: "Contacted", path: "outreach", icon: MessageSquareText, next: "Nobody contacted yet", cta: "Open outreach" },
  { key: "replied", label: "Replied", path: "inbox", icon: Reply, next: "No reply yet", cta: "Open inbox" },
  { key: "meetings", label: "Meetings", path: "pipeline", icon: CalendarCheck, next: "No meeting yet", cta: "Open pipeline" },
  { key: "won", label: "Won", path: "pipeline", icon: Trophy, next: "No deal won yet", cta: "Open pipeline" },
];

/* Each stop's place on the track: along the top, then back along the bottom. */
const PLACE = [
  "col-start-1 row-start-1",
  "col-start-2 row-start-1",
  "col-start-3 row-start-1",
  "col-start-3 row-start-3",
  "col-start-2 row-start-3",
  "col-start-1 row-start-3",
];

/* The piece of track that leads into each stop. The first is the way back
   round from Won to Found. Positions are the columns' centres: 1/6, 3/6, 5/6. */
const TRACK = [
  "top-0 bottom-0 left-2 right-[83.333%] rounded-l-lg border-y-4 border-l-4",
  "top-0 left-[16.667%] right-1/2 border-t-4",
  "top-0 left-1/2 right-[16.667%] border-t-4",
  "top-0 bottom-0 left-[83.333%] right-2 rounded-r-lg border-y-4 border-r-4",
  "bottom-0 left-1/2 right-[16.667%] border-t-4",
  "bottom-0 left-[16.667%] right-1/2 border-t-4",
];

export function LoopPicture({ org, counts }: { org: string; counts: LoopCounts }) {
  const next = nextStop(counts);
  const nextInfo = STOPS.find((s) => s.key === next);

  return (
    <div data-testid="loop-picture" className="relative">
      {/* 4.875rem is a stop's words plus half its tile, so the track runs
          through the middle of the tiles. */}
      <div aria-hidden className="absolute inset-x-0 top-[calc(4.875rem-2px)] bottom-[calc(4.875rem-2px)]">
        {TRACK.map((cls, i) => {
          const reached = i === 0 ? counts.won > 0 : counts[STOPS[i]!.key] > 0;
          return (
            <span
              key={cls}
              className={`absolute ${cls} transition-[border-color,opacity] duration-(--hl-duration-base) motion-safe:starting:opacity-0 ${
                reached ? "border-brand-vivid" : "border-surface-active"
              }`}
              style={{ transitionDelay: `${i * 90}ms` }}
            />
          );
        })}
      </div>

      <ol className="relative grid grid-cols-3 grid-rows-[auto_minmax(6.5rem,auto)_auto]">
        {STOPS.map((s, i) => {
          const value = counts[s.key];
          const top = i < 3;
          const Icon = s.icon;
          return (
            <li key={s.key} className={`min-w-0 ${PLACE[i]}`}>
              <Link
                href={`/${org}/${s.path}`}
                className={`hl-focusable group/stop flex items-center rounded-md ${top ? "flex-col" : "flex-col-reverse"}`}
              >
                <span className="flex h-13.5 flex-col items-center justify-center">
                  <span className={`hl-tabular text-metric-sm leading-7 font-medium ${value > 0 ? "text-fg" : "text-fg-muted"}`}>{value}</span>
                  <span className="text-caption text-fg-secondary group-hover/stop:text-fg">{s.label}</span>
                </span>
                <span
                  className={`flex size-12 items-center justify-center rounded-md transition-colors duration-(--hl-duration-fast) ${
                    value > 0
                      ? "bg-brand text-brand-ink"
                      : s.key === next
                        ? "bg-panel text-brand-text ring-2 ring-brand-vivid ring-inset"
                        : "bg-surface-active text-fg-secondary group-hover/stop:text-fg"
                  }`}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      {/* The middle sits over the grid's empty row, inside the track. */}
      <div className="absolute inset-x-6 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1 text-center">
        <p className="text-lead leading-6 font-semibold text-fg">{nextInfo ? nextInfo.next : "Every step moved this week"}</p>
        <Link
          href={`/${org}/${nextInfo?.nextPath ?? nextInfo?.path ?? "pipeline"}`}
          className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-ui font-medium text-brand-text hover:underline"
        >
          {nextInfo?.cta ?? "Open pipeline"}
          <ArrowRight aria-hidden className="size-3.5" strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}
