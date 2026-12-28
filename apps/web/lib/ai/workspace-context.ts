import { must, type TenantClient } from "@huntloop/db";
import "server-only";
import type { AssistantRecord } from "@huntloop/ai";
import type { MemoryMode } from "@huntloop/db/ai-context";
import { aiContextFor } from "./memory";
import { getDefaultNeedsYou } from "../data/needs-you";
import { getBusiness } from "../data/business";
import { overviewFacts, productFacts, productKey, type BusinessProduct } from "@huntloop/db/business";
import { getPerformance } from "../data/performance";
import { listCompetitors } from "../data/competitor-intel";
import { getMatchedCards } from "../data/exchange";
import { isExchangeEnabled } from "../exchange/flag";
import { asksAboutRequests, requestRecords } from "../exchange/request-records";
import { performanceFacts } from "../performance/facts";

/**
 * The records the workspace assistant answers from — COMMAND.md §16.3-G.
 *
 * Gathered before the call rather than fetched by the model mid-answer: the
 * set is bounded, every query runs through the asker's own tenant client (so
 * RLS decides what they can see, exactly as on every other screen), and each
 * record carries a typed reference the answer must cite.
 *
 * What is always included: the asker's Needs-you queue, the pipeline by stage,
 * the last 30 days' performance figures (the same ones the Performance page
 * computes), the hottest opportunities, competitors, active scoring rules,
 * source health and the notes that apply to them. What depends on the
 * question: opportunities whose company it names.
 *
 * With a product focus (0045, a conversation's `product_id`), the pipeline,
 * the queue and every opportunity record are narrowed to opportunities found
 * through that product's profiles, and a first record says so. Performance,
 * competitors, rules and sources stay workspace-wide — the focus record says
 * that too, so an answer cannot pass them off as the product's.
 */

/** Matches no row: an `in` filter for a product with no profiles. */
const NO_ID = "00000000-0000-0000-0000-000000000000";

const TOP_OPPORTUNITIES = 20;
const NAMED_OPPORTUNITIES = 10;
const NEEDS_ITEMS = 12;

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped PostgREST rows (DB-03). */

/** Words in the question worth matching against company names. */
export function questionTerms(question: string): string[] {
  const stop = new Set([
    "the", "and", "for", "with", "what", "which", "who", "why", "how", "are", "our", "you", "this",
    "that", "from", "about", "deal", "deals", "account", "accounts", "company", "companies", "should",
    "today", "week", "have", "has", "did", "does", "losing", "lost", "won", "where", "when", "they",
    "them", "their", "any", "all", "most", "focus", "next", "step", "steps", "pipeline", "hot", "warm",
  ]);
  return [
    ...new Set(
      question
        .toLowerCase()
        .replace(/[^a-z0-9.\- ]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !stop.has(w)),
    ),
  ].slice(0, 6);
}

const ASKS_ABOUT_OFFER = /\b(products?|services?|offer(?:ing)?s?|sell(?:s|ing)?|pric(?:e|es|ing)|cost(?:s)?|features?|catalog(?:ue)?|do we (?:do|have|make))\b/i;

/** The products a question is about: the ones it names, or all of them when it asks what is on offer. */
export function productsAsked(products: readonly BusinessProduct[], question: string): BusinessProduct[] {
  const asked = productKey(question);
  const named = products.filter((p) => p.id.length >= 3 && asked.includes(p.id));
  return named.length ? named : ASKS_ABOUT_OFFER.test(question) ? [...products] : [];
}

