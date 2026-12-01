import "server-only";
import { parseLearningSettings, predictionFor, type LearningSettings } from "@huntloop/db/experiments";
import type { mutate } from "./org";

/**
 * The write side of learning experiments that more than one screen needs:
 * the workspace's terms, how many workspace changes are under test, and
 * putting a scoring rule under test (0081, 0082).
 *
 * Here rather than in a `"use server"` file, because every export of one of
 * those is a public endpoint, and these take a database client.
 */

export type Db = Parameters<Parameters<typeof mutate>[2]>[0]["db"];

export const OPEN_STATUSES = ["pending", "running", "supported", "harmful", "inconclusive"] as const;

export async function learningSettings(db: Db, orgId: string): Promise<LearningSettings> {
  const { data, error } = await db.from("organizations").select("settings").eq("id", orgId).maybeSingle();
  /* Unreadable settings test on the defaults, which are the conservative terms. */
  if (error) console.error(`learningSettings: ${error.message}; using the defaults`);
  return parseLearningSettings((data as { settings?: unknown } | null)?.settings);
}

/**
 * Workspace changes still collecting or awaiting a decision. Null before
 * 0081. Personal habits (0082) do not count: each is randomised on its own
 * and touches only its owners' drafts, so it cannot be confused with a
 * workspace change the way two overlapping rules can.
 */
export async function openExperiments(db: Db, orgId: string): Promise<number | null> {
  const { count, error } = await db
    .from("learning_experiments")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .neq("subject_type", "habit")
    .in("status", [...OPEN_STATUSES]);
  return error ? null : (count ?? 0);
}

export interface RuleUnderTest {
  id: string;
  name: string;
  effect: "adjust" | "veto" | "floor";
  weight: number | null;
  floorPriority: string | null;
  expression: unknown;
  isActive: boolean;
}

/**
 * Put a scoring rule a person wrote (or kept) under test (0082). Running at
 * once when the rule is on; waiting for activation when it is off, exactly as
 * a rule approved from a finding.
 */
export async function startRuleTest(
  db: Db,
  orgId: string,
  userId: string | null,
  rule: RuleUnderTest,
  settings: LearningSettings,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const prediction = predictionFor({
    type: "scoring_rule",
    rule: { name: rule.name, effect: rule.effect, weight: rule.effect === "adjust" ? rule.weight : null },
  });
  const now = new Date().toISOString();
  const { error } = await db.from("learning_experiments").insert({
    org_id: orgId,
    finding_id: null,
    subject_type: "scoring_rule",
    subject_id: rule.id,
    subject_snapshot: {
      name: rule.name,
      effect: rule.effect,
      weight: rule.effect === "adjust" ? rule.weight : null,
      floorPriority: rule.effect === "floor" ? rule.floorPriority : null,
      expression: rule.expression,
    },
    design: prediction.design,
    hypothesis: prediction.hypothesis.slice(0, 600),
    metric: prediction.metric,
    predicted_direction: prediction.direction,
    holdout_pct: settings.holdoutPct,
    min_per_arm: settings.minPerArm,
    observation_days: settings.observationDays,
    max_days: settings.maxDays,
    status: rule.isActive ? "running" : "pending",
    started_at: rule.isActive ? now : null,
    created_by: userId,
  });
  if (!error) return { ok: true };
  if (error.code === "23505") return { ok: false, error: "That rule is already under test." };
  if (/learning_experiments/.test(error.message)) {
    return { ok: false, error: "Testing rules needs a database update that has not been applied yet." };
  }
  return { ok: false, error: `The test could not be started: ${error.message}` };
}
