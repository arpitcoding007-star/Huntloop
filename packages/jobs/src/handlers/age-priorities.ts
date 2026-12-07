/**
 * `age_priorities` — a hot verdict stops being hot when its trigger gets old
 * (audit pass 24, FLOW-002).
 *
 * Scoring is event-driven: an opportunity is rescored when something new
 * about the company arrives. Without this sweep a company scored hot on a
 * 3-day-old trigger kept "Hot: strong recent trigger" for ever, and the list
 * sorted by it. The sweep is deterministic and spends nothing: a hot
 * opportunity whose newest live trigger is older than `TIMELY_TRIGGER_DAYS`
 * (the window the recommended action and the Stale view use), or that has no
 * trigger left, becomes warm, and `priority_reason` says why.
 *
 * Left alone: a priority a person set (`priority_set_by = 'user'`, FLOW-004),
 * and closed opportunities. The model's score and its trigger-freshness
 * dimension are not rewritten; they are dated on screen (TRUST-001), and the
 * next event about the company rescores it.
 */
import { TIMELY_TRIGGER_DAYS } from "@huntloop/db/org-profile";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";

export const MAX_AGED_PER_TICK = 200;
const CLOSED = ["won", "lost", "archived"];
const DAY_MS = 86_400_000;

export interface HotRow {
  id: string;
  org_id: string;
  companies:
    | { company_triggers: { event_date: string | null; deleted_at: string | null }[] | null }
    | { company_triggers: { event_date: string | null; deleted_at: string | null }[] | null }[]
    | null;
}

/** The newest live trigger's date, or null when none is left. */
export function newestTrigger(row: HotRow): number | null {
  const company = Array.isArray(row.companies) ? row.companies[0] : row.companies;
  let newest: number | null = null;
  for (const t of company?.company_triggers ?? []) {
    if (t.deleted_at !== null || !t.event_date) continue;
    const at = Date.parse(t.event_date);
    if (Number.isFinite(at) && (newest === null || at > newest)) newest = at;
  }
  return newest;
}

/** The reason recorded when a hot verdict ages, or null when it is still timely. */
export function agedReason(row: HotRow, now: Date): string | null {
  const newest = newestTrigger(row);
  if (newest === null) return "Was hot; no trigger is on file any more.";
  const days = Math.floor((now.getTime() - newest) / DAY_MS);
  if (days <= TIMELY_TRIGGER_DAYS) return null;
  return `Was hot; its newest trigger is ${days} days old, past the ${TIMELY_TRIGGER_DAYS}-day window.`;
}

export async function agePriorities(ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();
  /* No generated Supabase types: the few builder methods this read uses, typed. */
  interface HotQuery {
    eq(column: string, value: string): HotQuery;
    is(column: string, value: null): HotQuery;
    not(column: string, op: string, value: string): HotQuery;
    order(column: string, options: { ascending: boolean; nullsFirst?: boolean }): HotQuery;
    limit(count: number): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  }
  const opportunities = db.from("opportunities") as unknown as { select(columns: string): HotQuery };
  const { data, error } = await opportunities
    .select("id, org_id, companies!inner(company_triggers(event_date, deleted_at))")
    .eq("priority", "hot")
    .eq("priority_set_by", "system")
    .is("deleted_at", null)
    .not("status", "in", `(${CLOSED.join(",")})`)
    .order("last_scored_at", { ascending: true, nullsFirst: true })
    .limit(MAX_AGED_PER_TICK);
  if (error) return { ok: false, error: `age_priorities: ${error.message}` };

  const now = ctx.now ?? new Date();
  let aged = 0;
  const failures: string[] = [];
  for (const row of (data ?? []) as HotRow[]) {
    const reason = agedReason(row, now);
    if (!reason) continue;
    /* Re-checked in the write: a rescore or a person may have changed it since the read. */
    const { error: updateError } = await (db.from("opportunities") as unknown as {
      update(values: Record<string, unknown>): {
        eq(column: string, value: string): {
          eq(column: string, value: string): {
            eq(column: string, value: string): {
              eq(column: string, value: string): PromiseLike<{ error: { message: string } | null }>;
            };
          };
        };
      };
    })
      .update({ priority: "warm", priority_reason: reason })
      .eq("id", row.id)
      .eq("org_id", row.org_id)
      .eq("priority", "hot")
      .eq("priority_set_by", "system");
    if (updateError) failures.push(updateError.message);
    else aged++;
  }
  if (failures.length) return { ok: false, error: `age_priorities: ${failures[0]}` };
  return { ok: true, result: { checked: (data as unknown[] | null)?.length ?? 0, aged } };
}
