/**
 * `enforce_retention` — CMPL-02. Delete what an org said it does not want to
 * keep, and only that.
 *
 * ── Why the default is "keep everything" ─────────────────────────────────
 *
 * `organizations.contact_retention_days` is null unless somebody sets it, and
 * `prune_stale_contacts` returns 0 immediately when it is. That is the honest
 * default: silently deleting a customer's prospect database because this
 * product picked 365 would be far worse than not having the feature. A
 * retention period is a policy the customer owns, and this job enforces the
 * one they chose rather than one we assumed.
 *
 * ── Why it sweeps rather than being scheduled per org ────────────────────
 *
 * There is no `next_prune_at` column, deliberately. A schedule column is a
 * second source of truth about when something last ran, and it drifts out of
 * agreement with what actually happened the first time a job fails between
 * doing the work and updating the column. Retention is idempotent — pruning
 * twice in a day removes nothing the second time — so the cheapest correct
 * design is to ask every configured org, daily, and let the SQL decide there
 * is nothing to do.
 *
 * ── What is deliberately out of reach ────────────────────────────────────
 *
 * `prune_stale_contacts` removes contact *points* and enrichment for people
 * with no outreach history. It does not touch companies, opportunities, or
 * anything a person authored, and it skips anybody who has ever been messaged
 * or who is a primary contact on a live opportunity. An automatic delete that
 * removed a customer's pipeline would be a catastrophe caused by a feature
 * they turned on in order to be careful.
 */
import { optional, trySave } from "@huntloop/db/read";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

/**
 * How many orgs one tick prunes.
 *
 * Generous compared to `schedule_learning`'s five, because this spends no
 * money and makes no model calls — it is one DELETE per org against indexed
 * columns. The cap exists so that a tick has a bounded duration, not so that a
 * bill has a bounded size.
 */
const MAX_PER_TICK = 50;

/** Twice as long as a cached site read is used (`SITE_CACHE_DAYS`). */
const SITE_READ_DAYS = 14;

