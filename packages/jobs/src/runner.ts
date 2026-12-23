/**
 * One tick of the engine.
 *
 * Claim a few jobs, run them, record what happened. That is the whole loop,
 * and everything interesting about it is in what it refuses to do:
 *
 * **It does not run forever.** `tick()` takes a deadline and stops claiming
 * when it is close. The runner is invoked from a serverless function with a
 * hard execution limit, and a worker killed mid-job leaves rows in `running`
 * that only `requeue_stalled_jobs` can recover — ten minutes later. Finishing
 * early and being invoked again is strictly better than being killed.
 *
 * **It runs a few jobs at once, not many.** Jobs mostly wait on a page, a
 * provider or a model, so `concurrency` lanes share an invocation (P1-1) and
 * `batches` claims again while the queue keeps it busy (JOB-012). Both stay
 * small: one Postgres pool and one Anthropic rate limit are shared by all of
 * it. Two runners still claim disjoint sets, because `claim_job_executions`
 * uses `for update skip locked`.
 *
 * **It does not let one job's failure end the tick.** A handler that throws is
 * recorded against its own row and the loop continues, because the alternative
 * is one poisoned payload stopping every other org's work.
 */
import { optional } from "@huntloop/db/read";
import type { AdminClient } from "@huntloop/db/admin";
import { withAiDeadline } from "@huntloop/ai";
import { OrgScope, adminClient } from "./scope.ts";
import { HANDLERS } from "./registry.ts";
import {
  claim,
  enqueue,
  markFailed,
  oldestDueSeconds,
  release,
  requeueStalled,
  succeed,
  type JobName,
  type JobRow,
} from "./queue.ts";

export interface TickOptions {
  /** Upper bound on jobs claimed in this invocation. */
  limit?: number;
  /** Stop claiming once within `reserveMs` of this. Defaults to 60s from now. */
  deadline?: Date;
  /** Milliseconds to keep in hand for the last job to finish and report. */
  reserveMs?: number;
  /** Identifies this worker in `job_executions.locked_by`. */
  worker?: string;
  /** Jobs run at once within this tick. Defaults to 1. */
  concurrency?: number;
  /**
   * JOB-012: batches of `limit` claimed while time remains and the last
   * batch came back full. Defaults to 1.
   */
  batches?: number;
}

/**
 * What an HTTP driver runs per invocation (JOB-012). Shared by the cron and
 * Inngest routes, which drifted apart when each kept its own numbers. Up to
 * sixty jobs a minute-long tick, four at a time, claimed twelve at once so a
 * dead invocation strands at most twelve.
 */
export const TICK_DEFAULTS = { limit: 12, concurrency: 4, batches: 5 } as const;

export interface TickReport {
  claimed: number;
  succeeded: number;
  failed: number;
  requeued: number;
  /** True when the deadline stopped the tick with work still queued. */
  stoppedEarly: boolean;
  jobs: { id: string; name: string; ok: boolean; detail: string }[];
  /** Seconds the oldest due job has waited after this tick; null if unreadable. See `oldestDueSeconds`. */
  oldestDueSeconds: number | null;
}

export async function tick(options: TickOptions = {}): Promise<TickReport> {
  const limit = options.limit ?? 5;
  const reserveMs = options.reserveMs ?? 20_000;
  const deadline = options.deadline ?? new Date(Date.now() + 60_000);
  const worker = options.worker ?? `runner-${process.pid}`;

  const report: TickReport = {
    claimed: 0,
    succeeded: 0,
    failed: 0,
    requeued: 0,
    stoppedEarly: false,
    jobs: [],
    oldestDueSeconds: null,
  };

  /* Before claiming, not after. A tick that claims first would take fresh work
     while abandoned work sat in `running` for another cycle — and the whole
     reason a job is abandoned is that something went wrong with it, which is
     the work most worth getting back to. */
  report.requeued = await requeueStalled();

  const maxBatches = Math.max(1, options.batches ?? 1);
  for (let batch = 0; batch < maxBatches; batch++) {
    if (batch > 0 && Date.now() > deadline.getTime() - reserveMs) break;
    const jobs = await claim(limit, worker);
    report.claimed += jobs.length;
    await runBatch(jobs, options, deadline, reserveMs, report);
    /* A short batch means the queue is drained; an early stop means time is. */
    if (jobs.length < limit || report.stoppedEarly) break;
  }

  report.oldestDueSeconds = await oldestDueSeconds().catch(() => null);
  return report;
}

