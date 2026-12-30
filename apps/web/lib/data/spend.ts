import { ECONOMY_ROUTES, firstRoute, leanRoutes } from "@huntloop/ai";
import type { TenantClient } from "@huntloop/db";
import { bucketsOf, pointsOf, sumByBucket } from "../charts/buckets";
import { load, type Loaded } from "./source";
import { featureOf, summariseProviders, type Feature, type ProviderSpend } from "../spend-attribution";

/**
 * What the model calls cost, read out of `ai_runs`.
 *
 * ANL-02. The schema, the cache-aware cost model in `packages/ai/src/models.ts`,
 * and the invariant that the row is written *before* the call have all existed
 * since the beginning — and nothing read the table. All the hard work was
 * already done and there was no screen.
 *
 * ── Why this query is safe to write before there is a database to run it on ──
 *
 * `lib/data/opportunities.ts` deliberately throws rather than returning a
 * guess, on the reasoning that assembling the §47 page needs evidence,
 * triggers and buyers joined in, and writing that blind produces a query that
 * reads as finished and has never returned a row. That reasoning is right, and
 * it does not apply here: this is one table, no joins, and every column it
 * touches is asserted by the migration test. The failure modes of a
 * single-table aggregate are visible by reading it.
 *
 * It still goes through `load()`, so an unconfigured or unmigrated deployment
 * gets the demo figures and the banner that says they are demo figures.
 */

export interface SpendRun {
  id: string;
  task: string;
  model: string;
  status: "started" | "succeeded" | "failed";
  costCents: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  latencyMs: number | null;
  createdAt: string;
}

export interface SpendSummary {
  /** The newest runs, for the table. The totals below cover every run. */
  runs: SpendRun[];
  /** How many runs the totals cover. */
  runCount: number;
  /**
   * True when the window held more runs than the loader will read, so the
   * totals are a floor. Said on screen rather than left to be inferred.
   */
  truncated: boolean;
  totalCents: number;
  /** Runs that never reported an outcome — see the note in the page. */
  strandedCount: number;
  failedCount: number;
  byTask: { task: string; runs: number; cents: number }[];
  byModel: { model: string; runs: number; cents: number }[];
  /** P1-6: the same runs grouped by product feature (from the task name). */
  byFeature: { feature: Feature; runs: number; cents: number }[];
  /** P1-6: data-provider calls in the same window, with estimated cost. */
  providers: ProviderSpend[];
  /**
   * Share of input tokens served from the prompt cache.
   *
   * Worth surfacing rather than burying: the system prompt is byte-identical
   * across every company researched under one ICP, so this should be high from
   * the second call onward. If it collapses, prompt caching has broken and the
   * bill is about to be roughly ten times larger — this number is how anyone
   * would find out.
   */
  cacheHitRate: number | null;
  /**
   * P1-2 / AI-1: economy routes, per task. `runs` ran on the task's cheaper
   * route; `escalated` of those failed the task's own checks and were re-run
   * on Opus. The cost model assumes a low rate: if it climbs, the saving is
   * gone and the route should be switched back.
   */
  economy: { task: string; runs: number; escalated: number }[];
}

/** How far back the screen looks. Thirty days is a billing period. */
export const SPEND_DAYS = [7, 30, 90] as const;
export type SpendDays = (typeof SPEND_DAYS)[number];

/**
 * PERF-005. This was 500, and the screen still said "Total spend" for the last
 * 30 days — on plans allowing 3,000 to 20,000 runs a month, a total that could
 * be a fraction of the bill with nothing saying so. Now the largest plan's
 * monthly allowance, read in pages, and `truncated` says when even that ran out.
 */
const MAX_ROWS = 20_000;
const PAGE_SIZE = 1_000;
/** Rows handed to the page for its table; totals are computed over all of them. */
const TABLE_ROWS = 100;

/**
 * ML-55. How old a `started` run must be before it counts as having no
 * outcome. Every run was counted, so a run still in flight (the assistant
 * mid-answer when someone opened this page) showed as "billed, never
 * reported back". A model call cannot outlive its request timeout (55s by
 * default, `aiRequestTimeoutMs`) or the function it runs in (Vercel stops
 * the longest at about 13 minutes), so past fifteen minutes nothing will
 * report back.
 */
