/**
 * `schedule_reveals` — the engine half of Reveal Work Email (migration 0105).
 *
 * `reveal_work_email` answers at no cost from the workspace's own data and
 * from Huntloop members who chose to share a verified address. When neither
 * knows, it records one `contact_reveals` row with outcome `pending`. A
 * Server Action may not write the job queue (apps/web/lib/data/engine.ts), so
 * this sweeper turns each pending reveal into one `enrich_person` job, which
 * tries the company's own pages and then a licensed provider, within the
 * workspace's quota and provider budget, and settles the reveal.
 *
 * Bounded per tick; the idempotency key is the one `rank_contacts` uses, so a
 * person already queued for enrichment is not queued twice; a reveal still
 * pending after seven days (no provider configured, engine stopped) is closed
 * as not found rather than left spinning.
 */
import { trySave } from "@huntloop/db/read";
import { enqueue } from "../queue.ts";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export const MAX_REVEALS_PER_TICK = 25;
const EXPIRE_DAYS = 7;


export async function scheduleReveals(_ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();

  const { data, error } = await db
    .from("contact_reveals")
    .select("id, org_id, person_id")
    .eq("outcome", "pending")
    .is("queued_at", null)
    .order("created_at", { ascending: true })
    .limit(MAX_REVEALS_PER_TICK);

  if (error) {
    /* Before 0105 the table does not exist: nothing to sweep, not a failure. */
    if (error.code === "42P01" || /contact_reveals/.test(String(error.message))) {
      return { ok: true, result: { skipped: "migration 0105 is not applied yet" } };
    }
    return { ok: false, error: `schedule_reveals: ${error.message}` };
  }

  let enqueued = 0;
  let closed = 0;
  for (const reveal of (data ?? []) as Array<{ id: string; org_id: string; person_id: string | null }>) {
    if (!reveal.person_id) {
      await trySave(
        db.from("contact_reveals").update({ outcome: "not_found", detail: "the contact was removed", finished_at: new Date().toISOString() }).eq("id", reveal.id),
        "closing a request for a removed contact",
      );
      closed++;
      continue;
    }
    const { created } = await enqueue({
      orgId: reveal.org_id,
      name: "enrich_person",
      payload: { personId: reveal.person_id, revealId: reveal.id },
      idempotencyKey: `enrich:${reveal.person_id}`,
    });
    /* Stamped either way: when a job for this person is already waiting, it settles this reveal's person too. */
    await trySave(db.from("contact_reveals").update({ queued_at: new Date().toISOString() }).eq("id", reveal.id), "that a contact request was picked up");
    if (created) enqueued++;
  }

  const cutoff = new Date(Date.now() - EXPIRE_DAYS * 86_400_000).toISOString();
  const { data: expired, error: expireError } = await db
    .from("contact_reveals")
    .update({ outcome: "not_found", detail: "no answer within seven days", finished_at: new Date().toISOString() })
    .eq("outcome", "pending")
    .lt("created_at", cutoff)
    .select("id");
  if (expireError) return { ok: false, error: `schedule_reveals: ${expireError.message}` };
  closed += Array.isArray(expired) ? expired.length : 0;

  return { ok: true, result: { due: (data ?? []).length, enqueued, closed } };
}