async function runBatch(
  jobs: JobRow[],
  options: TickOptions,
  deadline: Date,
  reserveMs: number,
  report: TickReport,
): Promise<void> {
  /* P1-1: `concurrency` lanes take jobs from the claimed batch in order. Most
     jobs spend their time waiting on a provider or a model, so one at a time
     left a 60-second invocation mostly idle. Parallel is safe for the same
     reason two tick invocations are: every claim is `for update skip locked`
     and every allowance is claimed atomically in the database. */
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 1, jobs.length || 1));
  let next = 0;
  const lane = async () => {
    while (next < jobs.length) {
      const job = jobs[next++]!;
      if (Date.now() > deadline.getTime() - reserveMs) {
        /* Out of time with jobs in hand. They are given back rather than run
           half-way, without a penalty — they never started (JOB-010). */
        await release(job).catch(() => undefined);
        report.stoppedEarly = true;
        continue;
      }

      /* ML-63. Recording a result is a database write, and one that throws
         (a dropped connection) used to reject this lane, which rejected the
         whole tick: the cron saw a 500, the report was lost, and the other
         lanes ran on unattended. The job stays `running` instead, so a later
         tick's `requeueStalled` gives it back, and this lane moves on. */
      const outcome = await runOne(job, deadline).catch((error: unknown) => ({
        ok: false,
        detail: `its result could not be recorded: ${error instanceof Error ? error.message : String(error)}`,
      }));
      if (outcome.ok) {
        report.succeeded++;
        report.jobs.push({ id: job.id, name: job.job_name, ok: true, detail: outcome.detail });
      } else {
        report.failed++;
        report.jobs.push({ id: job.id, name: job.job_name, ok: false, detail: outcome.detail });
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, lane));
}

async function runOne(job: JobRow, deadline?: Date): Promise<{ ok: boolean; detail: string }> {
  const handler = HANDLERS[job.job_name];
  if (!handler) {
    /* Unreachable through `enqueue`, whose `JobName` is a closed union — so
       this is a row written by an older deploy, or by hand. Permanent,
       because no number of retries will invent a handler. */
    await markFailed(job, `No handler for job "${job.job_name}".`, { permanent: true });
    return { ok: false, detail: `no handler for ${job.job_name}` };
  }

  /* The sweepers are the jobs with no org — they ask a cross-tenant question
     and fan the answer out into per-org work. Everything else gets a scope
     bound to its own org id, and a job row that lost its org is a bug rather
     than a global-permission grant. */
  const orgId = job.org_id ?? SWEEPER_ORG;
  if (!job.org_id && !SWEEPERS.has(job.job_name)) {
    await markFailed(job, `${job.job_name} has no org_id.`, { permanent: true });
    return { ok: false, detail: "no org_id" };
  }

  try {
    const context = {
      scope: new OrgScope(orgId, adminClient()),
      payload: job.payload ?? {},
      job,
      now: new Date(),
    };
    /* JOB-202: every model call inside this job gets the time the function
       has left, not a fixed 55s that can outlive it. */
    const outcome = deadline
      ? await withAiDeadline(deadline.getTime(), () => handler(context))
      : await handler(context);

    if (outcome.ok) {
      await succeed(job.id, outcome.result);
      return { ok: true, detail: JSON.stringify(outcome.result) };
    }

    await markFailed(job, outcome.error, { permanent: outcome.permanent });
    return { ok: false, detail: outcome.error };
  } catch (error) {
    /* A throw is a bug rather than a handled failure, so it keeps its retries:
       the commonest cause is a transient network error inside a library that
       does not distinguish them, and giving up on the first would abandon
       recoverable work. */
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    await markFailed(job, message);
    return { ok: false, detail: message };
  }
}

/**
 * The org id a sweeper runs under.
 *
 * `OrgScope` refuses to be constructed without one, which is deliberate — a
 * scope with no org is a scope with no boundary. The sweeper does not use its
 * scope for anything (it reads through `OrgScope.global()` and enqueues per
 * org), so it is given the nil uuid: a value that matches no row, so a sweeper
 * that ever *did* try to read through its scope would read nothing rather than
 * everything.
 */
const SWEEPER_ORG = "00000000-0000-0000-0000-000000000000";

/**
 * The jobs allowed to run without an org.
 *
 * A closed set rather than a flag on the row, because "may read across every
 * tenant" is the most consequential property a job can have and it should be
 * stated in one place that a reviewer can read in full. Everything not listed
 * here fails permanently when its `org_id` is null — a job row that lost its
 * org is a bug, and the safe reading of that bug is "refuse", not "run this
 * against all of them".
 */
