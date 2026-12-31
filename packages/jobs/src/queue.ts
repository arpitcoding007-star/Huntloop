/**
 * The queue — `job_executions` from `0004`, made claimable by `0008`.
 *
 * ── Why a table and not a hosted queue ───────────────────────────────────
 *
 * The same argument `0005` makes about the rate limiter, and it holds better
 * here. Every job in this system either reads a web page or calls a model, so
 * the unit of work is seconds to tens of seconds; the queue round trip is
 * noise against that. A Postgres table is transactional with the rows the job
 * is about, is backed up with them, and is visible in the same SQL editor —
 * none of which is true of a queue in another service.
 *
 * `INNGEST_*` being configured changes where the *tick* comes from, not where
 * the work lives. See `src/index.ts`.
 *
 * ── The two properties that make it correct ──────────────────────────────
 *
 * At-least-once, not exactly-once. `claim_job_executions` hands a row to one
 * worker under `for update skip locked`, and `requeue_stalled_jobs` gives it
 * back if that worker dies — so a job can run twice, and every handler is
 * written to tolerate that. Exactly-once across a network is not available,
 * and pretending otherwise is how duplicate emails get sent.
 *
 * Idempotent enqueue. `idempotency_key` is unique among queued and running
 * rows, so "scan source X" enqueued by both the scheduler and a Scan Now
 * button is one job.
 */
import type { AdminClient } from "@huntloop/db/admin";
import { adminClient } from "./scope.ts";

/**
 * Every kind of work this system does.
 *
 * A closed union, so the registry in `registry.ts` is exhaustive by type and a
 * job name with no handler cannot be enqueued.
 */
export type JobName =
  | "schedule_scans"
  | "scan_source"
  /* P1-5: the second half of a batched scan. */
  | "collect_signal_batch"
  | "kn_ingest"
  | "research_company"
  | "score_opportunity"
  | "enrich_person"
  | "schedule_syncs"
  | "schedule_sends"
  | "sync_mailbox"
  | "advance_enrollments"
  | "send_message"
  | "schedule_learning"
  | "analyze_performance"
  /* 0011–0020: the provider era. Discovery, enrichment, identity and
     contact selection, each added with its handler in the same change —
     the registry is a total map, so a name here with no handler is a
     compile error rather than a job that queues and fails three times. */
  | "schedule_discovery"
  | "discover_companies"
  | "enrich_company"
  | "rank_contacts"
  | "resolve_entity"
  /* 0021: the competitor subsystem's two jobs — one that reads a competitor's
     own site, one that links what a source said about a prospect to the
     competitor list. */
  | "research_competitor"
  | "resolve_competitor_mentions"
  /* "Why this person", rewritten when new evidence may name the contact. */
  | "refresh_person_reason"
  /* 0021: compliance. `0017` built the erasure and retention SQL and nothing
     called it; these are the two jobs that do. */
  | "purge_contact_data"
  | "enforce_retention"
  /* SCO-03: rescoring after the profile or the rules that produced the
     existing scores have changed underneath them. */
  | "recompute_scores"
  | "schedule_recomputes"
  /* The signal capability: hiring/job-posting evidence, refreshed on its own
     48-hour cadence rather than piggybacking on enrich_company's 30-day one. */
  | "schedule_signal_fetches"
  /* FLOW-003 (0099): the duplicate check for companies no discovery run created. */
  | "schedule_resolutions"
  /* 0105: pending Reveal Work Email requests become enrich_person jobs. */
  | "schedule_reveals"
  /* 0105: weekly re-reads of a company's own site, for companies that asked. */
  | "schedule_site_refresh"
  /* FLOW-002: a hot verdict whose newest trigger is past the window becomes warm. */
  | "age_priorities"
  | "fetch_company_signals"
  /* What a company announced on its own site, asked for by the job above. */
  | "read_company_posts"
  /* CRM sync: push an opportunity to HubSpot and record what came back. */
  | "sync_hubspot"
  /* CRM-104: HubSpot stages read back daily for every pushed deal. */
  | "schedule_crm_readback"
  | "read_hubspot_stages"
  /* MAP-001: the producer for CRM pushes, contact discovery and enrichment
     refresh after onboarding. */
  | "schedule_followups"
  /* 0039: a competitor's named customers, researched when a person opts in. */
  | "prospect_competitor_customers"
  /* 0040: the product's own email — join requests, and the daily digest. */
  | "send_notifications"
  | "send_digests"
  /* 0108: a signed webhook and a Slack channel told what turned hot. */
  | "send_outbound"
  /* 0042: demand intelligence — group what prospects said into themes. */
  | "schedule_demand"
  | "cluster_demand"
  /* 0044: the learning layer — one person's habits, from their own actions. */
  | "schedule_preferences"
  | "learn_preferences"
  /* 0048: whether a mailbox's domain can send cold email at all. */
  | "check_mailbox_domain"
  /* P2-4: facts a company's homepage states about itself, read without a model. */
  | "profile_company"
  /* 0081: the learning loop's verdicts — measure every live experiment daily. */
  | "evaluate_experiments"
  /* 0082: whether scores still predict replies — weekly per workspace. */
  | "check_score_drift"
  /* 0060: Exchange — match open needs against offerings, and keep them current. */
  | "schedule_matching"
  | "match_needs"
  /* 0063: an accepted introduction becomes a "Stated need" opportunity. */
  | "create_intro_opportunities"
  /* 0064: Exchange alerts, introduction and message emails, re-confirm reminders. */
  | "send_exchange_notifications";

