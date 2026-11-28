import "server-only";
import type { TenantClient } from "@huntloop/db";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Plan quota — `usage_counters` and `plans` from `0001`. Read here; written
 * by the engine, and by a session only as one delivered AI run at a time
 * (`countAiRun` in lib/ai/budget.ts — `0047` refuses anything more).
 *
 * ── How this differs from the rate limiter ───────────────────────────────
 *
 * They look alike and answer different questions, and conflating them makes
 * one of the two wrong:
 *
 *   `lib/rate-limit.ts`   how *fast* — a fixed window, resets hourly, exists
 *                         to stop a loop costing money. Refusing is temporary
 *                         and the user should retry later.
 *   this file             how *much* — a calendar month against the plan the
 *                         org pays for. Refusing is not temporary; the answer
 *                         is to upgrade, and the message has to say so.
 *
 * A rate-limit message ("try again in 40 minutes") shown for an exhausted
 * plan quota is a lie that costs a sale.
 */

/** The metrics `plans.limits` carries. Keys, not free text. */
export type UsageMetric = "opportunities" | "ai_runs" | "emails" | "enrich" | "seats";

export interface Quota {
  used: number;
  /** `null` means unlimited — a real answer, and not the same as zero. */
  limit: number | null;
  allowed: boolean;
}

/**
 * What the quota is, without spending any of it.
 *
 * Used to render "412 of 1,000 this month" and to decide whether to offer an
 * action at all. It is a reading, not a reservation: between a check and a
 * use, a second request can consume the last unit.
 */
export async function checkQuota(
  db: TenantClient,
  orgId: string,
  metric: UsageMetric,
): Promise<Quota> {
  /* PANEL-402: seats are people, not a monthly counter (0067). */
  const { data, error } =
    metric === "seats"
      ? await db.rpc("org_seats", { p_org: orgId })
      : await db.rpc("check_quota", { p_org: orgId, p_metric: metric });
  if (error || !data) return UNKNOWN;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return UNKNOWN;

  return {
    used: Number(row.used ?? 0),
    limit: row.quota === null || row.quota === undefined ? null : Number(row.quota),
    allowed: Boolean(row.allowed),
  };
}

/**
 * The sentence a user reads when their plan is exhausted.
 *
 * Written once, here, because the difference between this and a rate-limit
 * message is the whole reason the two systems are separate — and a message
 * composed at each call site is where that distinction gets lost.
 */
export function quotaMessage(metric: UsageMetric, quota: Quota): string {
  const noun = NOUNS[metric];
  if (metric === "seats") {
    return (
      `Your plan includes ${quota.limit?.toLocaleString() ?? "unlimited"} seats, and ${quota.used.toLocaleString()} are taken ` +
      `by members and pending invitations. Remove a member or revoke an invitation, or contact support to change the plan.`
    );
  }
  return (
    `Your plan includes ${quota.limit?.toLocaleString() ?? "unlimited"} ${noun} a month, ` +
    `and this organisation has used ${quota.used.toLocaleString()}. ` +
    `This is a plan limit rather than a temporary one — it resets at the start of ` +
    `next month. To change the plan, contact support.`
  );
}

const NOUNS: Record<UsageMetric, string> = {
  opportunities: "qualified opportunities",
  ai_runs: "model runs",
  emails: "sent emails",
  enrich: "contact enrichments",
  seats: "seats",
};

/**
 * What we return when the counter itself could not be read.
 *
 * `allowed: true` on purpose, and it is the one decision in this file worth
 * arguing about. Failing open means a database problem lets an org over-spend
 * its plan by some amount; failing closed means the same problem stops every
 * customer working. The rate limiter makes the opposite choice, because there
 * the cost of failing open is a bill from Anthropic that arrives regardless of
 * whether we meant it. Here the cost is a reconciliation, and it is ours.
 *
 * `limit: null` keeps the UI honest while that is true: it renders as
 * "unlimited", not as a number this function does not have.
 */
const UNKNOWN: Quota = { used: 0, limit: null, allowed: true };

/** One plan limit as the usage card shows it (ML-30). */
export interface UsageRow {
  metric: UsageMetric;
  label: string;
  /** "this month", or nothing for seats, which are people rather than a monthly count. */
  period: string;
  used: number | null;
  limit: number | null;
  /** False when the counter could not be read: shown as such, never as "unlimited". */
  readable: boolean;
}

const USAGE_ORDER: { metric: UsageMetric; label: string; period: string }[] = [
  { metric: "ai_runs", label: "Model runs", period: "this month" },
  { metric: "emails", label: "Emails sent", period: "this month" },
  { metric: "enrich", label: "Contact enrichments", period: "this month" },
  { metric: "opportunities", label: "Qualified opportunities", period: "this month" },
  { metric: "seats", label: "Seats (members and pending invitations)", period: "" },
];

/**
 * Every plan limit with what has been used (ML-30), for Settings → General.
 *
 * Reads the same functions enforcement reads (`check_quota`, `org_seats`),
 * so the card and the refusal can never disagree. Unlike `checkQuota`, which
 * fails open for enforcement, a counter that cannot be read is reported as
 * unreadable rather than as unlimited. Any member may see it: the functions
 * answer members, and knowing the limit before it bites is everyone's
 * business, not only an admin's.
 */
export async function listUsage(orgSlug: string): Promise<Loaded<UsageRow[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listUsage");
      return Promise.all(
        USAGE_ORDER.map(async ({ metric, label, period }): Promise<UsageRow> => {
          const { data, error } =
            metric === "seats"
              ? await db.rpc("org_seats", { p_org: orgId })
              : await db.rpc("check_quota", { p_org: orgId, p_metric: metric });
          const row = (Array.isArray(data) ? data[0] : data) as { used?: unknown; quota?: unknown } | null | undefined;
          if (error || !row) return { metric, label, period, used: null, limit: null, readable: false };
          return {
            metric,
            label,
            period,
            used: Number(row.used ?? 0),
            limit: row.quota === null || row.quota === undefined ? null : Number(row.quota),
            readable: true,
          };
        }),
      );
    },
    () => DEMO_USAGE,
  );
}

/** Example figures for demo mode: one of each state the card can show. */
const DEMO_USAGE: UsageRow[] = [
  { metric: "ai_runs", label: "Model runs", period: "this month", used: 412, limit: 1000, readable: true },
  { metric: "emails", label: "Emails sent", period: "this month", used: 845, limit: 1000, readable: true },
  { metric: "enrich", label: "Contact enrichments", period: "this month", used: 120, limit: 500, readable: true },
  { metric: "opportunities", label: "Qualified opportunities", period: "this month", used: 96, limit: 250, readable: true },
  { metric: "seats", label: "Seats (members and pending invitations)", period: "", used: 3, limit: 5, readable: true },
];
