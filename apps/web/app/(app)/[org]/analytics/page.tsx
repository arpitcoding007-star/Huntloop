import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BreakdownList,
  Card,
  CardHeader,
  Donut,
  PageHeader,
  SectionLabel,
  SegmentedNav,
  StatCard,
} from "@huntloop/ui";
import { Gauge, Timer } from "lucide-react";
import { currentViewer } from "../../../../lib/data/membership";
import { getSpend, SPEND_DAYS } from "../../../../lib/data/spend";
import { Explorer } from "../_charts/Explorer";
import { DemoFigures } from "../DemoFigures";
import { SpendTable } from "./SpendTable";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * What the AI actually cost.
 *
 * ANL-02, and the reason it was worth doing early: `ai_runs` has captured
 * task, model, prompt version, input hash, tokens, cost and latency from the
 * first migration, the row is written *before* the model call — which is the
 * invariant separating a cost dashboard from a cost guess, since the expensive
 * calls are exactly the ones that fail halfway — and nothing read the table.
 *
 * Three things on this screen are not ordinary dashboard furniture:
 *
 *   **Stranded runs.** A row still reading `started` is a call that was billed
 *   and never reported an outcome. On any other dashboard that row would be
 *   missing entirely; here it is counted, because "we paid for something and
 *   don't know what happened" is the single most useful number on the page.
 *
 *   **Cache hit rate.** The system prompt is byte-identical across every
 *   company researched under one ICP, so cache reads should dominate from the
 *   second call onward. If this collapses, prompt caching has broken and the
 *   bill is about to be roughly ten times larger. It is shown rather than
 *   assumed for the same reason `estimateCostCents` models cache pricing:
 *   if caching breaks, the cost number is how you find out.
 *
 *   **No forecast.** There is deliberately no "projected monthly spend". A
 *   projection from a few days of a new tenant's usage is noise presented as a
 *   conclusion, which is the §7 failure aimed at ourselves — the same
 *   reasoning that keeps the learning phase from claiming an insight below 200
 *   outcomes. The window and the total are facts; the extrapolation would not
 *   be.
 */

const CENTS = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

/** Anthropic bills in USD; `cost_cents` is cents of that. */
const money = (cents: number) => CENTS.format(cents / 100);

const TASK_LABELS: Record<string, string> = {
  research_company: "Company research",
  recommend_sources: "Source recommendations",
  qualify_opportunity: "Qualification",
  explain_why_now: "Why now",
  extract_signals: "Signal extraction",
  personalize_message: "Message drafting",
  classify_reply: "Reply classification",
  sales_agent: "Agent conversation",
  analyze_performance: "Performance analysis",
  draft_icp: "Ideal customer draft",
  draft_scoring_rules: "Scoring rules draft",
  research_competitor: "Competitor research",
  summarize_competitor: "Competitor summary",
  workspace_assistant: "Ask Huntloop",
  explain_performance: "Performance explanation",
  cluster_demand: "Demand clustering",
  infer_preferences: "Preference learning",
  intake_classify: "Request sorting",
  intake_turn: "Request questions",
  brief_turn: "Project brief questions",
  map_business: "Understanding your business",
  describe_products: "Reading your products",
  explain_match: "Match explanation",
  read_supply_page: "Supplier page reading",
};

const runs = (n: number) => `${n.toLocaleString("en-US")} run${n === 1 ? "" : "s"}`;
const label = (task: string) => TASK_LABELS[task] ?? task;

export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const [{ org }, query] = await Promise.all([params, searchParams]);
  const days = SPEND_DAYS.find((d) => String(d) === query.days) ?? 30;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  /*
   * Every role sees this, including `viewer`.
   *
   * Deliberate: spend is not a write action, and an organisation that gives
   * someone read access to its prospect research has already given them the
   * more sensitive thing. Hiding the bill from the people asked to work within
   * it is how budgets get blown.
   */
  const orgId = viewer.kind === "member" ? viewer.orgId : org;
  const { data: spend, source } = await getSpend(orgId, days);


  const t = spend.trend;
  const economyRuns = spend.economy.reduce((n, e) => n + e.runs, 0);
  const escalated = spend.economy.reduce((n, e) => n + e.escalated, 0);

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="AI spend"
        description={<>Every model call this organisation has made in the last {days} days, and what
          it cost. Recorded before the call runs, so a crash still shows up here.</>}
        actions={
          <SegmentedNav
            label="Period"
            linkComponent={Link}
            items={SPEND_DAYS.map((d) => ({ href: `/${org}/analytics?days=${d}`, label: `Last ${d} days`, current: d === days }))}
          />
        }
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These are example figures, not this workspace's spend." />
        </div>
      )}

      <section aria-label="The period at a glance" className="mt-section">
        <Card>
          <Explorer
            points={t.points}
            grain={t.weekly ? "week by week" : "day by day"}
            previousLabel={`the ${days} days before`}
            metrics={[
              {
                key: "spend",
                label: "Total spend",
                tone: "found",
                format: "money",
                good: "neither",
                total: spend.totalCents,
                previousTotal: t.before?.totalCents ?? null,
                values: t.cents,
                previous: t.before?.cents,
                note: spend.truncated ? `At least this much: there are more than ${spend.runCount.toLocaleString("en-US")} runs, which is all this screen reads.` : undefined,
              },
              {
                key: "runs",
                label: "Runs",
                tone: "contacted",
                good: "neither",
                total: spend.runCount,
                previousTotal: t.before?.runCount ?? null,
                values: t.runs,
                previous: t.before?.runs,
              },
              {
                key: "cache",
                label: "Cache hit rate",
                tone: "won",
                format: "percent",
                total: spend.cacheHitRate,
                values: t.cacheRate,
                note: "The share of input read from cache, which costs about a tenth as much. A day with no runs has no rate.",
              },
              {
                key: "failed",
                label: "Failed",
                tone: "failed",
                good: "down",
                total: spend.failedCount,
                previousTotal: t.before?.failedCount ?? null,
                values: t.failed,
                previous: t.before?.failed,
                note: "Runs that reported an error.",
              },
            ]}
          />
        </Card>
        <div className="mt-4 grid gap-4 @3xl:grid-cols-2">
          <StatCard
            label="No outcome"
            value={spend.strandedCount}
            icon={Timer}
            tone={spend.strandedCount > 0 ? "warning" : "neutral"}
            hint="Billed, and never reported back whether it worked"
          />
          <StatCard
            label="Needed a second try"
            value={economyRuns === 0 ? "–" : `${Math.round((escalated / economyRuns) * 100)}%`}
            icon={Gauge}
            tone={economyRuns > 0 && escalated / economyRuns > 0.05 ? "warning" : "neutral"}
            hint={
              economyRuns === 0
                ? "No run took the cheaper route"
                : `${escalated} of ${economyRuns} economy run${economyRuns === 1 ? "" : "s"} failed a check and went to a stronger model`
            }
          />
        </div>
      </section>

      {(spend.runs.length > 0 || spend.providers.length > 0) && (
        <div className="mt-section grid gap-4 @4xl:grid-cols-2">
          {spend.byFeature.length > 0 && (
            <Card>
              <CardHeader title="Spend by feature" description="Model spend grouped by the part of Huntloop that asked." />
              <Donut
                className="mt-5"
                format="money"
                center="in all"
                parts={spend.byFeature.map((entry) => ({ label: entry.feature, value: entry.cents, note: runs(entry.runs) }))}
              />
            </Card>
          )}
          {spend.byModel.length > 0 && (
            <Card>
              <CardHeader title="Spend by model" description="The stronger the model, the more each run costs." />
              <Donut
                className="mt-5"
                format="money"
                center="in all"
                parts={spend.byModel.map((entry) => ({ label: entry.model, value: entry.cents, note: runs(entry.runs) }))}
              />
            </Card>
          )}
          {spend.byTask.length > 0 && (
            <Card>
              <CardHeader title="Spend by task" description="The single jobs behind the features." />
              <BreakdownList
                className="mt-4"
                items={spend.byTask.map((entry) => ({ label: `${label(entry.task)} · ${runs(entry.runs)}`, value: entry.cents }))}
                formatValue={money}
              />
            </Card>
          )}
          <Card>
            <CardHeader
              title="Data providers (estimated)"
              description="Credits used in the same period, priced at list-price estimates. Your invoice from each provider is the real figure."
            />
            {spend.providers.length === 0 ? (
              <p className="mt-3 text-ui text-fg-muted">No data-provider calls in the last {days} days.</p>
            ) : (
              <BreakdownList
                className="mt-4"
                items={spend.providers.map((entry) => ({
                  label: `${entry.provider.charAt(0).toUpperCase()}${entry.provider.slice(1)} · ${entry.credits.toLocaleString()} credit${entry.credits === 1 ? "" : "s"}${entry.estimatedCents === null ? " · no estimate" : ""}`,
                  value: entry.estimatedCents ?? 0,
                }))}
                formatValue={money}
              />
            )}
          </Card>
        </div>
      )}

      <section className="mt-section">
        <SectionLabel>Runs</SectionLabel>
        {/* Money and task labels are formatted here and handed over as plain
            maps: everything crossing into a Client Component has to be
            serialisable, and a formatter is a function. */}
        <SpendTable
          runs={spend.runs}
          now={new Date().toISOString()}
          formatMoney={Object.fromEntries(
            spend.runs.map((run) => [run.id, money(run.costCents)]),
          )}
          labelForTask={TASK_LABELS}
        />
      </section>
    </div>
  );
}

export const metadata = routeMetadata("analytics");
