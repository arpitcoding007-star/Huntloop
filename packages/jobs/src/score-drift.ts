/**
 * `check_score_drift` — do scores still predict replies? (0082)
 *
 * Once a week per workspace, compares how well scores ranked the
 * opportunities that went on to a positive reply in the last 90 matured days
 * against the 270 days before that (`judgeDrift`, an AUC on each window).
 * Every check is kept in `score_health`; a check that finds the ranking
 * clearly worse, or upside down, notifies the owners and admins (0082's
 * trigger), and the next analysis is told (`driftGuidance`).
 *
 * Reads only: two aggregate RPCs per workspace, at most 101 rows each. Spends
 * nothing and changes no score. Deciding what to do about drift stays with a
 * person and with the analysis that proposes findings.
 */
import { judgeDrift, parseLearningSettings, type ScoreBin } from "@huntloop/db/experiments";
import { OrgScope } from "./scope.ts";
import type { JobContext, JobOutcome } from "./registry.ts";

export const RECENT_DAYS = 90;
export const BASELINE_DAYS = 270;
/** A workspace checked more recently than this is skipped. */
export const CHECK_EVERY_DAYS = 7;
/** Workspaces checked per run. The rest are due tomorrow: each check writes a row, so the next run moves on. */
export const MAX_CHECKS_PER_RUN = 200;
/** "Not enough data yet" checks older than this are deleted after a new check. */
export const PRUNE_INSUFFICIENT_DAYS = 8;
const PAGE = 1000;
const DAY = 86_400_000;

export async function checkScoreDrift(ctx: JobContext): Promise<JobOutcome> {
  const db = OrgScope.global();
  const now = ctx.now;

  /* Who was checked this week: one read, not one per workspace. */
  const { data: recent, error: recentError } = await db
    .from("score_health")
    .select("org_id")
    .gte("checked_at", new Date(now.getTime() - CHECK_EVERY_DAYS * DAY).toISOString())
    .limit(100_000);
  if (recentError) {
    /* Before 0082 there is nowhere to keep a check. */
    if (recentError.code === "42P01" || /score_health/.test(recentError.message)) return { ok: true, result: { skipped: "no score_health table" } };
    return { ok: false, error: `check_score_drift: ${recentError.message}` };
  }
  const checkedThisWeek = new Set(((recent ?? []) as { org_id: string }[]).map((r) => String(r.org_id)));

  /* Every live workspace, a page at a time, so none is starved by a limit. */
  const due: { id: string; settings: unknown }[] = [];
  let skipped = 0;
  for (let from = 0; due.length < MAX_CHECKS_PER_RUN; from += PAGE) {
    const { data: page, error } = await db
      .from("organizations")
      .select("id, settings")
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: `check_score_drift: ${error.message}` };
    for (const org of (page ?? []) as { id: string; settings: unknown }[]) {
      if (checkedThisWeek.has(String(org.id)) || !parseLearningSettings(org.settings).driftAlerts) skipped++;
      else if (due.length < MAX_CHECKS_PER_RUN) due.push(org);
    }
    if ((page ?? []).length < PAGE) break;
  }

  const tally = { checked: 0, skipped, healthy: 0, insufficient: 0, drifted: 0, inverted: 0, miscalibrated: 0, pruned: 0 };
  for (const org of due) {
    const settings = parseLearningSettings(org.settings);

    const matured = now.getTime() - settings.observationDays * DAY;
    const recentFrom = new Date(matured - RECENT_DAYS * DAY);
    const baselineFrom = new Date(recentFrom.getTime() - BASELINE_DAYS * DAY);
    const window = (from: Date, to: Date) =>
      db.rpc("score_calibration", {
        p_org: org.id,
        p_from: from.toISOString(),
        p_to: to.toISOString(),
        p_observation_days: settings.observationDays,
        p_as_of: now.toISOString(),
      });
    const [recent, baseline] = await Promise.all([window(recentFrom, new Date(matured + 1)), window(baselineFrom, recentFrom)]);
    if (recent.error || baseline.error) {
      console.error(`check_score_drift: ${org.id} could not be read (${(recent.error ?? baseline.error)!.message})`);
      continue;
    }

    const bins = (rows: unknown): ScoreBin[] =>
      ((rows ?? []) as ScoreBin[]).map((r) => ({ score: Number(r.score), total: Number(r.total), converted: Number(r.converted) }));
    const verdict = judgeDrift({ recent: bins(recent.data), baseline: bins(baseline.data), alpha: settings.alpha });

    const { error: writeError } = await new OrgScope(org.id).insert("score_health", {
      checked_at: now.toISOString(),
      status: verdict.status,
      auc_recent: verdict.recent.positives && verdict.recent.negatives ? round(verdict.recent.auc) : null,
      auc_baseline: verdict.baseline.positives && verdict.baseline.negatives ? round(verdict.baseline.auc) : null,
      p: verdict.p === null ? null : round(Math.min(1, Math.max(0, verdict.p))),
      details: {
        reason: verdict.reason,
        recent: { from: recentFrom.toISOString(), to: new Date(matured).toISOString(), positives: verdict.recent.positives, negatives: verdict.recent.negatives },
        baseline: { from: baselineFrom.toISOString(), to: recentFrom.toISOString(), positives: verdict.baseline.positives, negatives: verdict.baseline.negatives },
        observationDays: settings.observationDays,
      },
    });
    if (writeError) {
      console.error(`check_score_drift: ${org.id} could not be recorded (${writeError.message})`);
      continue;
    }
    tally.checked++;
    tally[verdict.status]++;

    /* "Not enough data yet" is only worth keeping while it is the latest
       word. Older ones are pruned, so a workspace with nothing scored does
       not grow a row a week forever; every real check is kept as history. */
    const { error: pruneError } = await new OrgScope(org.id)
      .delete("score_health")
      .eq("status", "insufficient")
      .lt("checked_at", new Date(now.getTime() - PRUNE_INSUFFICIENT_DAYS * DAY).toISOString());
    if (pruneError) console.error(`check_score_drift: ${org.id} old checks were not pruned (${pruneError.message})`);
    else tally.pruned++;
  }
  return { ok: true, result: tally };
}

const round = (x: number) => Math.round(x * 10_000) / 10_000;
