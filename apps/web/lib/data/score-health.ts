import "server-only";
import type { DriftStatus } from "@huntloop/db/experiments";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Score health (0082): whether scores still rank the opportunities that go on
 * to reply above the ones that do not, now against before. The latest check
 * and a short history, read through the caller's session. A database without
 * 0082 shows nothing rather than an error.
 */

export interface ScoreCheck {
  checkedAt: string;
  status: DriftStatus;
  aucRecent: number | null;
  aucBaseline: number | null;
  reason: string;
}

export interface ScoreHealth {
  latest: ScoreCheck | null;
  history: ScoreCheck[];
}

export async function scoreHealth(orgSlug: string): Promise<Loaded<ScoreHealth>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "scoreHealth");
      const { data, error } = await db
        .from("score_health")
        .select("checked_at, status, auc_recent, auc_baseline, details")
        .eq("org_id", orgId)
        .order("checked_at", { ascending: false })
        .limit(12);
      if (error) {
        if (/score_health/.test(error.message)) return { latest: null, history: [] };
        throw new Error(`scoreHealth: ${error.message}`);
      }
      const history = ((data ?? []) as Record<string, unknown>[]).map(mapCheck);
      return { latest: history[0] ?? null, history };
    },
    () => DEMO,
  );
}

function mapCheck(row: Record<string, unknown>): ScoreCheck {
  const status = String(row.status);
  const details = (row.details ?? {}) as { reason?: unknown };
  return {
    checkedAt: String(row.checked_at ?? ""),
    status: (["healthy", "insufficient", "drifted", "inverted", "miscalibrated"].includes(status) ? status : "insufficient") as DriftStatus,
    aucRecent: row.auc_recent === null || row.auc_recent === undefined ? null : Number(row.auc_recent),
    aucBaseline: row.auc_baseline === null || row.auc_baseline === undefined ? null : Number(row.auc_baseline),
    reason: String(details.reason ?? ""),
  };
}

const day = (n: number) => new Date(Date.UTC(2026, 10, 1) - n * 86_400_000).toISOString();

const DEMO: ScoreHealth = {
  latest: {
    checkedAt: day(1),
    status: "healthy",
    aucRecent: 0.71,
    aucBaseline: 0.73,
    reason: "Scores still rank replies about as well as before: 0.71 (38 replied, 214 did not) recently against 0.73 (97 replied, 611 did not) before.",
  },
  history: [
    { checkedAt: day(1), status: "healthy", aucRecent: 0.71, aucBaseline: 0.73, reason: "" },
    { checkedAt: day(8), status: "healthy", aucRecent: 0.72, aucBaseline: 0.73, reason: "" },
    { checkedAt: day(15), status: "healthy", aucRecent: 0.74, aucBaseline: 0.72, reason: "" },
  ],
};
