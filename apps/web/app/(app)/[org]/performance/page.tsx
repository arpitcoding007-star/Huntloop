import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BreakdownList,
  Card,
  CardBody,
  CardHeader,
  Delta,
  List,
  Note,
  PageHeader,
  SectionLabel,
  SegmentedNav,
  changeOf,
  type ChartTone,
} from "@huntloop/ui";
import { Download } from "lucide-react";
import { canAdmin, canSpend, currentViewer } from "../../../../lib/data/membership";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { getPerformance, type PerformanceScope } from "../../../../lib/data/performance";
import { personalize } from "../../../../lib/data/personalization";
import {
  MIN_SEGMENT,
  PERIODS,
  PERIOD_LABEL,
  type Funnel,
  type Insight,
  type Period,
  type TrendKey,
} from "../../../../lib/performance/compute";
import { getActivation } from "../../../../lib/data/activation";
import { Explorer } from "../_charts/Explorer";
import { DemoFigures } from "../DemoFigures";
import { ActivationCard } from "./ActivationCard";
import { AnswerTimes } from "./AnswerTimes";
import { AnswerWeeks } from "./AnswerWeeks";
import { Breakdowns } from "./Breakdowns";
import { DimensionOutcomes } from "./DimensionOutcomes";
import { FunnelPicture } from "./FunnelPicture";
import { GoalsCard } from "./GoalsCard";
import { Narrative } from "./Narrative";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * Performance — what the loop is producing, and why. COMMAND.md §16.3-E.
 *
 * Replaces the Learn section's "Analytics", which was model spend under a
 * name that promised outcomes (M-11). Spend now lives under Operate as "AI
 * spend"; this screen joins it to outcomes as cost per meeting.
 *
 * Order is the argument: what the data says (insights that pass a significance
 * test, or a plain "not enough data"), then the funnel those rest on, then
 * where replies come from, then why deals end, then what it cost.
 */