export const STRANDED_AFTER_MS = 15 * 60_000;

/** Exported for `spend.test.ts`. */
export function summarise(
  runs: SpendRun[],
  truncated = false,
  now: Date = new Date(),
  providerCalls: { provider: string; credits: number | string | null }[] = [],
): SpendSummary {
  const byTask = new Map<string, { runs: number; cents: number }>();
  const byFeature = new Map<Feature, { runs: number; cents: number }>();
  const byModel = new Map<string, { runs: number; cents: number }>();
  const economy = new Map<string, { runs: number; escalated: number }>();

  let totalCents = 0;
  let strandedCount = 0;
  let failedCount = 0;
  let cachedInput = 0;
  let totalInput = 0;

  for (const run of runs) {
    totalCents += run.costCents;
    if (run.status === "started" && now.getTime() - Date.parse(run.createdAt) > STRANDED_AFTER_MS) strandedCount++;
    if (run.status === "failed") failedCount++;

    cachedInput += run.cacheReadTokens;
    totalInput += run.inputTokens + run.cacheReadTokens;

    const task = byTask.get(run.task) ?? { runs: 0, cents: 0 };
    byTask.set(run.task, { runs: task.runs + 1, cents: task.cents + run.costCents });

    const feature = featureOf(run.task);
    const f = byFeature.get(feature) ?? { runs: 0, cents: 0 };
    byFeature.set(feature, { runs: f.runs + 1, cents: f.cents + run.costCents });

    const cheaper = leanRoutes()
      ? firstRoute(run.task as Parameters<typeof firstRoute>[0])
      : (ECONOMY_ROUTES as Record<string, { model: string } | undefined>)[run.task];
    if (cheaper && run.model === cheaper.model) {
      const e = economy.get(run.task) ?? { runs: 0, escalated: 0 };
      economy.set(run.task, { runs: e.runs + 1, escalated: e.escalated + (run.status === "failed" ? 1 : 0) });
    }

    const model = byModel.get(run.model) ?? { runs: 0, cents: 0 };
    byModel.set(run.model, { runs: model.runs + 1, cents: model.cents + run.costCents });
  }

  const rank = <T extends { cents: number }>(entries: T[]) =>
    [...entries].sort((a, b) => b.cents - a.cents);

  return {
    runs: runs.slice(0, TABLE_ROWS),
    runCount: runs.length,
    truncated,
    totalCents,
    strandedCount,
    failedCount,
    byTask: rank([...byTask].map(([task, v]) => ({ task, ...v }))),
    byModel: rank([...byModel].map(([model, v]) => ({ model, ...v }))),
    byFeature: rank([...byFeature].map(([feature, v]) => ({ feature, ...v }))),
    providers: summariseProviders(providerCalls),
    // Null rather than 0 when nothing has run. "0% cache hit rate" is a claim
    // about caching; "no data" is the truth, and §7 is the whole reason this
    // codebase distinguishes them.
    cacheHitRate: totalInput > 0 ? cachedInput / totalInput : null,
    economy: [...economy].map(([task, v]) => ({ task, ...v })).sort((a, b) => b.runs - a.runs),
  };
}

interface AiRunRow {
  id: string;
  task: string;
  model: string;
  status: string;
  cost_cents: number | string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  latency_ms: number | null;
  created_at: string;
}

function toRun(row: AiRunRow): SpendRun {
  return {
    id: row.id,
    task: row.task,
    model: row.model,
    status:
      row.status === "succeeded" || row.status === "failed" ? row.status : "started",
    // `cost_cents` is `numeric`, which PostgREST returns as a string to avoid
    // the precision loss a float would introduce. Number() here is safe for
    // display; it must not become the basis of an invoice.
    costCents: Number(row.cost_cents ?? 0),
    inputTokens: row.input_tokens ?? 0,
    outputTokens: row.output_tokens ?? 0,
    cacheReadTokens: row.cache_read_tokens ?? 0,
    latencyMs: row.latency_ms,
    createdAt: row.created_at,
  };
}

/** One day's figures, for drawing. A day with no input tokens has no cache rate: it is unknown, not 0%. */
export interface SpendTrend {
  points: { short: string; long: string }[];
  weekly: boolean;
  cents: number[];
  runs: number[];
  failed: number[];
  cacheRate: (number | null)[];
  /** The period before, or null when it was not read. */
  before: { cents: number[]; runs: number[]; failed: number[]; totalCents: number; runCount: number; failedCount: number } | null;
}

export type SpendRunBefore = Pick<SpendRun, "status" | "costCents" | "createdAt">;

export function spendTrend(runs: readonly SpendRun[], before: readonly SpendRunBefore[] | null, window: { from: Date; to: Date }, now: Date): SpendTrend {
  const { buckets, weekly } = bucketsOf(window, now);
  const at = (r: { createdAt: string }) => Date.parse(r.createdAt);
  const shift = window.to.getTime() - window.from.getTime();
  const earlier = (r: { createdAt: string }) => at(r) + shift;
  const one = (failed: boolean) => (r: SpendRunBefore) => (failed && r.status !== "failed" ? 0 : 1);
  const cached = sumByBucket(buckets, runs, at, (r) => r.cacheReadTokens);
  const input = sumByBucket(buckets, runs, at, (r) => r.inputTokens + r.cacheReadTokens);
  return {
    points: pointsOf(buckets),
    weekly,
    cents: sumByBucket(buckets, runs, at, (r) => r.costCents),
    runs: sumByBucket(buckets, runs, at),
    failed: sumByBucket(buckets, runs, at, one(true)),
    cacheRate: input.map((n, i) => (n > 0 ? cached[i]! / n : null)),
    before: before && {
      cents: sumByBucket(buckets, before, earlier, (r) => r.costCents),
      runs: sumByBucket(buckets, before, earlier),
      failed: sumByBucket(buckets, before, earlier, one(true)),
      totalCents: before.reduce((s, r) => s + r.costCents, 0),
      runCount: before.length,
      failedCount: before.filter((r) => r.status === "failed").length,
    },
  };
}

/** The same length of time just before the window: three narrow columns, and null past the ceiling rather than part of it. */
async function readBefore(db: TenantClient, orgId: string, window: { from: Date; to: Date }): Promise<SpendRunBefore[] | null> {
  const from = new Date(2 * window.from.getTime() - window.to.getTime()).toISOString();
  const out: SpendRunBefore[] = [];
  for (let at = 0; at < MAX_ROWS; at += PAGE_SIZE) {
    const { data, error } = await db
      .from("ai_runs")
      .select("status, cost_cents, created_at")
      .eq("org_id", orgId)
      .gte("created_at", from)
      .lt("created_at", window.from.toISOString())
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(at, at + PAGE_SIZE - 1);
    if (error) throw new Error(`Could not read ai_runs before the period: ${error.message}`);
    const rows = (data ?? []) as { status: string; cost_cents: number | string | null; created_at: string }[];
    out.push(...rows.map((r) => ({ status: r.status as SpendRun["status"], costCents: Number(r.cost_cents ?? 0), createdAt: r.created_at })));
    if (rows.length < PAGE_SIZE) return out;
  }
  return null;
}

