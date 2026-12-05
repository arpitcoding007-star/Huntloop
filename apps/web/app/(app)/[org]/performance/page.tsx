import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AssistantIcon,
  BreakdownList,
  Card,
  CardBody,
  CardHeader,
  List,
  Note,
  PageHeader,
  SegmentedNav,
  StatCard,
  StatGrid,
} from "@huntloop/ui";
import {
  CalendarCheck,
  Download,
  Flame,
  MessageSquareReply,
  Send,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import { canAdmin, canSpend, currentViewer } from "../../../../lib/data/membership";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { getPerformance, type PerformanceScope } from "../../../../lib/data/performance";
import { personalize } from "../../../../lib/data/personalization";
import {
  PERIODS,
  PERIOD_LABEL,
  type Funnel,
  type Insight,
  type Period,
} from "../../../../lib/performance/compute";
import { getActivation } from "../../../../lib/data/activation";
import { DemoFigures } from "../DemoFigures";
import { ActivationCard } from "./ActivationCard";
import { Breakdowns } from "./Breakdowns";
import { DimensionOutcomes } from "./DimensionOutcomes";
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

function delta(now: number, before: number): string | undefined {
  if (now === before) return before === 0 ? undefined : "same as before";
  if (before === 0) return `up from 0`;
  const change = Math.round(((now - before) / before) * 100);
  return `${change > 0 ? "+" : ""}${change}% vs previous period`;
}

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

      {/* ── Is the loop working? (ANL-301) ─────────────────────────────── */}
      {activation && (
        <section aria-label="Is the loop working?" className="mt-section">
          <ActivationCard summary={activation} />
        </section>
      )}

      {/* ── What the data says ─────────────────────────────────────────── */}
      <section aria-labelledby="insights" className="mt-section">
        <h2 id="insights" className="text-micro font-semibold tracking-label text-fg-muted uppercase">
          What the data says
        </h2>
        <ul className="mt-3 grid gap-3 @3xl:grid-cols-2">
          {p.insights.map((i) => (
            <li key={i.id} className={`rounded-lg border px-card py-3 ${TONE[i.tone]}`}>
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
            <li className="rounded-lg border border-line-subtle px-card py-3 text-ui text-fg-muted">
              Nothing stands out. No group differs from the rest by more than chance, and nothing is
              stalled.
            </li>
          )}
        </ul>
        <Narrative org={org} period={period} scope={scope} canAsk={canSpend(viewer)} />
      </section>

      {/* ── The funnel ─────────────────────────────────────────────────── */}
      <section aria-labelledby="funnel" className="mt-section">
        <div className="flex items-baseline justify-between">
          <h2 id="funnel" className="text-micro font-semibold tracking-label text-fg-muted uppercase">
            {PERIOD_LABEL[period]}
          </h2>
          <a href={exportHref("funnel")} className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-caption text-fg-muted hover:text-fg-secondary">
            <Download className="size-3" strokeWidth={1.75} /> CSV
          </a>
        </div>
        <StatGrid className="mt-3">
          <StatCard label="Found" value={f.discovered} icon={AssistantIcon} hint={delta(f.discovered, prev.discovered)} />
          <StatCard label="Qualified (hot or warm)" value={f.qualified} icon={Flame} tone="hot" hint={delta(f.qualified, prev.qualified)} />
          <StatCard label="First contacted" value={f.contacted} icon={Send} tone="brand" hint={delta(f.contacted, prev.contacted)} />
          <StatCard label="First replied" value={f.replied} icon={MessageSquareReply} tone="info" hint={delta(f.replied, prev.replied)} />
          <StatCard label="Positive replies" value={f.positive} icon={ThumbsUp} tone="success" hint={delta(f.positive, prev.positive)} />
          <StatCard label="Meetings" value={f.meetings} icon={CalendarCheck} tone="violet" hint={delta(f.meetings, prev.meetings)} />
          <StatCard label="Won" value={f.won} icon={Trophy} tone="success" hint={delta(f.won, prev.won)} />
        </StatGrid>

        <div className="mt-4 grid gap-4 @4xl:grid-cols-3">
          <Card flush>
            <CardHeader title="Reply rate" description={`Of ${p.cohort.contacted} first contacted`} />
            <CardBody>
              <p className="hl-tabular text-metric leading-none text-fg">{pct(p.cohort.replyRate)}</p>
              <p className="mt-2 text-caption text-fg-muted">
                Previous period {pct(p.previousCohort.replyRate)} of {p.previousCohort.contacted}
              </p>
            </CardBody>
          </Card>
          <Card flush>
            <CardHeader title="Meeting rate" description={`Of ${p.cohort.contacted} first contacted`} />
            <CardBody>
              <p className="hl-tabular text-metric leading-none text-fg">{pct(p.cohort.meetingRate)}</p>
              <p className="mt-2 text-caption text-fg-muted">
                Previous period {pct(p.previousCohort.meetingRate)} of {p.previousCohort.contacted}
              </p>
            </CardBody>
          </Card>
          <Card flush>
            <CardHeader title="Time to an answer" description="Median, from first touch" />
            <CardBody className="space-y-1 text-body text-fg">
              <Row label="To a reply" value={days(p.cohort.medianDaysToReply)} />
              <Row label="To a meeting" value={days(p.cohort.medianDaysToMeeting)} />
            </CardBody>
          </Card>
        </div>

        {/* Pipeline value (0040). Sums only values people typed on the
            opportunity, and says how many had one: a total over 3 of 40
            deals is a floor, and the screen should not let it read as more. */}
        <Card flush className="mt-4">
          <CardHeader
            title="Pipeline value"
            description="From deal values entered on opportunities. Deals without a value are counted, not guessed."
          />
          <CardBody className="grid gap-4 @2xl:grid-cols-2">
            <div>
              <p className="text-caption text-fg-muted">Open pipeline</p>
              <p className="hl-tabular text-metric-sm leading-tight text-fg">{money(pv.openCents)}</p>
              <p className="text-caption text-fg-muted">
                {pv.openWithValue} of {pv.openCount} open {pv.openCount === 1 ? "deal has" : "deals have"} a value
              </p>
            </div>
            <div>
              <p className="text-caption text-fg-muted">Won in this period</p>
              <p className="hl-tabular text-metric-sm leading-tight text-fg">{money(pv.wonCents)}</p>
              <p className="text-caption text-fg-muted">
                {pv.wonCount} won · {pv.wonWithValue} with a value
              </p>
            </div>
            {pv.openWithValue === 0 && (
              <p className="text-caption text-fg-muted @2xl:col-span-2">
                No open deal has a value yet. Add one under Deal value on an opportunity, and it is
                summed here and on the Pipeline board.
              </p>
            )}
          </CardBody>
        </Card>
      </section>

      {/* ── Where replies come from ─────────────────────────────────────── */}
      <section className="mt-section">
        <Breakdowns org={org} breakdowns={p.breakdowns} csvHref={exportHref("segments")} />
      </section>

      {/* ── Which score dimensions line up with results (ML-22b) ────────── */}
      {p.dimensions.some((d) => d.bands.some((b) => b.key !== "unknown")) && (
        <section className="mt-section">
          <DimensionOutcomes dimensions={p.dimensions} />
        </section>
      )}

      {/* ── Why deals end, stalls, pace, cost ───────────────────────────── */}
      <div className="mt-section grid gap-4 @4xl:grid-cols-2">
        <Card flush>
          <CardHeader
            title="Why deals ended"
            description="Lost and not-a-fit reasons recorded in this period."
            actions={
              <a href={exportHref("reasons")} className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-caption text-fg-muted hover:text-fg-secondary">
                <Download className="size-3" strokeWidth={1.75} /> CSV
              </a>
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
    </div>
  );
}

/** Whole US dollars — the unit the Deal value field takes. */
function money(cents: number): string {
  return `${Math.round(cents / 100).toLocaleString("en-US")}`;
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