const SWEEPERS: ReadonlySet<JobName> = new Set<JobName>([
  "schedule_scans",
  "schedule_syncs",
  "schedule_sends",
  "advance_enrollments",
  "schedule_learning",
  /* `schedule_discovery` is the first sweeper that can spend money, and it is
     listed here for the same reason as the others: a driver that ticks
     without sweeping runs an engine that never notices a scheduled search is
     due. Its own guards — `claim_due_discovery_queries` advancing
     `next_run_at` as part of the claim, and a per-query credit budget — are
     what make that safe, and they are in the handler rather than here so
     `sweep()` stays a list of names a reviewer can read in full. */
  "schedule_discovery",
  /* Retention. Cross-tenant for the same reason as the rest — "which orgs
     have a policy" is not a question inside one org — and the safest sweeper
     here by some distance: it deletes nothing at all unless a customer set a
     number, and `prune_stale_contacts` refuses to touch anybody who has been
     messaged or is a live opportunity's contact. */
  "enforce_retention",
  /* `0023`'s request seam. Cross-tenant for the usual reason — "who has asked
     for a recomputation" is not a question inside one org — and it spends
     money, like `schedule_discovery`, with the same answer: the guards are in
     the claim (`for update skip locked`, one live request per profile) and in
     the per-org AI budget every child score asks for itself. */
  "schedule_recomputes",
  /* The signal capability. Same shape as `schedule_discovery` — cross-tenant,
     spends real credits, and its own guard (the 48-hour staleness check in
     `schedule_signal_fetches` itself, plus `MAX_PER_TICK`) is what makes
     listing it here safe rather than a way to spend a month's budget in one
     sweep. Without this line the handler and its adapter are real and tested
     but nothing ever calls them — exactly the silent gap `sweep()`'s own
     header warns a missing entry here produces. */
  "schedule_signal_fetches",
  /* FLOW-003 (0099): the duplicate check for every company, not only those
     discovery created. Spends nothing; at most 50 per tick, oldest first,
     and `resolve_entity` stamps each one so it is asked once. */
  "schedule_resolutions",
  /* 0105: Reveal Work Email. Spends only through enrich_person, which checks
     the workspace's quota and provider budget itself; at most 25 reveals per
     tick, each stamped so it is queued once. */
  "schedule_reveals",
  /* 0105: companies that granted periodic updates have their own site read
     again weekly, through kn_ingest's change detection. Daily (below); no
     model, no provider, nothing while HUNTLOOP_KN_INGEST is off. */
  "schedule_site_refresh",
  /* FLOW-002: a hot verdict whose newest trigger is past the 90-day window
     becomes warm, with the reason recorded. No model call, no spend; at most
     200 rows read per tick, and a person's own priority is never touched. */
  "age_priorities",
  /* MAP-001. The producer of sync_hubspot, rank_contacts and enrichment
     refresh. Spends through the provider seam, which enforces each org's
     budget; bounded per tick, and every branch sets a marker so it never asks
     twice for the same thing. */
  "schedule_followups",
  /* CRM-104: one read-only job per org with HubSpot connected, to bring
     back stages a rep changed in HubSpot. Daily (below); no spend. */
  "schedule_crm_readback",
  /* 0040: product email. Both are no-ops without RESEND_API_KEY; neither
     spends credits. `send_notifications` is two indexed queries that are
     almost always empty; `send_digests` is hourly (below). */
  "send_notifications",
  "send_digests",
  /* 0108: webhook and Slack alerts. Every tick, so a hot opportunity is told
     within a minute; one claim that is almost always empty, at most 20 posts
     per tick, no spend. The daily summary is queued here too, once a day by
     its dedupe key. */
  "send_outbound",
  /* 0042: spends at most one mid-tier call per workspace per day (the
     handler's own staleness rule), plus one per explicit "Group now". */
  "schedule_demand",
  /* 0044: counts each person's new signals; the model is called only for new
     typed notes, at most every six hours per person (`learn_preferences`). */
  "schedule_preferences",
  /* 0060: Exchange matching. No model call and no provider spend; does
     nothing until a category has matching switched on. */
  "schedule_matching",
  /* 0063: accepted Exchange introductions become opportunities in the
     supplier's workspace. Every tick, so the supplier sees the stated need
     within a minute of the buyer accepting; bounded per tick, no spend. */
  "create_intro_opportunities",
  /* 0064: queues Exchange notices (one SQL call, deduplicated) and emails
     the due ones. Every tick so an introduction request reaches the buyer
     within a minute; alerts honour quiet hours, a daily cap and the digest. */
  "send_exchange_notifications",
  /* 0081: the learning loop's verdicts. Cross-tenant because "which
     experiments are live" is not a question inside one org; reads counts,
     spends nothing, and its only writes are verdicts and the guardrail's
     revert of a change the data says hurts. Daily (below). */
  "evaluate_experiments",
  /* 0082: score drift. Cross-tenant for the same reason; checks each
     workspace at most weekly, reads two aggregates, spends nothing. Daily. */
  "check_score_drift",
]);

