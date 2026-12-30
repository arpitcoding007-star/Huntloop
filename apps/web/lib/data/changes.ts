import "server-only";
import { OPPORTUNITIES } from "../fixtures/opportunities";
import { bucketsOf, sumByBucket } from "../charts/buckets";
import { signalTypeLabel } from "../signal-types";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * What changed in a workspace since a moment (debt #13): signals landed and
 * nothing said so. The Command Center counts them over the window
 * `resolveWindow` picks and lists the newest triggers.
 *
 * Three counts, each a fact a person can check on the screen it links to:
 * opportunities found, triggers recorded, replies received.
 */
export interface Changes {
  opportunities: number;
  triggers: number;
  replies: number;
  /** Newest triggers first, at most five. */
  /** Each figure over the last 14 days, or null for one with more rows than were read. */
  trend: { opportunities: number[] | null; triggers: number[] | null; replies: number[] | null };
  recent: { companyId: string | null; company: string; trigger: string; at: string }[];
}

const RECENT_LIMIT = 5;
const TREND_DAYS = 14;
const TREND_ROWS = 1_000;

export async function getChangesSince(orgSlug: string, since: string): Promise<Loaded<Changes>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getChangesSince");
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- PostgREST builder */
      const count = async (table: string, refine: (q: any) => any): Promise<number> => {
        const { count: n, error } = await refine(
          db.from(table).select("id", { count: "exact", head: true }).eq("org_id", orgId),
        );
        if (error) throw new Error(`getChangesSince ${table}: ${error.message}`);
        return Number(n ?? 0);
      };

      /* The same three questions day by day, for the line beside each figure:
         dates only, and none at all past the cap rather than part of one. */
      const now = new Date();
      const window = { from: new Date(now.getTime() - TREND_DAYS * 24 * 3600_000), to: now };
      const { buckets } = bucketsOf(window, now);
      const daily = async (table: string, column: string, refine: (q: any) => any): Promise<number[] | null> => {
        const { data, error } = await refine(
          db.from(table).select(column).eq("org_id", orgId).gte(column, window.from.toISOString()),
        ).limit(TREND_ROWS);
        if (error) throw new Error(`getChangesSince ${table} by day: ${error.message}`);
        const rows = (data ?? []) as Record<string, string>[];
        return rows.length >= TREND_ROWS ? null : sumByBucket(buckets, rows, (r) => Date.parse(r[column]!));
      };

      const [found, noticed, answered] = await Promise.all([
        daily("opportunities", "first_seen_at", (q) => q.is("deleted_at", null)),
        daily("company_triggers", "created_at", (q) => q.is("deleted_at", null)),
        daily("activities", "occurred_at", (q) => q.eq("direction", "inbound").is("deleted_at", null)),
      ]);

      const [opportunities, triggers, replies, recent] = await Promise.all([
        count("opportunities", (q) => q.gt("first_seen_at", since).is("deleted_at", null)),
        count("company_triggers", (q) => q.gt("created_at", since).is("deleted_at", null)),
        count("activities", (q) => q.eq("direction", "inbound").gt("occurred_at", since).is("deleted_at", null)),
        db
          .from("company_triggers")
          .select("trigger_type, created_at, companies(id, name)")
          .eq("org_id", orgId)
          .gt("created_at", since)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(RECENT_LIMIT),
      ]);

      if (recent.error) throw new Error(`getChangesSince recent: ${recent.error.message}`);

      return {
        opportunities,
        triggers,
        replies,
        trend: { opportunities: found, triggers: noticed, replies: answered },
        /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded row */
        recent: ((recent.data ?? []) as any[]).map((r) => {
          const company = Array.isArray(r.companies) ? r.companies[0] : r.companies;
          return {
            companyId: company?.id ? String(company.id) : null,
            company: String(company?.name ?? "A company"),
            trigger: signalTypeLabel(String(r.trigger_type ?? "signal")),
            at: String(r.created_at),
          };
        }),
      };
    },
    /* Demo: the fixtures' own triggers, so the card is visible and honest
       about what it would show. The layout's banner says it is demo data. */
    () => ({
      opportunities: 2,
      triggers: OPPORTUNITIES.length,
      replies: 1,
      trend: { opportunities: null, triggers: null, replies: null },
      /* `at` is when a trigger was *recorded*, as on the live path, not
         when it happened; the fixtures only carry the latter. */
      recent: OPPORTUNITIES.slice(0, RECENT_LIMIT).map((o, i) => ({
        companyId: null,
        company: o.company,
        trigger: o.trigger,
        at: new Date(Date.now() - (i + 1) * 5 * 3600_000).toISOString(),
      })),
    }),
  );
}