export async function gatherWorkspaceRecords(
  db: TenantClient,
  input: { orgSlug: string; orgId: string; userId: string; question: string; productId?: string | null },
): Promise<{
  records: AssistantRecord[];
  hrefs: Map<string, string>;
  /** How this person likes answers — their own preferences, highest first (K2). */
  preferences: string[];
  /** Every memory the answer is given, for `conversation_messages.applied_memory_ids`. */
  appliedMemoryIds: string[];
  /** The memory mode in force (0089); null when it could not be read. */
  memoryMode: MemoryMode | null;
  /** False when memory is off: the conversation's earlier turns stay out too. */
  useThread: boolean;
}> {
  const { orgSlug, orgId, userId, question } = input;
  const records: AssistantRecord[] = [];
  const hrefs = new Map<string, string>();
  const terms = questionTerms(question);

  /* The product focus, resolved to the profiles bound to it. */
  let focus: { name: string; icpIds: string[]; oppIds: Set<string> } | null = null;
  if (input.productId) {
    const readProduct = (columns: string) =>
      db.from("products").select(columns).eq("org_id", orgId).eq("id", input.productId!).is("deleted_at", null).maybeSingle();
    const [first, { data: icps }] = await Promise.all([
      readProduct("name, audience, positioning, ai_notes"),
      must(db.from("icps").select("id").eq("org_id", orgId).eq("product_id", input.productId).is("deleted_at", null), "your customer profile"),
    ]);
    /* Before 0091 the profile columns are missing: the name alone. */
    const product = first.error ? (await readProduct("name")).data : first.data;
    if (product) {
      const icpIds = ((icps ?? []) as any[]).map((i) => String(i.id));
      const { data: oppRows } = await must(
        db
          .from("opportunities")
          .select("id")
          .eq("org_id", orgId)
          .in("icp_id", icpIds.length ? icpIds : [NO_ID])
          .is("deleted_at", null)
          .limit(5000),
        "your opportunities",
      );
      focus = { name: String((product as unknown as { name: unknown }).name), icpIds, oppIds: new Set(((oppRows ?? []) as any[]).map((o) => String(o.id))) };
      records.push({
        ref: "focus:product",
        type: "pipeline",
        title: `Focus: ${focus.name}`,
        facts: [
          `This conversation is about ${focus.name}. The pipeline, the queue and the opportunities below are only those found through its ${icpIds.length} customer ${icpIds.length === 1 ? "profile" : "profiles"} (${focus.oppIds.size} opportunities).`,
          "Performance figures, competitors, scoring rules and sources are for the whole workspace, not this product.",
          ...profileFacts(product as unknown as ProductProfile),
        ],
      });
      hrefs.set("focus:product", `/${orgSlug}/settings/product`);
    }
  }
  /* Narrows an opportunities query to the focus; a no-op without one. */
  const scoped = (query: any): any =>
    focus ? query.in("icp_id", focus.icpIds.length ? focus.icpIds : [NO_ID]) : query;

  const [needs, perf, competitors, pipeline, top, named, rules, sources, memories] = await Promise.all([
    getDefaultNeedsYou(orgSlug),
    getPerformance(orgSlug, "30d").catch(() => null),
    listCompetitors(orgSlug),
    must<any>(
      scoped(
        db
          .from("opportunities")
          .select("status, priority, estimated_value_cents")
          .eq("org_id", orgId)
          .is("deleted_at", null),
      ).limit(5000),
      "your opportunities",
    ),
    must<any>(
      scoped(
        db
          .from("opportunities")
          .select("id")
          .eq("org_id", orgId)
          .is("deleted_at", null)
          .in("priority", ["hot", "warm"])
          .not("status", "in", "(won,lost,archived)"),
      )
        .order("priority", { ascending: true })
        .order("last_scored_at", { ascending: false, nullsFirst: false })
        .limit(TOP_OPPORTUNITIES),
      "your opportunities",
    ),
    terms.length
      ? must<any>(
          scoped(
            db
              .from("opportunities")
              .select("id, companies!inner(name)")
              .eq("org_id", orgId)
              .is("deleted_at", null)
              .or(terms.map((t) => `name.ilike.%${t.replace(/[%_,()]/g, "")}%`).join(","), {
                referencedTable: "companies",
              }),
          ).limit(NAMED_OPPORTUNITIES),
          "your opportunities",
        )
      : Promise.resolve({ data: [] as any[] }),
    must(
      db
        .from("scoring_rules")
        .select("id, name, effect, weight, floor_priority")
        .eq("org_id", orgId)
        .eq("is_active", true)
        .is("deleted_at", null)
        .limit(15),
      "your scoring rules",
    ),
    must(
      db
        .from("sources")
        .select("id, name, last_error, last_scanned_at")
        .eq("org_id", orgId)
        .eq("is_enabled", true)
        .is("deleted_at", null)
        .limit(50),
      "your sources",
    ),
    /* The conversation's product focus reads that product's notes (0089). */
    aiContextFor(db, { orgId, userId, task: "workspace_assistant", productId: input.productId ?? null }),
  ]);

  /* ── What this company sells ───────────────────────────────────────────────
     The business and its product names go with every question, so an answer
     knows what "we" means. A product's own facts go when it is asked about. */
  const sold = await getBusiness(orgSlug);
  const mine = sold.source === "live" ? sold.data.business : null;
  if (mine?.overview) {
    records.push({ ref: "product:business", type: "product", title: `Our business: ${sold.data.companyName}`, facts: overviewFacts(mine) });
    hrefs.set("product:business", `/${orgSlug}/assistant/knowledge`);
    for (const p of productsAsked(mine.products, question)) {
      records.push({ ref: `product:${p.id}`, type: "product", title: p.name, facts: productFacts(p) });
      hrefs.set(`product:${p.id}`, `/${orgSlug}/assistant/knowledge#products`);
    }
  }

  /* ── Needs you ─────────────────────────────────────────────────────────── */
  const needIds: string[] = [];
  const queue = focus
    ? needs.data.items.filter((i) => i.opportunityId && focus!.oppIds.has(i.opportunityId))
    : needs.data.items;
  for (const item of queue.slice(0, NEEDS_ITEMS)) {
    const ref = `needs:${item.key}`;
    records.push({ ref, type: "needs", title: `${item.label}: ${item.title}`, facts: [item.why] });
    hrefs.set(ref, item.href);
    if (item.opportunityId) needIds.push(item.opportunityId);
  }

  /* ── Pipeline ──────────────────────────────────────────────────────────── */
  const byStage = new Map<string, { count: number; value: number }>();
  const byPriority = new Map<string, number>();
  for (const o of (pipeline.data ?? []) as any[]) {
    const s = byStage.get(o.status) ?? { count: 0, value: 0 };
    s.count += 1;
    s.value += Number(o.estimated_value_cents ?? 0);
    byStage.set(o.status, s);
    byPriority.set(o.priority, (byPriority.get(o.priority) ?? 0) + 1);
  }
  records.push({
    ref: "pipeline:stages",
    type: "pipeline",
    title: focus ? `Pipeline by stage: ${focus.name}` : "Pipeline by stage",
    facts: [
      ...[...byStage].map(
        ([stage, s]) => `${stage}: ${s.count}${s.value ? `, $${Math.round(s.value / 100).toLocaleString()} recorded value` : ""}`,
      ),
      `By priority: ${[...byPriority].map(([p, n]) => `${p} ${n}`).join(", ") || "none"}`,
    ],
  });
  hrefs.set("pipeline:stages", `/${orgSlug}/pipeline`);

  /* ── Performance, last 30 days ─────────────────────────────────────────── */
  if (perf?.data) {
    for (const fact of performanceFacts(perf.data.performance).slice(0, 14)) {
      const ref = `metric:${fact.id}`;
      records.push({ ref, type: "metric", title: "Last 30 days", facts: [fact.text] });
      hrefs.set(ref, `/${orgSlug}/performance?period=30d`);
    }
  }

  /* ── Opportunities: the hottest, the queue's, and the ones named ───────── */
  const ids = [
    ...new Set([
      ...((named.data ?? []) as any[]).map((o) => String(o.id)),
      ...needIds,
      ...((top.data ?? []) as any[]).map((o) => String(o.id)),
    ]),
  ].slice(0, TOP_OPPORTUNITIES + NAMED_OPPORTUNITIES);
  if (ids.length) {
    const [{ data: opps }, { data: touches }] = await Promise.all([
      must(
        db
          .from("opportunities")
          .select(
            "id, priority, status, owner_id, next_step, next_step_due_at, why_now, estimated_value_cents, " +
              "companies!inner(name, industry), opportunity_scores(score, computed_at)",
          )
          .eq("org_id", orgId)
          .in("id", ids),
        "your opportunities",
      ),
      must(
        db
          .from("activities")
          .select("opportunity_id, kind, direction, occurred_at")
          .eq("org_id", orgId)
          .in("opportunity_id", ids)
          .in("kind", ["email_sent", "email_received", "message", "call", "meeting", "connection_request"])
          .is("deleted_at", null)
          .order("occurred_at", { ascending: false })
          .limit(500),
        "the activity",
      ),
    ]);
    const lastTouch = new Map<string, any>();
    for (const t of (touches ?? []) as any[]) if (!lastTouch.has(String(t.opportunity_id))) lastTouch.set(String(t.opportunity_id), t);

    for (const o of (opps ?? []) as any[]) {
      const company = Array.isArray(o.companies) ? o.companies[0] : o.companies;
      const score = (Array.isArray(o.opportunity_scores) ? o.opportunity_scores : []).sort((a: any, b: any) =>
        String(b.computed_at).localeCompare(String(a.computed_at)),
      )[0];
      const touch = lastTouch.get(String(o.id));
      const ref = `opportunity:${o.id}`;
      records.push({
        ref,
        type: "opportunity",
        title: String(company?.name ?? "An opportunity"),
        facts: [
          `priority ${o.priority}, stage ${o.status}${score ? `, score ${score.score}` : ""}`,
          company?.industry ? `industry ${company.industry}` : "industry not on file",
          o.owner_id ? (o.owner_id === userId ? "owned by the asker" : "owned by a colleague") : "no owner",
          o.next_step
            ? `next step: ${o.next_step}${o.next_step_due_at ? ` (due ${String(o.next_step_due_at).slice(0, 10)})` : ""}`
            : "no next step set",
          touch
            ? `last touch ${String(touch.occurred_at).slice(0, 10)}, ${touch.direction} ${touch.kind.replace(/_/g, " ")}`
            : "never touched",
          ...(o.estimated_value_cents ? [`recorded value $${Math.round(Number(o.estimated_value_cents) / 100).toLocaleString()}`] : []),
          ...(o.why_now ? [`why now: ${String(o.why_now).slice(0, 220)}`] : []),
        ],
      });
      hrefs.set(ref, `/${orgSlug}/opportunities/${o.id}`);
    }
  }

  /* ── Competitors ───────────────────────────────────────────────────────── */
  for (const c of competitors.data.filter((c) => c.status === "active").slice(0, 10)) {
    const ref = `competitor:${c.id}`;
    records.push({
      ref,
      type: "competitor",
      title: c.name,
      facts: [
        `${c.tier ?? "tier not set"} competitor`,
        `prospects using them (with evidence): ${c.signals.uses}; evaluating: ${c.signals.evaluating}; left them: ${c.signals.former}`,
        `deals recorded as lost to them: ${c.losses}`,
        ...(c.ourAdvantage ? [`where we win (team's words): ${c.ourAdvantage}`] : []),
      ],
    });
    hrefs.set(ref, `/${orgSlug}/competitors/${c.id}`);
  }

  /* ── Anonymous requests that match this workspace's offerings (DN-47) ──────
     Through `exchange_matched_cards` only, which logs the view for the buyer. */
  if (isExchangeEnabled() && asksAboutRequests(question)) {
    const cards = await getMatchedCards(orgSlug);
    for (const r of requestRecords(cards.data)) {
      records.push(r);
      hrefs.set(r.ref, `/${orgSlug}/exchange/supplier`);
    }
    records.push({
      ref: "request:total",
      type: "request",
      title: "Buyer requests matching our offerings",
      facts: [cards.data.length >= 200 ? "200 or more" : String(cards.data.length)],
    });
    hrefs.set("request:total", `/${orgSlug}/exchange/supplier`);
  }

  /* ── Rules, sources, notes ─────────────────────────────────────────────── */
  for (const r of (rules.data ?? []) as any[]) {
    const ref = `rule:${r.id}`;
    records.push({
      ref,
      type: "rule",
      title: String(r.name),
      facts: [
        r.effect === "adjust"
          ? `adjusts the score by ${r.weight}`
          : r.effect === "floor"
            ? `keeps matches at least ${r.floor_priority}`
            : `effect: ${r.effect}`,
      ],
    });
    hrefs.set(ref, `/${orgSlug}/settings/scoring`);
  }
  const sourceRows = (sources.data ?? []) as any[];
  const failing = sourceRows.filter((s) => s.last_error);
  records.push({
    ref: "source:health",
    type: "source",
    title: "Sources",
    facts: [
      `${sourceRows.length} enabled, ${failing.length} failing`,
      ...failing.slice(0, 5).map((s) => `failing: ${s.name}`),
    ],
  });
  hrefs.set("source:health", `/${orgSlug}/sources`);

  /* The workspace's notes are records the answer may lean on; the person's
     own preferences are how to answer, not something to cite (K2). */
  const applied = (memories?.applied ?? []).flatMap((m) => (m.id ? [{ id: m.id, scope: m.scope, content: m.text }] : []));
  const team = applied.filter((m) => m.scope !== "user").slice(0, 15);
  const personal = applied.filter((m) => m.scope === "user").slice(0, 12);
  for (const m of team) {
    records.push({ ref: `memory:${m.id}`, type: "memory", title: m.scope === "product" ? "A note about this product" : "A note the team taught Huntloop", facts: [m.content] });
    hrefs.set(`memory:${m.id}`, `/${orgSlug}/memory`);
  }

  return {
    records,
    hrefs,
    preferences: personal.map((m) => m.content),
    appliedMemoryIds: [...team, ...personal].map((m) => m.id),
    memoryMode: memories?.mode ?? null,
    useThread: memories?.useThread ?? true,
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */

/** A product's profile (0091) as facts for the focus record. */
type ProductProfile = { audience?: unknown; positioning?: unknown; ai_notes?: unknown };
function profileFacts(product: ProductProfile | null): string[] {
  return [
    product?.audience ? `Who it is for: ${product.audience}` : null,
    product?.positioning ? `Positioning: ${product.positioning}` : null,
    product?.ai_notes ? `The team's notes for this product: ${product.ai_notes}` : null,
  ].filter((x): x is string => Boolean(x));
}