const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}%`);
const days = (d: number | null) => (d === null ? "–" : d < 1 ? "<1 day" : `${Math.round(d * 10) / 10} days`);

/** The figures the page leads with, in the order the work happens. */
const TREND: { key: TrendKey; label: string; tone: ChartTone; note: string }[] = [
  { key: "discovered", label: "Found", tone: "found", note: "Companies that became opportunities." },
  { key: "contacted", label: "Contacted", tone: "contacted", note: "Companies reached for the first time, on any channel." },
  { key: "replied", label: "Replied", tone: "replied", note: "Companies that answered for the first time." },
  { key: "meetings", label: "Meetings", tone: "meetings", note: "Meetings recorded as an outcome." },
  { key: "won", label: "Won", tone: "won", note: "Deals recorded as won." },
];

const TONE: Record<Insight["tone"], string> = {
  strength: "border-success-border bg-success-surface",
  risk: "border-warning-border bg-warning-surface",
  change: "border-brand-border bg-brand-surface",
  info: "border-line-subtle bg-surface",
};

export default async function PerformancePage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ period?: string; scope?: string }>;
}) {
  const { org } = await params;
  const { period: requested, scope: requestedScope } = await searchParams;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const period: Period = (PERIODS as readonly string[]).includes(requested ?? "") ? (requested as Period) : "30d";
  /* "Me" by default for roles that work their own accounts (SDR, AE) — the
     same rule Needs you uses for Mine — and the whole workspace otherwise.
     An explicit `?scope=` always wins. */
  const onboarding = await getOnboardingState(org);
  const roleDefault: PerformanceScope =
    personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org).defaultFilter === "assigned" ? "mine" : "everyone";
  const scope: PerformanceScope =
    requestedScope === "mine" || requestedScope === "everyone" ? requestedScope : roleDefault;
  const [{ data, source }, { data: activation }] = await Promise.all([
    getPerformance(org, period, scope),
    getActivation(org),
  ]);
  const p = data.performance;
  const f: Funnel = p.funnel;
  const prev: Funnel = p.previousFunnel;
  const admin = canAdmin(viewer);
  const exportHref = (table: string) =>
    `/${org}/performance/export?period=${period}&table=${table}${scope === "mine" ? "&scope=mine" : ""}`;
  const pv = p.pipeline;
  const turned = activation?.steps.every((step) => step.at !== null) ?? false;

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Performance"
        description={<>What the loop produced in this period, what the numbers say about why, and what it cost.
            Rates are measured on the companies first contacted in the period, on every channel.</>}
        actions={
          <>
            {/* `min-w-0`: without it the period picker's full width was this
                group's minimum, and on a phone it pushed the page wider than the
                screen instead of scrolling inside its own frame. */}
            <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2 @max-2xl:w-full">
            <SegmentedNav
              label="Whose figures"
              linkComponent={Link}
              items={(["mine", "everyone"] as const).map((value) => ({
                href: `/${org}/performance?period=${period}&scope=${value}`,
                label: value === "mine" ? "Me" : "Everyone",
                current: value === scope,
              }))}
            />
            <SegmentedNav
              label="Period"
              linkComponent={Link}
              className="@max-2xl:order-last @max-2xl:basis-full"
              items={PERIODS.map((value) => ({
                href: `/${org}/performance?period=${value}&scope=${scope}`,
                label: PERIOD_LABEL[value],
                current: value === period,
              }))}
            />
            <Link
              href={`/${org}/performance/report?period=${period}&scope=${scope}`}
              className="hl-focusable hl-hit rounded-sm text-ui text-fg-muted hover:text-fg-secondary @max-2xl:ml-auto"
            >
              Share report →
            </Link>
            </div>
          </>
        }
      />
      {scope === "mine" && (
        <p className="mt-3 text-caption text-fg-muted">
          Showing opportunities you own. Model spend is the workspace's.{" "}
          <Link href={`/${org}/performance?period=${period}&scope=everyone`} className="hl-focusable rounded-sm underline underline-offset-2">
            See everyone
          </Link>
        </p>
      )}

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These figures come from example opportunities with no outreach history, which is why most of the screen says there is nothing to measure yet." />
        </div>
      )}
      {data.partial && (
        <div className="mt-section">
          <Note tone="warning">{data.partial}</Note>
        </div>
      )}

      {/* Until the loop has turned once, the next step is the page's answer.
          After that it is history, and moves to the foot. */}
      {activation && !turned && (
        <section aria-label="Is the loop working?" className="mt-section">
          <ActivationCard summary={activation} />
        </section>
      )}

      {/* ── The figures and their lines ────────────────────────────────── */}
      <section aria-label="The period at a glance" className="mt-section">
        <Card>
          <Explorer
            points={p.trend.points}
            grain={p.trend.weekly ? "week by week" : "day by day"}
            previousLabel="the period before"
            metrics={TREND.map(({ key, label, tone, note }) => ({
              key,
              label,
              tone,
              note,
              total: f[key],
              previousTotal: prev[key],
              values: p.trend.measures[key].now,
              previous: p.trend.measures[key].before,
              behind: p.trend.measures[key].who.map((day) =>
                day.map((c) => ({ label: c.name, href: `/${org}/opportunities/${c.id}` })),
              ),
            }))}
          />
        </Card>
      </section>

      {/* ── What the data says ─────────────────────────────────────────── */}
      <section aria-labelledby="insights" className="mt-section">
        <h2 id="insights">
          <SectionLabel>What the data says</SectionLabel>
        </h2>
        <ul className="mt-3 grid gap-3 @3xl:grid-cols-2">
          {p.insights.map((i) => (
            <li key={i.id} data-boxed className={`rounded-md border px-card py-3 ${TONE[i.tone]}`}>
              <p className="text-body text-fg">{i.headline}</p>
              <p className="mt-1 text-caption text-fg-muted">{i.basis}</p>
              {i.breakdown && (
                <a href="#breakdowns" className="hl-focusable mt-1 inline-block rounded-sm text-caption text-brand-text underline underline-offset-2">
                  See the companies behind it
                </a>
              )}
            </li>
          ))}
          {p.insights.length === 0 && (
            <li data-boxed className="rounded-md border border-line-subtle px-card py-3 text-ui text-fg-muted">
              Nothing stands out. No group differs from the rest by more than chance, and nothing is
              stalled.
            </li>
          )}
        </ul>
        <Narrative org={org} period={period} scope={scope} canAsk={canSpend(viewer)} />
      </section>

      {/* ── The funnel, and the rates behind it ────────────────────────── */}
      <section aria-labelledby="funnel" className="mt-section grid gap-4 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card flush>
          <CardHeader
            title={<span id="funnel">From found to won</span>}
            description={`${PERIOD_LABEL[period]}. Each step counts what happened in the period, so a later step can be the larger one.`}
            actions={<CsvLink href={exportHref("funnel")} />}
          />
          <CardBody>
            <FunnelPicture
              stages={[
                { key: "found", label: "Found", value: f.discovered, before: prev.discovered },
                { key: "qualified", label: "Hot or warm", value: f.qualified, before: prev.qualified },
                { key: "contacted", label: "Contacted", value: f.contacted, before: prev.contacted },
                { key: "replied", label: "Replied", value: f.replied, before: prev.replied },
                { key: "positive", label: "Positive", value: f.positive, before: prev.positive },
                { key: "meetings", label: "Meetings", value: f.meetings, before: prev.meetings },
                { key: "won", label: "Won", value: f.won, before: prev.won },
              ]}
            />
          </CardBody>
        </Card>
        <Card flush>
          <CardHeader title="How often, how fast" description={`Of the ${p.cohort.contacted} first contacted in the period.`} />
          <CardBody className="space-y-5">
            <Rate
              label="Replied"
              now={p.cohort.replyRate}
              before={p.previousCohort.replyRate}
              of={p.cohort.contacted}
              ofBefore={p.previousCohort.contacted}
            />
            <Rate
              label="Met"
              now={p.cohort.meetingRate}
              before={p.previousCohort.meetingRate}
              of={p.cohort.contacted}
              ofBefore={p.previousCohort.contacted}
            />
            <div className="space-y-2 rounded-md bg-well p-compact">
              <Row label="Typical wait for a reply" value={days(p.cohort.medianDaysToReply)} />
              <Row label="Typical wait for a meeting" value={days(p.cohort.medianDaysToMeeting)} />
            </div>
          </CardBody>
        </Card>
      </section>

      {/* ── Where replies come from ─────────────────────────────────────── */}
      <section className="mt-section">
        <Breakdowns org={org} breakdowns={p.breakdowns} csvHref={exportHref("segments")} />
      </section>

      {/* ── How fast, and when ─────────────────────────────────────────── */}
      <section className="mt-section grid gap-4 @4xl:grid-cols-2">
        <Card flush>
          <CardHeader
            title="How fast companies answer"
            description="By the week they were first contacted: how many had answered within each stretch."
          />
          <CardBody>
            <AnswerWeeks weeks={p.answers} />
          </CardBody>
        </Card>
        <Card flush>
          <CardHeader title="When answers arrive" description="Every answer in the period, by weekday and hour in your time zone." />
          <CardBody>
            <AnswerTimes at={p.answeredAt} />
          </CardBody>
        </Card>
      </section>

      {/* ── Which score dimensions line up with results (ML-22b) ────────── */}
      {p.dimensions.some((d) => d.bands.some((b) => b.key !== "unknown")) && (
        <section className="mt-section">
          <DimensionOutcomes dimensions={p.dimensions} />
        </section>
      )}

      {/* ── Money, why deals end, stalls, pace, cost ────────────────────── */}
      <div className="mt-section grid gap-4 @4xl:grid-cols-2">
        {/* Pipeline value (0040). Sums only values people typed on the
            opportunity, and says how many had one: a total over 3 of 40
            deals is a floor, and the screen should not let it read as more. */}
        <Card flush>
          <CardHeader
            title="Pipeline value"
            description="From deal values entered on opportunities. Deals without a value are counted, not guessed."
          />
          <CardBody>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-ui text-fg-secondary">Open pipeline</p>
                <p className="text-metric leading-10 font-medium tracking-[-0.03em] text-fg">{money(pv.openCents)}</p>
                <p className="text-caption text-fg-muted">
                  {pv.openWithValue} of {pv.openCount} open {pv.openCount === 1 ? "deal has" : "deals have"} a value
                </p>
              </div>
              <div>
                <p className="text-ui text-fg-secondary">Won in this period</p>
                <p className="text-metric leading-10 font-medium tracking-[-0.03em] text-fg">{money(pv.wonCents)}</p>
                <p className="text-caption text-fg-muted">
                  {pv.wonCount} won · {pv.wonWithValue} with a value
                </p>
              </div>
            </div>
            {pv.openWithValue === 0 && (
              <p className="mt-3 text-caption text-fg-muted">
                No open deal has a value yet. Add one under Deal value on an opportunity, and it is
                summed here and on the Pipeline board.
              </p>
            )}
          </CardBody>
        </Card>
        <Card flush>
          <CardHeader
            title="Why deals ended"
            description="Lost and not-a-fit reasons recorded in this period."
            actions={
              <CsvLink href={exportHref("reasons")} />
            }
          />
          <CardBody className="space-y-4">
            {p.reasons.lost.length + p.reasons.disqualified.length === 0 ? (
              <p className="text-ui text-fg-muted">
                No deal was lost or ruled out in this period, or none was given a reason. Reasons are
                asked for when a deal moves to Lost and when it is marked not a fit.
              </p>
            ) : (
              <>
                {p.reasons.lost.length > 0 && (
                  <div>
                    <p className="text-caption font-medium text-fg-secondary">Lost</p>
                    <BreakdownList items={p.reasons.lost.map((t) => ({ label: t.label, value: t.count }))} />
                  </div>
                )}
                {p.reasons.disqualified.length > 0 && (
                  <div>
                    <p className="text-caption font-medium text-fg-secondary">Not a fit</p>
                    <BreakdownList items={p.reasons.disqualified.map((t) => ({ label: t.label, value: t.count }))} />
                  </div>
                )}
                {p.reasons.competitors.length > 0 && (
                  <div>
                    <p className="text-caption font-medium text-fg-secondary">Lost to</p>
                    <BreakdownList items={p.reasons.competitors.map((t) => ({ label: t.label, value: t.count }))} />
                  </div>
                )}
              </>
            )}
          </CardBody>
        </Card>

        <GoalsCard org={org} goals={data.goals} progress={data.progress} canAdmin={admin} />

        <Card flush>
          <CardHeader
            title="Stalled deals"
            description="At meeting or proposal stage, with no activity for 14 days or more."
          />
          <CardBody>
            {p.stalled.length === 0 ? (
              <p className="text-ui text-fg-muted">Nothing late-stage has gone quiet.</p>
            ) : (
              <List>
                {p.stalled.slice(0, 10).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-ui">
                    <Link href={`/${org}/opportunities/${s.id}`} className="hl-focusable rounded-sm text-fg underline-offset-2 hover:underline">
                      {s.company}
                    </Link>
                    <span className="text-fg-muted">
                      {s.stage} · {s.idleDays} days
                    </span>
                  </li>
                ))}
              </List>
            )}
          </CardBody>
        </Card>

        <Card flush>
          <CardHeader title="What it cost" description="Model spend and provider credits in this period, against what they produced." />
          <CardBody className="space-y-2 text-ui">
            <Row label="Model spend" value={`$${(p.cost.aiCents / 100).toFixed(2)}`} />
            <Row label="Provider credits" value={String(p.cost.providerCredits)} />
            <Row
              label="Model spend per qualified opportunity"
              value={p.cost.perQualifiedCents === null ? "–" : `$${(p.cost.perQualifiedCents / 100).toFixed(2)}`}
            />
            <Row
              label="Model spend per meeting"
              value={p.cost.perMeetingCents === null ? "–" : `$${(p.cost.perMeetingCents / 100).toFixed(2)}`}
            />
            <p className="pt-1 text-caption text-fg-muted">
              Credits are not converted to money: the price per credit is set by your provider
              contract, and inventing one would put a made-up number here.{" "}
              <Link href={`/${org}/analytics`} className="hl-focusable rounded-sm underline underline-offset-2">
                Full AI spend →
              </Link>
            </p>
          </CardBody>
        </Card>
      </div>

      {activation && turned && (
        <section aria-label="Is the loop working?" className="mt-section">
          <ActivationCard summary={activation} />
        </section>
      )}
    </div>
  );
}

/** Whole US dollars — the unit the Deal value field takes. */
function money(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}

function CsvLink({ href }: { href: string }) {
  return (
    <a href={href} className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-caption text-fg-muted hover:text-fg">
      <Download aria-hidden className="size-3.5" strokeWidth={1.75} /> CSV
    </a>
  );
}

/** A share of the companies first contacted, with the period before under it. */
function Rate({ label, now, before, of, ofBefore }: { label: string; now: number | null; before: number | null; of: number; ofBefore: number }) {
  /* A change is only said when both periods have enough in them to have a rate. */
  const enough = of >= MIN_SEGMENT && ofBefore >= MIN_SEGMENT;
  return (
    <div>
      <p className="text-ui text-fg-secondary">{label}</p>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-metric leading-10 font-medium tracking-[-0.03em] text-fg">{pct(now)}</span>
        {enough && <Delta change={changeOf(now, before, "percent")} />}
      </p>
      <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-surface-active">
        <span className="block h-full rounded-full bg-brand-vivid" style={{ width: `${(now ?? 0) * 100}%` }} />
      </div>
      <p className="mt-1.5 text-caption text-fg-muted">
        {ofBefore === 0 ? "Nobody was first contacted in the period before." : `${pct(before)} of ${ofBefore} in the period before.`}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-fg-secondary">{label}</span>
      <span className="hl-tabular text-fg">{value}</span>
    </div>
  );
}

export const metadata = routeMetadata("performance");