export async function getSpend(orgId: string, days: SpendDays = 30): Promise<Loaded<SpendSummary & { trend: SpendTrend }>> {
  return load(
    async (db: TenantClient) => {
      const now = new Date();
      const window = { from: new Date(now.getTime() - days * 86_400_000), to: now };
      const since = window.from.toISOString();

      const rows: Parameters<typeof toRun>[0][] = [];
      for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
        const { data, error } = await db
          .from("ai_runs")
          .select(
            "id, task, model, status, cost_cents, input_tokens, output_tokens, cache_read_tokens, latency_ms, created_at",
          )
          .eq("org_id", orgId)
          .gte("created_at", since)
          // Matches `ai_runs_cost_idx (org_id, task, created_at desc)` on its
          // first and third columns, so the ordering is index-supported rather
          // than a sort of the whole window.
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        // Not caught and downgraded to fixtures. A configured deployment that
        // quietly showed invented spend instead of an error would be showing
        // someone a number they might act on.
        if (error) throw new Error(`Could not read ai_runs: ${error.message}`);

        rows.push(...((data ?? []) as Parameters<typeof toRun>[0][]));
        if ((data ?? []).length < PAGE_SIZE) break;
      }

      /* P1-6: data-provider calls over the same window. Credits only; the
         price is estimated in code (lib/spend-attribution.ts). */
      const calls: { provider: string; credits: number | string | null }[] = [];
      for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
        const { data, error } = await db
          .from("provider_calls")
          .select("provider, credits")
          .eq("org_id", orgId)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw new Error(`Could not read provider_calls: ${error.message}`);
        calls.push(...((data ?? []) as typeof calls));
        if ((data ?? []).length < PAGE_SIZE) break;
      }

      const runs = rows.map(toRun);
      const truncated = rows.length >= MAX_ROWS;
      return {
        ...summarise(runs, truncated, now, calls),
        trend: spendTrend(runs, truncated ? null : await readBefore(db, orgId, window), window, now),
      };
    },
    () => ({
      ...summarise(DEMO_RUNS, false, new Date(), DEMO_PROVIDER_CALLS),
      trend: spendTrend(DEMO_RUNS, null, { from: new Date(DEMO_NOW.getTime() - days * 86_400_000), to: DEMO_NOW }, DEMO_NOW),
    }),
  );
}

/** The example runs are from August; their chart is drawn as it stood then. */
const DEMO_NOW = new Date("2026-08-13T18:00:00Z");

/**
 * Demo figures.
 *
 * Shaped like a real week rather than picked to look good: the run that is
 * still `started` is there because that state is the whole point of writing
 * the accounting row before the call, and a demo that never shows it teaches
 * the wrong thing about the screen.
 */
const DEMO_RUNS: SpendRun[] = [
  {
    id: "run_01",
    task: "qualify_opportunity",
    model: "claude-opus-5-5",
    status: "succeeded",
    costCents: 41.2,
    inputTokens: 4_800,
    outputTokens: 2_100,
    cacheReadTokens: 38_400,
    latencyMs: 24_800,
    createdAt: "2026-08-13T09:12:00Z",
  },
  {
    id: "run_02",
    task: "research_company",
    model: "claude-opus-5-5",
    status: "succeeded",
    costCents: 88.6,
    inputTokens: 12_300,
    outputTokens: 3_400,
    cacheReadTokens: 41_000,
    latencyMs: 51_300,
    createdAt: "2026-08-13T08:44:00Z",
  },
  {
    id: "run_03",
    task: "explain_why_now",
    model: "claude-opus-5-5",
    status: "succeeded",
    costCents: 12.4,
    inputTokens: 2_100,
    outputTokens: 900,
    cacheReadTokens: 38_400,
    latencyMs: 9_100,
    createdAt: "2026-08-13T08:41:00Z",
  },
  {
    id: "run_04",
    task: "qualify_opportunity",
    model: "claude-opus-5-5",
    status: "failed",
    costCents: 6.1,
    inputTokens: 1_200,
    outputTokens: 0,
    cacheReadTokens: 38_400,
    latencyMs: 3_200,
    createdAt: "2026-08-12T16:02:00Z",
  },
  {
    id: "run_05",
    task: "research_company",
    model: "claude-opus-5-5",
    status: "started",
    costCents: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    latencyMs: null,
    createdAt: "2026-08-12T15:58:00Z",
  },
  {
    id: "run_06",
    task: "recommend_sources",
    model: "claude-opus-5-5",
    status: "succeeded",
    costCents: 19.8,
    inputTokens: 3_100,
    outputTokens: 1_600,
    cacheReadTokens: 12_000,
    latencyMs: 14_400,
    createdAt: "2026-08-11T11:20:00Z",
  },
];

/** Demo provider calls: a week of enrichment and page reads. */
const DEMO_PROVIDER_CALLS: { provider: string; credits: number }[] = [
  ...Array.from({ length: 12 }, () => ({ provider: "apollo", credits: 1 })),
  ...Array.from({ length: 9 }, () => ({ provider: "zerobounce", credits: 1 })),
  ...Array.from({ length: 40 }, () => ({ provider: "firecrawl", credits: 1 })),
];
