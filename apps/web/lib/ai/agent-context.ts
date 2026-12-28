import { must, ReadFailed, type TenantClient } from "@huntloop/db";
import "server-only";
import type { AgentContext, QualificationEvidence, RunMemory } from "@huntloop/ai";
import { differenceLine, productLines } from "@huntloop/db/business";
import { aiContextFor, recordOnly } from "./memory";

/**
 * What the per-opportunity agent knows beyond the research — COMMAND.md
 * §16.3-G's Phase 3 step: the stage, the account's recent history, how the
 * prospect replied, competitors on file with the team's positioning, and the
 * memories that apply (organisation, this person, this account, this
 * opportunity — scope-filtered in `@huntloop/db/memory`).
 *
 * Competitor relationships that rest on evidence are also returned as
 * evidence, so the agent can cite them like any other claim.
 */

const ACTIVITY_LINES = 15;

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped PostgREST rows (DB-03). */

export async function loadAgentContext(
  db: TenantClient,
  input: { orgId: string; opportunityId: string; companyId: string; userId: string; stage: string },
): Promise<{
  context: AgentContext;
  evidence: { id: string; item: QualificationEvidence }[];
  /** For the run's record (0089). */
  memory: RunMemory | undefined;
  /** False when memory is off: the conversation's earlier turns stay out too. */
  useThread: boolean;
}> {
  /* The deal names its project and product (0090/0091): its memory and its
     product profile, whatever project the top bar is on. */
  const deal = await dealPlacement(db, input.orgId, input.opportunityId);

  const [activity, thread, signals, memory] = await Promise.all([
    must(
      db
        .from("activities")
        .select("summary, occurred_at, direction, channel")
        .eq("org_id", input.orgId)
        .eq("opportunity_id", input.opportunityId)
        .is("deleted_at", null)
        .order("occurred_at", { ascending: false })
        .limit(ACTIVITY_LINES),
      "the activity",
    ),
    must(
      db
        .from("threads")
        .select("classification")
        .eq("org_id", input.orgId)
        .eq("opportunity_id", input.opportunityId)
        .not("classification", "is", null)
        .is("deleted_at", null)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle(),
      "the conversation",
    ),
    must(
      db
        .from("company_competitor_signals")
        .select(
          "relationship, evidence_id, competitors!inner(name, tier, status, our_advantage, their_advantage, deleted_at), " +
            "evidence(id, claim, kind, confidence, source_url, excerpt)",
        )
        .eq("org_id", input.orgId)
        .eq("company_id", input.companyId)
        .limit(20),
      "which companies use a competitor",
    ),
    aiContextFor(db, {
      orgId: input.orgId,
      userId: input.userId,
      accountId: input.companyId,
      opportunityId: input.opportunityId,
      productId: deal.productId,
      ...(deal.projectId ? { projectId: deal.projectId } : {}),
      task: "sales_agent",
    }),
  ]);

  const one = (v: any) => (Array.isArray(v) ? v[0] : v) ?? null;
  const competitors: AgentContext["competitors"] = [];
  const evidence: { id: string; item: QualificationEvidence }[] = [];
  for (const row of (signals.data ?? []) as any[]) {
    const c = one(row.competitors);
    if (!c || c.deleted_at || c.status !== "active") continue;
    competitors.push({
      name: String(c.name),
      tier: c.tier ?? null,
      relationship: String(row.relationship),
      ourAdvantage: c.our_advantage ?? null,
      theirAdvantage: c.their_advantage ?? null,
    });
    const ev = one(row.evidence);
    if (ev?.id) {
      evidence.push({
        id: String(ev.id),
        item: {
          claim: String(ev.claim),
          kind: ev.kind,
          confidence: ev.confidence ?? null,
          sourceUrl: ev.source_url ?? null,
          excerpt: ev.excerpt ?? null,
        },
      });
    }
  }

  return {
    context: {
      stage: input.stage,
      recentActivity: ((activity.data ?? []) as any[]).map(
        (a) => `${String(a.occurred_at).slice(0, 10)} · ${a.channel} · ${a.summary}`,
      ),
      replyClassification: (thread.data as { classification?: string } | null)?.classification ?? null,
      competitors,
      memories: [
        /* The product profile is memory too, and off when memory is off. */
        ...(memory && memory.mode !== "off" && memory.mode !== "conversation" ? deal.profile : []),
        ...(memory?.applied ?? []).filter((m) => m.id !== null).map((m) => m.text),
      ].slice(0, 30),
    },
    evidence,
    memory: recordOnly(memory),
    useThread: memory?.useThread ?? true,
  };
}

/** The deal's project and product, and the product's profile as notes. Tolerates a database behind 0090/0091. */
async function dealPlacement(
  db: TenantClient,
  orgId: string,
  opportunityId: string,
): Promise<{ projectId: string | null; productId: string | null; profile: string[] }> {
  const read = (columns: string) => db.from("opportunities").select(columns).eq("org_id", orgId).eq("id", opportunityId).maybeSingle();
  let { data, error } = await read("project_id, icps(product_id, products(name, audience, positioning, ai_notes, research))");
  if (error) ({ data, error } = await read("icps(product_id, products(name))"));
  if (error) throw new ReadFailed("this opportunity", error);
  if (!data) return { projectId: null, productId: null, profile: [] };
  type Product = { name?: unknown; audience?: unknown; positioning?: unknown; ai_notes?: unknown; research?: unknown };
  type Icp = { product_id?: string | null; products?: Product | Product[] | null };
  const row = data as unknown as { project_id?: string | null; icps?: Icp | Icp[] | null };
  const icp = Array.isArray(row.icps) ? row.icps[0] : row.icps;
  const product = icp ? (Array.isArray(icp.products) ? icp.products[0] : icp.products) : null;
  const name = product?.name ? String(product.name) : "the product";
  const offered = productLines(product?.research, 12);
  const positioning = product?.positioning || differenceLine(product?.research);
  const profile = [
    offered.length ? `Everything we sell. ${offered.join(" | ")}` : null,
    product?.audience ? `${name} is for: ${product.audience}` : null,
    positioning ? `${name} positioning: ${positioning}` : null,
    product?.ai_notes ? `Notes for ${name}: ${product.ai_notes}` : null,
  ].filter((x): x is string => Boolean(x));
  return { projectId: row.project_id ?? null, productId: icp?.product_id ?? null, profile };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
