/**
 * Page-change signals — ML-12.
 *
 * A source that is one web page (a company's pricing, careers or product
 * page, added on Sources) used to be read once. Its URL is unique per org
 * (`source_documents_url_idx`, 0008), so every later version of the page was
 * filed as a duplicate and nobody heard that it changed — and a changed
 * pricing page or a careers page with new roles is exactly the kind of dated,
 * sourced event this product exists to notice.
 *
 * ── What is kept between scans ───────────────────────────────────────────
 *
 * A fingerprint, not the page: one short hash per sentence, in the source's
 * own `config` (jsonb, no migration). Keeping the text would make a copy of a
 * third party's page in our database for the sake of a diff; the hashes say
 * which sentences are new and which are gone, and the new ones are on the
 * page we just read, so the evidence can quote them.
 *
 * ── What counts as a change ──────────────────────────────────────────────
 *
 * Pages churn: a rotating testimonial, a copyright year, a cookie notice.
 * A change is material when at least MIN_CHANGED sentences were added or
 * removed, or when any added sentence reads like a price — one changed price
 * is two sentences (old out, new in) and is the change a pricing page exists
 * to make. Below that, the fingerprint is updated silently.
 *
 * ── What it is not ───────────────────────────────────────────────────────
 *
 * Not a trigger. It is recorded as dated evidence on the company, and the
 * company is rescored; whether a page change should count toward "why now"
 * is a scoring decision (`TRIGGER_TYPES` in `scan-source.ts` is deliberately
 * narrow), not one to make by accident here.
 */
import { createHash } from "node:crypto";
import { canonicalizeDomain } from "@huntloop/db/identity";
import { enqueue } from "./queue.ts";
import { queuePersonReason } from "./handlers/refresh-person-reason.ts";
import type { OrgScope } from "./scope.ts";

export const MIN_CHANGED = 3;
const MAX_LINES = 600;
const MIN_LINE = 12;
const PRICE = /[$€£¥]\s?\d|\b\d[\d,.]*\s?(usd|eur|gbp)\b|\bper (user|seat|month|year)\b|\/(mo|month|yr|year|user|seat)\b/i;

export interface PagePrint {
  /** When the page was read. */
  at: string;
  /** One short hash per sentence, sorted, unique. */
  lines: string[];
}

export interface PageChange {
  material: boolean;
  added: number;
  removed: number;
  /** Up to two added sentences, verbatim from the page, for the evidence. */
  examples: string[];
  priced: boolean;
}

function sentences(text: string): { raw: string; norm: string }[] {
  const seen = new Set<string>();
  const out: { raw: string; norm: string }[] = [];
  for (const piece of text.split(/(?<=[.!?])\s+|\n+/)) {
    const raw = piece.trim();
    const norm = raw.toLowerCase().replace(/\s+/g, " ");
    if (norm.length < MIN_LINE || seen.has(norm)) continue;
    seen.add(norm);
    out.push({ raw, norm });
    if (out.length >= MAX_LINES) break;
  }
  return out;
}

const lineHash = (norm: string) => createHash("sha256").update(norm).digest("hex").slice(0, 12);

export function pagePrint(text: string, at: Date): PagePrint {
  return { at: at.toISOString(), lines: [...new Set(sentences(text).map((s) => lineHash(s.norm)))].sort() };
}

export function comparePages(prev: PagePrint, text: string): PageChange {
  const before = new Set(prev.lines);
  const now = sentences(text);
  const nowHashes = new Set(now.map((s) => lineHash(s.norm)));
  const addedLines = now.filter((s) => !before.has(lineHash(s.norm)));
  const removed = prev.lines.filter((h) => !nowHashes.has(h)).length;
  const priced = addedLines.some((s) => PRICE.test(s.raw));
  const added = addedLines.length;
  return {
    material: added + removed >= MIN_CHANGED || priced,
    added,
    removed,
    examples: (priced ? [...addedLines].sort((a, b) => Number(PRICE.test(b.raw)) - Number(PRICE.test(a.raw))) : addedLines)
      .slice(0, 2)
      .map((s) => (s.raw.length > 240 ? `${s.raw.slice(0, 237)}…` : s.raw)),
    priced,
  };
}