export async function enforceRetention(_ctx: JobContext): Promise<JobOutcome> {
  /* Cross-tenant by nature — "which orgs have a retention policy" — and every
     write below is scoped back to one org through the function's own `p_org`.
     The same legitimate use `schedule_scans` documents. */
  const db = OrgScope.global();

  /* JOB-011: the queue's own history, daily, before the per-org work. A
     failure here is reported in the result and does not stop retention. */
  const { data: prunedJobs, error: pruneJobsError } = await db.rpc("prune_job_executions", {});

  /* DN-40: the Exchange's own schedule, for every workspace — removed
     requests after 30 days, questionnaire transcripts after 30 (abandoned)
     or 90 (finished) days, reveal-log rows after a year (0062). Not a
     customer policy: it is what the privacy page promises. */
  const { data: exchangePruned, error: exchangeError } = await db.rpc("exchange_prune", {});
  /* DN-53: unanswered introduction requests and quiet introductions go
     stale; requests past their decide-by date lapse (0063). */
  const { data: exchangeExpired, error: expireError } = await db.rpc("exchange_expire", {});
  const { data: noticesPruned } = await optional<any>(db.rpc("exchange_prune_notifications", {}), "clearing old Exchange notices");
  /* Caches, for every workspace. 0011 schedules the first with pg_cron where
     the project has it, and nothing cleared the second: a page read once was
     kept for good, long after the week it is used for. */
  const { error: cacheError } = await db.rpc("prune_provider_cache", {});
  const { error: readsError } = await db
    .from("site_reads")
    .delete()
    .lt("read_at", new Date(Date.now() - SITE_READ_DAYS * 86_400_000).toISOString());
  const caches = cacheError || readsError ? `failed: ${(cacheError ?? readsError)!.message}` : "cleared";
  /* 0106: what connected assistants asked for goes after 90 days, with the
     sign-in codes and tokens nobody can use any more. */
  const { data: assistantCalls, error: assistantError } = await db.rpc("agent_prune", {});
  /* 0108: the record of what was sent to a webhook or Slack goes after 30 days. */
  const { data: alertsPruned, error: alertsError } = await db.rpc("prune_outbound_deliveries", {});
  const alerts_pruned = alertsError ? `failed: ${alertsError.message}` : Number(alertsPruned ?? 0);
  /* Off unless the deployment has decided its recovery period (pass 22,
     V-19). The database refuses fewer than 30 days whatever is set here. */
  const purgeDays = Number(process.env.WORKSPACE_PURGE_DAYS);
  let workspacesPurged: number | string | null = null;
  if (Number.isInteger(purgeDays) && purgeDays >= 30) {
    const { data: purged, error: purgeError } = await db.rpc("purge_deleted_organizations", { p_days: purgeDays });
    workspacesPurged = purgeError ? `failed: ${purgeError.message}` : Number(purged ?? 0);
  }

  const exchange = {
    pruned: exchangeError ? `failed: ${exchangeError.message}` : (exchangePruned ?? null),
    notices: noticesPruned ?? null,
    expired: expireError ? `failed: ${expireError.message}` : (exchangeExpired ?? null),
  };

  /* DB-006: every configured org, a page at a time. One unordered page of
     fifty meant the fifty-first never had anything pruned, ever. */
  const configured: { id: string; contact_retention_days: number }[] = [];
  for (let from = 0; ; from += MAX_PER_TICK) {
    const { data: orgs, error } = await db
      .from("organizations")
      .select("id, contact_retention_days")
      .not("contact_retention_days", "is", null)
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, from + MAX_PER_TICK - 1);
    if (error) return { ok: false, error: `enforce_retention: ${error.message}` };
    const page = (orgs ?? []) as { id: string; contact_retention_days: number }[];
    configured.push(...page);
    if (page.length < MAX_PER_TICK) break;
  }
  if (!configured.length) {
    /* The common case on most deployments, and not worth an audit row or a
       failure. Nobody has asked for anything to be deleted. */
    return { ok: true, result: { orgs: 0, removed: 0, jobs_pruned: pruneJobsError ? `failed: ${pruneJobsError.message}` : Number(prunedJobs ?? 0), exchange, caches, assistant_calls_pruned: assistantError ? `failed: ${assistantError.message}` : Number(assistantCalls ?? 0), alerts_pruned, workspaces_purged: workspacesPurged } };
  }

  let removed = 0;
  const failures: string[] = [];

  for (const org of configured) {
    const scope = new OrgScope(String(org.id), db);

    const { data, error: pruneError } = await scope.rpc("prune_stale_contacts", {
      p_org: String(org.id),
    });

    if (pruneError) {
      /* One org's failure does not stop the sweep. A tenant whose prune fails
         is a tenant whose data is still there — the safe direction — and
         aborting would mean one broken org suspends retention for every
         other. */
      failures.push(`${org.id}: ${pruneError.message}`);
      continue;
    }

    const count = Number(data ?? 0);
    removed += count;

    /* Recorded only when something was actually deleted. CMPL-02 requires the
       deletion to be recorded; it does not require a daily row saying nothing
       happened, and an audit log that is mostly "nothing happened" is one
       nobody reads on the day it matters. */
    if (count > 0) {
      await trySave(
        scope.rpc("write_audit_log_internal", {
          p_org: String(org.id),
          p_action: "contact_data.retention_pruned",
          p_target_type: "organization",
          p_target_id: String(org.id),
          p_meta: { removed: count, retentionDays: org.contact_retention_days },
        }),
        "the activity log",
      );
    }
  }

  return {
    ok: true,
    result: {
      orgs: configured.length,
      removed,
      jobs_pruned: pruneJobsError ? `failed: ${pruneJobsError.message}` : Number(prunedJobs ?? 0),
      exchange,
      caches,
      assistant_calls_pruned: assistantError ? `failed: ${assistantError.message}` : Number(assistantCalls ?? 0),
      alerts_pruned,
      workspaces_purged: workspacesPurged,
      ...(failures.length ? { failures } : {}),
    },
  };
}
