import Link from "next/link";
import type { ComponentType } from "react";
import { ArrowRight, CalendarCheck, MessageSquareText, Reply, Search, Target, Trophy } from "lucide-react";
import { nextStop, type LoopCounts, type LoopStop } from "../../../../lib/pictures/loop";

/**
 * The week as one picture: a straight track with six stops, in the order work
 * moves through them, blue as far as the week got, and the next thing to do
 * under the first stop it did not reach. It replaced seven number cards
 * (owner, 15 Dec 2026), and on 16 Dec a closed loop whose empty middle wasted
 * a desktop's width and crowded a phone's.
 *
 * One list, two layouts, chosen by the card's own width: a row of six where
 * there is room for six names (`@xl`), a column on anything narrower, so a
 * stop never has to shorten its name or number.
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

export function LoopPicture({ org, counts }: { org: string; counts: LoopCounts }) {
  const next = nextStop(counts);
  const nextIndex = STOPS.findIndex((s) => s.key === next);
  const reached = (i: number) => counts[STOPS[i]!.key] > 0;

  const callout = (info: Stop | undefined, align: string) => (
    <div className={`flex flex-col gap-0.5 rounded-md bg-surface-active/60 px-4 py-3 ${align}`}>
      <p className="text-ui leading-5 font-semibold text-fg">{info ? info.next : "Every step moved this week"}</p>
      <Link
        href={`/${org}/${info?.nextPath ?? info?.path ?? "pipeline"}`}
        className="hl-focusable hl-hit inline-flex items-center gap-1 self-start rounded-sm text-ui font-medium text-brand-text hover:underline @xl:self-center"
      >
        {info?.cta ?? "Open pipeline"}
        <ArrowRight aria-hidden className="size-3.5" strokeWidth={2} />
      </Link>
    </div>
  );

  /* Under the next stop on a row, kept inside the card at either end. */
  const rowAlign =
    nextIndex === 0
      ? "@xl:left-0"
      : nextIndex === STOPS.length - 1
        ? "@xl:right-0"
        : "@xl:left-1/2 @xl:-translate-x-1/2";

  return (
    <div data-testid="loop-picture" className="@container">
      <ol className={`relative flex flex-col @xl:grid @xl:grid-cols-6 ${nextIndex >= 0 ? "@xl:pb-24" : ""}`}>
        {STOPS.map((s, i) => {
          const value = counts[s.key];
          const Icon = s.icon;
          const isNext = i === nextIndex;
          const into = i > 0 && reached(i);
          const outOf = i < STOPS.length - 1 && reached(i + 1);
          return (
            <li key={s.key} className="relative min-w-0">
              {/* The track: the half leading in and the half leading out,
                  blue where the stop at its far end was reached. Vertical in
                  a column, horizontal in a row. */}
              {i > 0 && (
                <span aria-hidden className={`absolute left-[1.375rem] top-0 h-7 w-1 -translate-x-1/2 @xl:left-0 @xl:top-[1.375rem] @xl:h-1 @xl:w-1/2 @xl:translate-x-0 @xl:-translate-y-1/2 ${into ? "bg-brand-vivid" : "bg-surface-active"}`} />
              )}
              {i < STOPS.length - 1 && (
                <span aria-hidden className={`absolute left-[1.375rem] top-7 bottom-0 w-1 -translate-x-1/2 @xl:bottom-auto @xl:left-1/2 @xl:top-[1.375rem] @xl:h-1 @xl:w-1/2 @xl:translate-x-0 @xl:-translate-y-1/2 ${outOf ? "bg-brand-vivid" : "bg-surface-active"}`} />
              )}
              <Link
                href={`/${org}/${s.path}`}
                className="hl-focusable group/stop relative flex min-h-14 items-center gap-3 rounded-md py-1.5 @xl:flex-col @xl:gap-2 @xl:py-0"
              >
                <span
                  className={`relative flex size-11 shrink-0 items-center justify-center rounded-md transition-colors duration-(--hl-duration-fast) ${
                    value > 0
                      ? "bg-brand text-brand-ink"
                      : isNext
                        ? "bg-panel text-brand-text ring-2 ring-brand-vivid ring-inset"
                        : "bg-surface-active text-fg-secondary group-hover/stop:text-fg"
                  }`}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="flex flex-1 items-center justify-between gap-3 @xl:flex-col-reverse @xl:gap-0">
                  <span className="text-ui text-fg-secondary group-hover/stop:text-fg @xl:text-caption">{s.label}</span>
                  <span className={`hl-tabular text-metric-sm leading-7 font-medium ${value > 0 ? "text-fg" : "text-fg-muted"}`}>{value}</span>
                </span>
              </Link>
              {isNext && (
                <div className={`pb-2 pl-14 @xl:absolute @xl:top-full @xl:w-60 @xl:pt-4 @xl:pb-0 @xl:pl-0 @xl:text-center ${rowAlign}`}>
                  {callout(STOPS[i], "")}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {nextIndex < 0 && <div className="mt-4 flex justify-center">{callout(undefined, "items-center text-center")}</div>}
    </div>
  );
}
