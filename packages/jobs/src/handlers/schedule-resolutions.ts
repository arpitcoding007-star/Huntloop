/**
 * `schedule_resolutions` — every company gets the duplicate check, whatever
 * created it (audit pass 24, FLOW-003; migration 0099).
 *
 * `resolve_entity` stamps `companies.resolve_checked_at` when it has run.
 * This sweeper enqueues it for companies without the stamp, oldest first:
 * those created by scans, CSV import, Analyze, competitor prospecting and
 * Exchange introductions, which never enqueue it themselves (a Server Action
 * cannot write the queue, by design; see apps/web/lib/data/engine.ts), and
 * the companies that existed before 0099.
 *
 * No spend: `resolve_entity` compares rows already in the database. The cap
 * per tick bounds the comparisons, and the idempotency key keeps a company
 * from being queued twice while its check is waiting.
 */
import { enqueue } from "../queue.ts";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export const MAX_RESOLUTIONS_PER_TICK = 50;

export async function scheduleResolutions(_ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();
  /* No generated Supabase types: the few builder methods this read uses, typed. */
  interface DueQuery {
    is(column: string, value: null): DueQuery;
    order(column: string, options: { ascending: boolean }): DueQuery;
    limit(count: number): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
  }
  const companies = db.from("companies") as unknown as { select(columns: string): DueQuery };
  const { data, error } = await companies
    .select("id, org_id")
    .is("resolve_checked_at", null)
    .is("deleted_at", null)
    .is("merged_into_id", null)
    .order("created_at", { ascending: true })
    .limit(MAX_RESOLUTIONS_PER_TICK);

  if (error) {
    /* Before 0099 the column does not exist: nothing to sweep, not a failure. */
    if (/resolve_checked_at/.test(error.message) || error.code === "42703") {
      return { ok: true, result: { skipped: "migration 0099 is not applied yet" } };
    }
    return { ok: false, error: `schedule_resolutions: ${error.message}` };
  }

  const due = (data ?? []) as Array<{ id: string; org_id: string }>;
  let enqueued = 0;
  for (const company of due) {
    const { created } = await enqueue({
      orgId: company.org_id,
      name: "resolve_entity",
      payload: { entityType: "company", entityId: company.id },
      /* The key discovery uses, so a company discovery already queued is not queued again. */
      idempotencyKey: `resolve:company:${company.id}`,
    });
    if (created) enqueued++;
  }
  return { ok: true, result: { due: due.length, enqueued } };
}
