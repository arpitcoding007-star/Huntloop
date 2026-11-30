import "server-only";
import type { TenantClient } from "@huntloop/db";
import { inChunks } from "../in-chunks";
import { suggestRules, type RuleSuggestion } from "../scoring/override-patterns";

/** How far back corrections count, and how many are read. */
const DAYS = 180;
const LIMIT = 500;

/**
 * Rules this workspace's own priority corrections suggest (ML-23), read the
 * same way for the Scoring screen and for the action that saves one, so the
 * action never takes a rule from the browser. The pattern is
 * `lib/scoring/override-patterns.ts`.
 */
export async function ruleSuggestions(db: TenantClient, orgId: string): Promise<RuleSuggestion[]> {
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const [overrides, rules] = await Promise.all([
    db
      .from("human_overrides")
      .select("entity_id, system_value, human_value")
      .eq("org_id", orgId)
      .eq("subject", "opportunity_priority")
      .eq("entity_type", "opportunity")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    db.from("scoring_rules").select("name, expression").eq("org_id", orgId).is("deleted_at", null).limit(500),
  ]);
  if (overrides.error) throw new Error(`ruleSuggestions overrides: ${overrides.error.message}`);
  if (rules.error) throw new Error(`ruleSuggestions rules: ${rules.error.message}`);
  const rows = (overrides.data ?? []) as { entity_id: string; system_value: string | null; human_value: string }[];
  if (rows.length === 0) return [];

  const { data: opps, error } = await inChunks<{ id: string; companies: unknown }>(
    rows.map((r) => String(r.entity_id)),
    (chunk) => db.from("opportunities").select("id, companies(industry)").eq("org_id", orgId).limit(chunk.length).in("id", chunk),
  );
  if (error) throw new Error(`ruleSuggestions opportunities: ${error.message}`);
  const industryOf = new Map<string, string | null>();
  for (const o of opps) {
    const c = (Array.isArray(o.companies) ? o.companies[0] : o.companies) as { industry?: unknown } | null;
    industryOf.set(String(o.id), typeof c?.industry === "string" ? c.industry : null);
  }

  return suggestRules(
    rows.map((r) => ({ industry: industryOf.get(String(r.entity_id)) ?? null, system: r.system_value, human: r.human_value })),
    ((rules.data ?? []) as { name: string | null; expression: unknown }[]).map((r) => `${r.name ?? ""} ${JSON.stringify(r.expression ?? {})}`),
  );
}