/** "the pricing page", "the careers page", or "the page /about". */
export function pageLabel(url: string): string {
  let path = "/";
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    /* A source URL that does not parse was refused long before this. */
  }
  if (/pric|plans/.test(path)) return "the pricing page";
  if (/career|jobs|hiring|join/.test(path)) return "the careers page";
  if (/product|features|platform/.test(path)) return "the product page";
  return path === "/" ? "the home page" : `the page ${path}`;
}

export function readPrint(config: Record<string, unknown> | null): PagePrint | null {
  const p = config?.page_print as { at?: unknown; lines?: unknown } | undefined;
  if (!p || typeof p.at !== "string" || !Array.isArray(p.lines)) return null;
  return { at: p.at, lines: p.lines.filter((l): l is string => typeof l === "string") };
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * Compare a single-page source with its last reading, and record a material
 * change as dated evidence on the company whose domain the page is on.
 *
 * Returns the config to store (the new fingerprint always replaces the old,
 * so the next scan compares with this one), and what happened. The first
 * reading only stores a fingerprint: there is nothing to compare it with.
 */
export async function recordPageChange(
  scope: OrgScope,
  input: { sourceId: string; config: Record<string, unknown> | null; url: string; text: string; now: Date },
): Promise<{ config: Record<string, unknown>; change: PageChange | null; companyId: string | null; recorded: boolean }> {
  const prev = readPrint(input.config);
  const config = { ...(input.config ?? {}), page_print: pagePrint(input.text, input.now) };
  if (!prev) return { config, change: null, companyId: null, recorded: false };

  const change = comparePages(prev, input.text);
  if (!change.material) return { config, change, companyId: null, recorded: false };

  let host = "";
  try {
    host = new URL(input.url).hostname;
  } catch {
    return { config, change, companyId: null, recorded: false };
  }
  const domain = canonicalizeDomain(host);
  if (!domain) return { config, change, companyId: null, recorded: false };

  /* Only a live company. A page on a removed or merged company's domain is
     not a reason to bring it back; the fingerprint is still kept. */
  const { data: company, error: companyError } = await scope
    .select("companies", "id, deleted_at, merged_into_id")
    .eq("canonical_domain", domain)
    .maybeSingle();
  /* Whose page it is could not be read: the old fingerprint stays, so the next
     scan sees the same change instead of nothing. */
  if (companyError) return { config: { ...(input.config ?? {}) }, change, companyId: null, recorded: false };
  const row = company as { id?: unknown; deleted_at?: string | null; merged_into_id?: string | null } | null;
  if (!row?.id || row.deleted_at || row.merged_into_id) return { config, change, companyId: null, recorded: false };
  const companyId = String(row.id);

  const label = pageLabel(input.url);
  const what = change.priced ? "with new prices" : `${change.added} sentences added, ${change.removed} removed`;
  const { error } = await scope.insert("evidence", {
    subject_type: "company",
    subject_id: companyId,
    claim: `${label[0]!.toUpperCase()}${label.slice(1)} changed between ${day(prev.at)} and ${day(input.now.toISOString())}: ${what}.`,
    /* Observed, not concluded: we read the page twice and it differs. */
    kind: "fact",
    confidence: "high",
    source_id: input.sourceId,
    source_url: input.url,
    excerpt: change.examples[0] ?? null,
    event_date: input.now.toISOString(),
  });
  if (error) return { config, change, companyId, recorded: false };

  await enqueue({ orgId: scope.orgId, name: "score_opportunity", payload: { companyId }, idempotencyKey: `score:${companyId}` });
  await queuePersonReason(scope.orgId, companyId);
  return { config, change, companyId, recorded: true };
}