export interface JobRow {
  id: string;
  org_id: string | null;
  job_name: JobName;
  status: string;
  attempts: number;
  max_attempts: number;
  payload: Record<string, unknown>;
  run_at: string;
  error: string | null;
}

export interface EnqueueOptions {
  orgId: string | null;
  name: JobName;
  payload?: Record<string, unknown>;
  /** When to run. Omitted means now. */
  runAt?: Date;
  /** Collapses duplicates while one is queued or running. */
  idempotencyKey?: string;
  maxAttempts?: number;
}

export interface Enqueued {
  id: string | null;
  /** False when an identical job was already queued or running, or the firewall refused it. */
  created: boolean;
}

export async function enqueue(
  options: EnqueueOptions,
  db: AdminClient = adminClient(),
): Promise<Enqueued> {
  const row = {
    org_id: options.orgId,
    job_name: options.name,
    payload: options.payload ?? {},
    run_at: (options.runAt ?? new Date()).toISOString(),
    idempotency_key: options.idempotencyKey ?? null,
    max_attempts: options.maxAttempts ?? 3,
    status: "queued",
  };

  const { data, error } = await db
    .from("job_executions")
    .insert(row)
    .select("id")
    .maybeSingle();

  if (error) {
    /* 23505 is the idempotency index doing its job, which is a success from
       the caller's point of view: the work they asked for is already going to
       happen. Every other code is a real failure and is raised. */
    if (error.code === "23505") return { id: null, created: false };
    throw new Error(`enqueue(${options.name}): ${error.message}`);
  }

  /* No row back and no error: 0066's firewall dropped a job about an Exchange
     company. Nothing was queued, so nothing is reported as queued. */
  return { id: data ? String(data.id) : null, created: Boolean(data) };
}

/** Claims up to `limit` due jobs for this worker. Atomic — see `0008`. */
export async function claim(
  limit: number,
  worker: string,
  db: AdminClient = adminClient(),
): Promise<JobRow[]> {
  const { data, error } = await db.rpc("claim_job_executions", {
    p_limit: limit,
    p_worker: worker,
  });
  if (error) throw new Error(`claim: ${error.message}`);
  return (data ?? []) as JobRow[];
}

/**
 * How long the oldest due job has waited, in seconds; 0 when nothing is due.
 *
 * The number that tells a stopped engine from a quiet one (P0-6). A tick that
 * claims nothing looks the same either way; a due job that has waited fifteen
 * minutes means ticks are not arriving, or not keeping up. Null when it cannot
 * be read, so a failed probe never reads as healthy.
 */
export async function oldestDueSeconds(db: AdminClient = adminClient()): Promise<number | null> {
  const now = new Date();
  const { data, error } = await db
    .from("job_executions")
    .select("run_at")
    .eq("status", "queued")
    .lte("run_at", now.toISOString())
    .order("run_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  const runAt = (data as { run_at?: string } | null)?.run_at;
  return runAt ? Math.max(0, Math.round((now.getTime() - new Date(runAt).getTime()) / 1000)) : 0;
}

/**
 * Seconds since the last sweep, `"never"` when none has run, null when unreadable.
 *
 * V-15: `oldestDueSeconds` cannot see a tick that stopped arriving on a quiet
 * queue. Every sweeper is enqueued by the tick itself, so nothing due ever
 * builds up, and the lag reads 0 for an engine that is not running at all.
 * The sweep's own rows are the heartbeat: `sweep()` writes a cross-tenant row
 * (`org_id` null) on every tick that finds the previous sweep finished, and
 * nothing else writes one.
 */
export async function lastSweepSeconds(
  db: AdminClient = adminClient(),
): Promise<number | "never" | null> {
  const { data, error } = await db
    .from("job_executions")
    .select("created_at")
    .is("org_id", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  const createdAt = (data as { created_at?: string } | null)?.created_at;
  if (!createdAt) return "never";
  const at = new Date(createdAt).getTime();
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.round((Date.now() - at) / 1000));
}

export async function succeed(
  jobId: string,
  result: Record<string, unknown>,
  db: AdminClient = adminClient(),
): Promise<void> {
  const { error } = await db
    .from("job_executions")
    .update({
      status: "succeeded",
      finished_at: new Date().toISOString(),
      locked_at: null,
      locked_by: null,
      error: null,
      result,
    })
    .eq("id", jobId);
  if (error) throw new Error(`succeed(${jobId}): ${error.message}`);
}

/**
 * Records a failure, and decides whether it gets another go.
 *
 * Backoff is exponential from the attempt count the claim already incremented,
 * so a source that is down is retried in a minute, then four, then nine —
 * rather than hammering a host that is already struggling.
 *
 * `permanent` skips the retries entirely. Some failures are answers: a source
 * whose URL does not parse will not parse next time either, and three attempts
 * at it is three times the log noise for the same outcome.
 */
export async function markFailed(
  job: JobRow,
  message: string,
  options: { permanent?: boolean } = {},
  db: AdminClient = adminClient(),
): Promise<void> {
  const exhausted = options.permanent || job.attempts >= job.max_attempts;
  const backoffMinutes = Math.min(job.attempts * job.attempts, 60);

  const { error } = await db
    .from("job_executions")
    .update({
      status: exhausted ? "failed" : "queued",
      error: message.slice(0, 2000),
      finished_at: exhausted ? new Date().toISOString() : null,
      locked_at: null,
      locked_by: null,
      run_at: exhausted
        ? job.run_at
        : new Date(Date.now() + backoffMinutes * 60_000).toISOString(),
    })
    .eq("id", job.id);

  if (error) throw new Error(`markFailed(${job.id}): ${error.message}`);
}

/**
 * Gives a claimed job back untouched (JOB-010).
 *
 * For a job the worker never started — out of time before its turn. Going
 * through `markFailed` charged it an attempt and pushed it back by minutes,
 * so a job could exhaust its retries without ever running. This undoes the
 * claim instead: same attempt count, same place in the queue.
 */
export async function release(job: JobRow, db: AdminClient = adminClient()): Promise<void> {
  const { error } = await db
    .from("job_executions")
    .update({
      status: "queued",
      attempts: Math.max(0, job.attempts - 1),
      locked_at: null,
      locked_by: null,
    })
    .eq("id", job.id)
    .eq("status", "running");
  if (error) throw new Error(`release(${job.id}): ${error.message}`);
}

/** Hands abandoned work back to the queue. Called at the start of every tick. */
export async function requeueStalled(db: AdminClient = adminClient()): Promise<number> {
  const { data, error } = await db.rpc("requeue_stalled_jobs", {});
  if (error) throw new Error(`requeueStalled: ${error.message}`);
  return Number(data ?? 0);
}