/**
 * Sweepers that do not need asking every tick.
 *
 * `schedule_learning` decides whether an org's last analysis was more than six
 * days ago. That answer changes once a week, and asking it every thirty
 * seconds is two cross-tenant queries a minute, forever, to produce the same
 * result — the kind of load that is invisible until the day it is not.
 *
 * Implemented through the idempotency key rather than through a schedule
 * column, so it is the same mechanism as everything else here: the key carries
 * the hour, so the first tick of each hour enqueues and the rest collapse into
 * it. A missed hour costs nothing, because being due is decided from
 * `learning_runs` inside the handler rather than from having been enqueued.
 */
const HOURLY: ReadonlySet<JobName> = new Set<JobName>([
  "schedule_learning",
  "send_digests",
  "schedule_demand",
  "schedule_preferences",
  "schedule_matching",
  /* FLOW-002: a trigger ages by days, so hourly is plenty, and 200 rows an
     hour clears any backlog within a day. */
  "age_priorities",
]);

/**
 * Sweepers that only need asking once a day.
 *
 * Retention is measured in days — the shortest period `0017` will accept is
 * thirty — so the answer to "is anything past its retention window" changes at
 * most once per day per org. Asking hourly would be twenty-four cross-tenant
 * scans a day to produce twenty-three identical answers.
 *
 * Same mechanism as `HOURLY`, one field shorter on the timestamp: the key
 * carries the date, the first tick of each day enqueues, and the rest collapse
 * into it. A missed day costs nothing — retention is a floor on how long data
 * is kept, not a deadline for deleting it, and the next day's sweep removes
 * exactly the same rows plus one day's worth.
 */
const DAILY: ReadonlySet<JobName> = new Set<JobName>([
  "enforce_retention",
  "evaluate_experiments",
  "check_score_drift",
  "schedule_crm_readback",
  "schedule_site_refresh",
]);

/**
 * Enqueue the sweepers, once per tick.
 *
 * ── Why the driver calls this rather than `tick()` doing it ──────────────
 *
 * Because `tick()` is also how a test, a script, or an operator drains the
 * queue, and a drain that keeps adding work to the queue never finishes. The
 * sweep is the *heartbeat*; the tick is the *work*. Keeping them separate is
 * what lets `tick()` be called safely from anywhere.
 *
 * ── Why every driver must call it ────────────────────────────────────────
 *
 * These three jobs are the only things that put periodic work into the queue.
 * A driver that ticks without sweeping runs an engine that processes whatever
 * it is handed and never notices that a source is overdue, a reply is
 * unread, or a sequence is due to advance — an engine that looks healthy in
 * every log line and does nothing. That is exactly what the Inngest route did
 * before this function existed, which is the argument for it living here
 * rather than being repeated in each route.
 *
 * Each is idempotent on its own name, so a sweep still running from the last
 * tick is not started again, and `maxAttempts: 1` because a sweep that fails
 * is not worth retrying — the next tick is thirty seconds away and will ask
 * the same question against fresher rows.
 */
export async function sweep(db: AdminClient = adminClient()): Promise<void> {
  const stamp = new Date().toISOString();
  const hour = stamp.slice(0, 13);
  const day = stamp.slice(0, 10);
  for (const name of SWEEPERS) {
    const periodic = HOURLY.has(name) || DAILY.has(name);
    const key = HOURLY.has(name)
      ? `${name}:${hour}`
      : DAILY.has(name)
        ? `${name}:${day}`
        : name;

    /* B-09. The idempotency index only covers queued and running rows, so
       once this hour's sweep *finished*, the next tick enqueued it again —
       twelve "hourly" runs an hour. A row with this period's key in any
       status means the period's run has happened. */
    if (periodic) {
      const { data, error } = await optional<any>(
        db
          .from("job_executions")
          .select("id")
          .eq("job_name", name)
          .eq("idempotency_key", key)
          .limit(1),
        "whether this period’s run happened",
      );
      /* Unread, it may have run already: the next tick asks again. */
      if (error || (Array.isArray(data) && data.length > 0)) continue;
    }

    await enqueue({ orgId: null, name, idempotencyKey: key, maxAttempts: 1 }, db);
  }
}
