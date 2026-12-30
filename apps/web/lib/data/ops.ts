import "server-only";
import { pauseState } from "@huntloop/db/pause";
import type { TenantClient } from "@huntloop/db";
import { SCORECARD_DAYS, providerScorecard, type ProviderScore } from "../ops/provider-scorecard";
import { summariseWebReading, type WebReadingSnapshot } from "../ops/web-reading";
import { bucketsOf, pointsOf, sumByBucket } from "../charts/buckets";
import { paged } from "./performance";

/**
 * The operator's view of the engine — `0019`'s views, read through RLS.
 *
 * ── Why this file exists ─────────────────────────────────────────────────
 *
 * `JOB-01`: a job that exhausted its attempts set `status = 'failed'` and was
 * never seen by anybody again. `markFailed` had no reader. The work simply did
 * not happen, and the only symptom was an absence — a company that never got
 * researched, a message that never went — which is the hardest kind of failure
 * to notice and the easiest to misattribute to the product being bad at its
 * job.
 *
 * `0019` built the views and the retry/cancel functions to fix that and
 * nothing called them, so the dead letter queue existed and remained
 * unreadable. This is the read half.
 *
 * ── Why every one of these is a view and not a query ─────────────────────
 *
 * So the screen and any future alerting agree by construction. A page that
 * computed "is the backlog old" with its own predicate would eventually
 * disagree with the one an operator runs in the SQL editor at 2am, and the
 * disagreement would be discovered during the incident rather than before it.
 *
 * Every view is `security_invoker`, so a member sees their own org and nobody
 * else's — asserted structurally by the migration suite.
 */

export interface JobHealthRow {
  jobName: string;
  status: string;
  jobs: number;
  newest: string | null;
  /** Seconds since the oldest still-queued job was due. Null when none are. */
  oldestDueSeconds: number | null;
  exhausted: number;
}

export interface DeadLetter {
  id: string;
  jobName: string;
  error: string | null;
  attempts: number;
  maxAttempts: number;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  /** False when a retry would fail identically. See `0019`'s note. */
  retryable: boolean;
}

export interface QueuePressure {
  queued: number;
  running: number;
  oldestDue: string | null;
  /** This org's share of everything queued across the estate, 0–1. */
  shareOfQueue: number | null;
}

/** One provider capability over the last 24 hours — `provider_health` (0019). */
export interface ProviderHealthRow {
  provider: string;
  capability: string;
  calls: number;
  cacheHits: number;
  succeeded: number;
  failed: number;
  rateLimited: number;
  credits: number;
  p95Ms: number | null;
  lastFailureAt: string | null;
}

export interface OpsSnapshot {
  health: JobHealthRow[];
  dead: DeadLetter[];
  pressure: QueuePressure | null;
  /** Provider calls in the last 24 hours. Empty when none were made. */
  providers: ProviderHealthRow[];
  /** Each provider over the last SCORECARD_DAYS (ML-14). Empty when none was used. */
  scorecard: ProviderScore[];
  /** Panels that could not be read (PANEL-405). Shown as unread, never as empty. */
  unreadable: string[];
  /** Operator pauses in force (PANEL-410). */
  pauses: { scope: "sends" | "ai" | "providers"; reason: string }[];
  /**
   * Reading the web (web-reading plan, phase 5): enabled sources whose page
   * needs a browser and was not rendered, sources being rendered, and sources
   * a site's robots.txt closes. Render calls and cache hits are in
   * `providers` under `web.render`.
   */
  webReading?: WebReadingSnapshot;
  /** Finished jobs a day over the last week, or null when they could not be read. */
  week: JobWeek | null;
}

export interface JobWeek {
  points: { short: string; long: string }[];
  succeeded: number[];
  failed: number[];
  /** More finished than the ceiling: only the newest days are shown. */
  capped: boolean;
}

const WEEK_CEILING = 5_000;

