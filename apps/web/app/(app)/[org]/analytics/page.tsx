import { notFound } from "next/navigation";
import {
  BreakdownList,
  Card,
  CardHeader,
  PageHeader,
  SectionLabel,
  StatCard,
  StatGrid,
} from "@huntloop/ui";
import { AlertTriangle, Coins, Gauge, Timer } from "lucide-react";
import { currentViewer } from "../../../../lib/data/membership";
import { getSpend } from "../../../../lib/data/spend";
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

const CENTS = new Intl.NumberFormat("en-GB", {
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

const label = (task: string) => TASK_LABELS[task] ?? task;

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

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
  const { data: spend, source } = await getSpend(orgId);


  return (
    <div className="hl-page max-w-[1600px]">
      <PageHeader
        title="AI spend"
        description={<>Every model call this organisation has made in the last 30 days, and what
          it cost. Recorded before the call runs, so a crash still shows up here.</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="These are example figures, not this workspace's spend." />
        </div>
      )}

      <section className="mt-section">
        <SectionLabel>Last 30 days</SectionLabel>
        <StatGrid className="mt-3">
          <StatCard
            label="Total spend"
            value={money(spend.totalCents)}
            icon={Coins}
            tone="brand"
            hint={
              spend.truncated
                ? `At least ${spend.runCount.toLocaleString()} runs: more than this screen reads, so the total is a floor`
                : `${spend.runCount.toLocaleString()} run${spend.runCount === 1 ? "" : "s"}`
            }
          />
          <StatCard
            label="Cache hit rate"
            value={
              spend.cacheHitRate === null
                ? "–"
                : `${Math.round(spend.cacheHitRate * 100)}%`
            }
            icon={Gauge}
            tone={
              spend.cacheHitRate !== null && spend.cacheHitRate < 0.5 ? "warning" : "success"
            }
            hint={
              spend.cacheHitRate === null
                ? "No runs yet"
                : "Of input tokens served from cache"
            }
          />
          <StatCard
            label="Failed"
            value={spend.failedCount}
            icon={AlertTriangle}
            tone={spend.failedCount > 0 ? "danger" : "neutral"}
            hint="Reported an error"
          />
          {spend.economy.length > 0 && (() => {
            const runs = spend.economy.reduce((n, e) => n + e.runs, 0);
            const escalated = spend.economy.reduce((n, e) => n + e.escalated, 0);
            const rate = Math.round((escalated / runs) * 100);
            return (
              <StatCard
                label="Needed a second try"
                value={`${rate}%`}
                icon={Gauge}
                tone={rate > 5 ? "warning" : "success"}
                hint={`${escalated} of ${runs} economy run${runs === 1 ? "" : "s"} failed a check and went to a stronger model`}
              />
            );
          })()}
          <StatCard
            label="No outcome"
            value={spend.strandedCount}
            icon={Timer}
            tone={spend.strandedCount > 0 ? "warning" : "neutral"}
            hint="Billed, never reported back"
          />
        </StatGrid>
      </section>

      {(spend.runs.length > 0 || spend.providers.length > 0) && (
        <div className="mt-section grid gap-stack @4xl:grid-cols-2">
          {spend.byFeature.length > 0 && (
            <Card>
              <CardHeader title="Spend by feature" description="Model spend grouped by the part of Huntloop that asked." />
              <BreakdownList
                className="mt-3"
                items={spend.byFeature.map((entry) => ({
                  label: `${entry.feature} · ${entry.runs} run${entry.runs === 1 ? "" : "s"}`,
                  value: entry.cents,
                }))}
                formatValue={money}
              />
            </Card>
          )}
          <Card>
            <CardHeader
              title="Data providers (estimated)"
              description="Credits used in the same 30 days, priced at list-price estimates. Your invoice from each provider is the real figure."
            />
            {spend.providers.length === 0 ? (
              <p className="mt-3 text-ui text-fg-muted">No data-provider calls in the last 30 days.</p>
            ) : (
              <BreakdownList
                className="mt-3"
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

      {spend.runs.length > 0 && (
        <div className="mt-section grid gap-stack @4xl:grid-cols-2">
          <Card>
            <CardHeader title="Spend by task" />
            <BreakdownList
              className="mt-3"
              items={spend.byTask.map((entry) => ({
                label: `${label(entry.task)} · ${entry.runs} run${entry.runs === 1 ? "" : "s"}`,
                value: entry.cents,
              }))}
              formatValue={money}
            />
          </Card>

          <Card>
            <CardHeader title="Spend by model" />
            <BreakdownList
              className="mt-3"
              items={spend.byModel.map((entry) => ({
                label: `${entry.model} · ${entry.runs} run${entry.runs === 1 ? "" : "s"}`,
                value: entry.cents,
              }))}
              formatValue={money}
            />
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
