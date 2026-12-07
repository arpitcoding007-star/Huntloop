/**
 * The cache, and the hash that keys it.
 *
 * ── Why the cache is the largest cost lever in the system ────────────────
 *
 * A discovery run asks the same question every time it is re-run on a
 * schedule. An enrichment asks about a domain that a dozen opportunities all
 * point at. A verification asks about an address that appears in three
 * sequences. Without a cache each of those is billed every time, and the bill
 * grows with the number of *workflows* rather than with the number of
 * *questions*.
 *
 * ── Why it is org-scoped, at a real cost ─────────────────────────────────
 *
 * A shared cache across tenants is strictly cheaper and is a cross-tenant
 * read with a performance justification. Org A searching "fintech companies
 * in Berlin" and org B being served A's cached response discloses that A ran
 * that query, and serves B a row under B's RLS carrying A's provenance.
 *
 * The price is a lower hit rate for the same money. That is the correct
 * trade, and it is written here as well as in `0011` so that somebody
 * optimising the hit rate finds the reason before they find the win.
 *
 * ── Why the TTLs differ by capability ────────────────────────────────────
 *
 * Because the answers have different half-lives, and one number would be
 * wrong for four of the five. A company's headcount is stable for a month; a
 * search result set changes as the provider ingests; a mailbox's existence
 * changes rarely. Choosing per capability is what makes the aggressive TTLs
 * defensible.
 */
import type { AdminClient } from "@huntloop/db/admin";
import { createHash } from "node:crypto";
import type { Capability } from "./contract.ts";

/* eslint-disable @typescript-eslint/no-explicit-any --
   The same reason `packages/jobs/src/scope.ts` gives at length: this repo has
   no generated Supabase types (DB-03), so PostgREST's builder generics infer
   against `any` and produce errors about inference rather than correctness.
   Confined to the three query bodies below; every caller works against the
   typed values this module returns. */
type Query = any;

/**
 * How long an answer stays true, per capability.
 *
 *   company.search  24h  — a result set changes as the provider ingests, and
 *                          a scheduled daily re-run should see a fresh one.
 *                          Long enough that a user clicking "run" twice pays
 *                          once.
 *   company.enrich  30d  — headcount, industry and funding move slowly. This
 *                          is the biggest saving in the system: the same
 *                          company is enriched once a month rather than once
 *                          per workflow that touches it.
 *   person.search   7d   — people change jobs; a week is the compromise
 *                          between cost and a contact list going stale.
 *   person.match    30d  — an individual's address is stable while they are
 *                          in the job, and `employment_status` is what tracks
 *                          the other case.
 *   email.verify    90d  — a mailbox that accepts mail today almost certainly
 *                          does in a month. This one is aggressive on purpose:
 *                          verification is priced per address and the answer
 *                          rarely changes.
 *   company.signals 48h  — the opposite end from company.enrich, deliberately.
 *                          A signal's entire value is being close to when it
 *                          happened; a week-old cache entry for "is this
 *                          company hiring" is most dangerous exactly when it
 *                          is wrong, because it goes stale silently rather
 *                          than failing loudly.
 */
export type CacheTtl = number;

export const TTL: Record<Capability, CacheTtl> = {
  "company.search": 24 * 60 * 60 * 1000,
  "company.enrich": 30 * 24 * 60 * 60 * 1000,
  "person.search": 7 * 24 * 60 * 60 * 1000,
  "person.match": 30 * 24 * 60 * 60 * 1000,
  "email.verify": 90 * 24 * 60 * 60 * 1000,
  "company.signals": 48 * 60 * 60 * 1000,
  /* 24h. A rendered page is reused by every caller in the org that asks
     within a day: the scan, the profile and a pasted link cost one render.
     The vendor charges for its own cache hits too, so this cache is the
     real cost control. Page-change scans pass `fresh` and skip it. */
  "web.render": 24 * 60 * 60 * 1000,
  /* 7 days. The same plain-language question asked twice in a week (two
     runs of one saved search) is answered from here, not paid for again. */
  "web.search": 7 * 24 * 60 * 60 * 1000,
};

/**
 * The key.
 *
 * Canonicalized before hashing, because the same question written two ways
 * must produce one key or the cache silently never hits. Two things make that
 * work and both are easy to get wrong:
 *
 *   · **Sorted keys.** `JSON.stringify` preserves insertion order, so
 *     `{a:1,b:2}` and `{b:2,a:1}` hash differently while being the same
 *     query. Every object is rebuilt with sorted keys.
 *   · **Sorted arrays.** A filter list is a set. `["a","b"]` and `["b","a"]`
 *     are the same filter, and a user reordering chips in the UI must not
 *     produce a second paid call.
 *
 * The capability and provider are part of the hash so that swapping a
 * provider does not serve the previous one's answers.
 */
export function requestHash(
  capability: Capability,
  provider: string,
  request: unknown,
): string {
  return createHash("sha256")
    .update(`${capability}\0${provider}\0${canonicalJson(request)}`)
    .digest("hex");
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function canonicalize(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    /* Sorted, because a filter list is a set. The sort is on the serialized
       form so it is total over mixed types rather than throwing on them. */
    return value
      .map(canonicalize)
      .map((v) => JSON.stringify(v))
      .sort()
      .map((s) => JSON.parse(s) as unknown);
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      /* Absent and explicitly-null are the same question. Dropping both keeps
         a caller that omits a field and one that passes null on one key. */
      if (v === undefined || v === null) continue;
      out[key] = canonicalize(v);
    }
    return out;
  }
  return value;
}

export interface CachedAnswer {
  body: unknown;
  fetchedAt: Date;
}

export async function readCache(
  db: AdminClient,
  orgId: string,
  hash: string,
): Promise<CachedAnswer | null> {
  const { data, error } = await (db.from("provider_cache") as Query)
    .select("body, fetched_at, expires_at")
    .eq("org_id", orgId)
    .eq("request_hash", hash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  /* A cache that cannot be read is a cache miss, not a failure. The cost of
     failing open here is one extra paid call; the cost of failing closed is
     the whole product stopping because a housekeeping table is unavailable.
     Same reasoning `withinAiBudget` gives for its own fail-open. */
  if (error || !data) return null;

  return {
    body: (data as { body: unknown }).body,
    fetchedAt: new Date((data as { fetched_at: string }).fetched_at),
  };
}

export async function writeCache(
  db: AdminClient,
  input: {
    orgId: string;
    capability: Capability;
    provider: string;
    requestHash: string;
    body: unknown;
    ttl: CacheTtl;
  },
): Promise<void> {
  const now = new Date();
  const { error } = await (db.from("provider_cache") as Query).upsert(
    {
      org_id: input.orgId,
      capability: input.capability,
      provider: input.provider,
      request_hash: input.requestHash,
      body: input.body,
      fetched_at: now.toISOString(),
      /* Stored rather than inferred at read time, so changing the policy does
         not retroactively expire or extend rows written under the old one. */
      expires_at: new Date(now.getTime() + input.ttl).toISOString(),
    },
    { onConflict: "org_id,request_hash" },
  );

  /* Same posture as the read. A failure to cache costs money later; throwing
     here would throw away an answer we have already paid for, which is
     strictly worse. */
  if (error) {
    console.warn(`[providers] could not cache ${input.capability}: ${error.message}`);
  }
}