async function loadWeek(db: TenantClient, orgId: string): Promise<JobWeek> {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * 86_400_000);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- paged rows, no generated types (DB-03)
  const q = db as any;
  const { rows, capped } = await paged(
    (a, b) =>
      q
        .from("job_executions")
        .select("status, created_at")
        .eq("org_id", orgId)
        .in("status", ["succeeded", "failed"])
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false })
        .range(a, b),
    WEEK_CEILING,
    "finished jobs",
    "opsSnapshot",
  );
  const list = rows as { status: string; created_at: string }[];
  const from = capped ? new Date(list.at(-1)!.created_at) : since;
  const { buckets } = bucketsOf({ from, to: now }, now);
  const per = (status: string) => sumByBucket(buckets, list.filter((r) => r.status === status), (r) => Date.parse(r.created_at));
  return { points: pointsOf(buckets), succeeded: per("succeeded"), failed: per("failed"), capped };
}

/**
 * Everything the ops screen renders, in three reads.
 *
 * Failures are named in `unreadable` rather than thrown. An ops screen that 500s when one
 * of its panels cannot be read is an ops screen that is unavailable exactly
 * when it is needed — the same reasoning `recentJobs` uses.
 */
export async function opsSnapshot(
  db: TenantClient,
  orgId: string,
  deadLimit = 50,
): Promise<OpsSnapshot> {
  const SCOPES = ["sends", "ai", "providers"] as const;
  const pausedReads = Promise.all(SCOPES.map((scope) => pauseState(db, scope, orgId)));
  const scorecardRead = loadScorecard(db, orgId).then(
    (rows) => ({ rows, failed: false }),
    () => ({ rows: [] as ProviderScore[], failed: true }),
  );
  const weekRead = loadWeek(db, orgId).catch(() => null);
  const [health, dead, pressure, providers, sources] = await Promise.all([
    db
      .from("job_health")
      .select("job_name, status, jobs, newest, oldest_due_seconds, exhausted")
      .eq("org_id", orgId)
      .order("jobs", { ascending: false }),
    db
      .from("job_dead_letters")
      .select("id, job_name, error, attempts, max_attempts, payload, created_at, updated_at, retryable")
      .eq("org_id", orgId)
      .order("updated_at", { ascending: false })
      .limit(deadLimit),
    db
      .from("queue_pressure")
      .select("queued, running, oldest_due, share_of_queue")
      .eq("org_id", orgId)
      .maybeSingle(),
    /* The view was built in 0019 and nothing read it (COMMAND.md §16.1 D1).
       It is the answer to "is Apollo down, or is it us?". */
    db
      .from("provider_health")
      .select("provider, capability, calls, cache_hits, succeeded, failed, rate_limited, credits, p95_ms, last_failure_at")
      .eq("org_id", orgId)
      .order("calls", { ascending: false }),
    db
      .from("sources")
      .select("id, name, config, last_error")
      .eq("org_id", orgId)
      .eq("is_enabled", true)
      .is("deleted_at", null)
      .limit(1000),
  ]);

  const scorecard = await scorecardRead;
  const week = await weekRead;
  const unreadable = (
    [
      ["jobs", health.error],
      ["failures", dead.error],
      ["queue", pressure.error],
      ["providers", providers.error],
      ["scorecard", scorecard.failed],
      ["web reading", sources.error],
      ["finished jobs", week === null],
    ] as const
  )
    .filter(([, e]) => e)
    .map(([what]) => what as string);
  const pauses = (await pausedReads).flatMap((p, i) => (p.paused ? [{ scope: SCOPES[i]!, reason: p.reason ?? "" }] : []));

  return {
    week,
    unreadable,
    pauses,
    scorecard: scorecard.rows,
    webReading: summariseWebReading((sources.data ?? []) as { id: unknown; name: unknown; config: unknown; last_error: unknown }[]),
    health: (health.data ?? []).map((row) => ({
      jobName: String(row.job_name),
      status: String(row.status),
      jobs: Number(row.jobs ?? 0),
      newest: row.newest ? String(row.newest) : null,
      oldestDueSeconds:
        row.oldest_due_seconds === null || row.oldest_due_seconds === undefined
          ? null
          : Number(row.oldest_due_seconds),
      exhausted: Number(row.exhausted ?? 0),
    })),
    dead: (dead.data ?? []).map((row) => ({
      id: String(row.id),
      jobName: String(row.job_name),
      error: row.error ? String(row.error) : null,
      attempts: Number(row.attempts ?? 0),
      maxAttempts: Number(row.max_attempts ?? 0),
      payload: (row.payload ?? {}) as Record<string, unknown>,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      retryable: Boolean(row.retryable),
    })),
    pressure: pressure.data
      ? {
          queued: Number(pressure.data.queued ?? 0),
          running: Number(pressure.data.running ?? 0),
          oldestDue: pressure.data.oldest_due ? String(pressure.data.oldest_due) : null,
          shareOfQueue:
            pressure.data.share_of_queue === null || pressure.data.share_of_queue === undefined
              ? null
              : Number(pressure.data.share_of_queue),
        }
      : null,
    providers: (providers.data ?? []).map((row) => ({
      provider: String(row.provider),
      capability: String(row.capability),
      calls: Number(row.calls ?? 0),
      cacheHits: Number(row.cache_hits ?? 0),
      succeeded: Number(row.succeeded ?? 0),
      failed: Number(row.failed ?? 0),
      rateLimited: Number(row.rate_limited ?? 0),
      credits: Number(row.credits ?? 0),
      p95Ms: row.p95_ms === null || row.p95_ms === undefined ? null : Number(row.p95_ms),
      lastFailureAt: row.last_failure_at ? String(row.last_failure_at) : null,
    })),
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- paged rows, no generated types (DB-03) */
const SCORECARD_CEILING = 20_000;

/**
 * The provider scorecard's three reads (ML-14): the ledger, the email
 * addresses providers supplied, and the addresses that bounced. What each
 * number means is in `lib/ops/provider-scorecard.ts`.
 */
async function loadScorecard(db: TenantClient, orgId: string): Promise<ProviderScore[]> {
  const since = new Date(Date.now() - SCORECARD_DAYS * 86_400_000).toISOString();
  const q = db as any;
  const [calls, addresses, bounced] = await Promise.all([
    paged(
      (a, b) =>
        q
          .from("provider_calls")
          .select("provider, outcome, credits")
          .eq("org_id", orgId)
          .gte("created_at", since)
          .order("created_at", { ascending: true })
          .range(a, b),
      SCORECARD_CEILING,
      "provider calls",
      "opsSnapshot",
    ),
    paged(
      (a, b) =>
        q
          .from("contact_points")
          .select("provider, value, verification_status")
          .eq("org_id", orgId)
          .eq("kind", "email")
          .gte("created_at", since)
          .is("deleted_at", null)
          .order("created_at", { ascending: true })
          .range(a, b),
      SCORECARD_CEILING,
      "provider addresses",
      "opsSnapshot",
    ),
    paged(
      (a, b) =>
        q
          .from("suppressions")
          .select("value")
          .eq("org_id", orgId)
          .eq("kind", "email")
          .eq("source", "bounce")
          .order("value", { ascending: true })
          .range(a, b),
      SCORECARD_CEILING,
      "bounced addresses",
      "opsSnapshot",
    ),
  ]);
  return providerScorecard({
    calls: calls.rows.map((r: any) => ({ provider: String(r.provider), outcome: String(r.outcome), credits: Number(r.credits ?? 0) })),
    addresses: addresses.rows.map((r: any) => ({
      provider: r.provider ? String(r.provider) : null,
      value: String(r.value ?? ""),
      status: r.verification_status ? String(r.verification_status) : null,
    })),
    bounced: new Set(bounced.rows.map((r: any) => String(r.value ?? "").trim().toLowerCase())),
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */
