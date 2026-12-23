/**
 * `enrich_person` — find and verify a way to reach a decision maker.
 *
 * ── The shape of the integration, and why it is written this way ─────────
 *
 * There is no enrichment provider chosen for this product, and this file does
 * not choose one. What it does is fix the *contract*: given a person and a
 * company domain, a provider returns candidate contact points, each with a
 * confidence and a provider name; given an address, a verifier returns
 * deliverable / undeliverable / unknown.
 *
 * `providers.ts` maps whichever vendor is configured onto that contract. This
 * handler is the same regardless, and — the part that matters — the *rules*
 * live here rather than in the vendor adapter:
 *
 *   · §25: a guessed address and a verified one are not the same fact. Both
 *     are stored, with their provenance, and the UI can say which it has.
 *   · §58: preserve evidence and confidence instead of overwriting. Every
 *     provider answer is its own `enrichment_records` row; the resolution
 *     happens on read.
 *   · Cost is metered per call, in cents, on the row that caused it.
 *
 * With nothing configured the job reports that and stops. It does not guess an
 * address from a name and a domain — first.last@company.com is a plausible
 * string with no evidence behind it, and §7 does not have an exception for
 * "everybody does it".
 */
import { must, mustSave, trySave } from "@huntloop/db/read";
import { isPlaceholderEmail } from "@huntloop/db/contact";
import { findPublishedAddress } from "@huntloop/db/consent";
import { ProviderRefused, licenceFor, matchPerson, verifyEmail } from "@huntloop/providers";
import { OrgScope, embedded } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { refusesExchange } from "../firewall.ts";
import { readSite } from "../web/site.ts";
import { databaseSiteCache } from "../web/site-cache.ts";

export interface EnrichPayload {
  personId: string;
  /** Set when a person asked for the address (Reveal Work Email, 0105). */
  revealId?: string;
}

/**
 * 0105 · the order of the reveal waterfall's engine half:
 *   1. the company's own about/team/contact pages (when
 *      `HUNTLOOP_REVEAL_PUBLIC_SITE=on`): an address printed there for this
 *      person, kept with the page and the words around it. No provider is paid;
 *   2. a licensed provider through the provider seam, kept in this workspace
 *      only, stamped with its provider (packages/providers/src/licence.ts).
 * Every candidate is dropped if it is tombstoned (a person asked never to be
 * surfaced again) or on this workspace's do-not-contact list.
 */
export function publicSiteRevealEnabled(): boolean {
  return process.env.HUNTLOOP_REVEAL_PUBLIC_SITE?.trim().toLowerCase() === "on";
}

export async function enrichPerson(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const personId = String(payload.personId ?? "");
  if (!personId) {
    return { ok: false, permanent: true, error: "enrich_person: no personId in payload." };
  }

  const { data: person, error } = await scope.select("people", "id, origin, first_name, last_name, title, company_id, companies!inner(origin, canonical_domain, name)")
    .eq("id", personId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return { ok: false, error: `enrich_person: ${error.message}` };
  if (!person) return { ok: true, result: { skipped: "the person no longer exists" } };

  /* Firewall (0059): before the quota read and before any provider is paid. */
  const refused = refusesExchange("enrich_person", person, "person");
  if (refused) return refused;

  const company = embedded(person.companies);
  const companyRefused = refusesExchange("enrich_person", company, "company");
  if (companyRefused) return companyRefused;
  const domain = String(company?.canonical_domain ?? "");
  if (!domain) {
    await settleReveals(scope, personId, "not_found", "the company has no domain");
    return { ok: false, permanent: true, error: "enrich_person: the company has no domain." };
  }

  const provenance = await hasProvenanceColumns(scope);

  /* 1. The company's own pages: free, and evidence-backed. */
  if (publicSiteRevealEnabled() && person.first_name && person.last_name) {
    const published = await publishedAddress(domain, String(person.first_name), String(person.last_name));
    if (published && !(await blocked(scope, published.email))) {
      const { error: upsertError } = await scope.upsert(
        "contact_points",
        {
          person_id: personId,
          kind: "email",
          value: published.email,
          verification_status: "unverified",
          provider: "own_site",
          ...(provenance ? { source_class: "public_site", evidence_url: published.url, evidence_quote: published.quote } : {}),
        },
        { onConflict: "org_id,kind,value" },
      );
      if (!upsertError) {
        await settleReveals(scope, personId, "public_site", `printed on ${published.url}`.slice(0, 200));
        return { ok: true, result: { found: 1, stored: 1, provider: "own_site", credits: 0 } };
      }
    }
  }

  const quota = await scope.rpc("check_quota_internal", {
    p_org: scope.orgId,
    p_metric: "enrich",
  });
  const quotaRow = (Array.isArray(quota.data) ? quota.data[0] : quota.data) as
    | { allowed?: boolean; used?: number; quota?: number | null }
    | undefined;
  if (quotaRow && quotaRow.allowed === false) {
    await settleReveals(scope, personId, "limited", "the workspace's monthly enrichment allowance is used up");
    return {
      ok: true,
      result: {
        skipped:
          `this organisation has used ${quotaRow.used} of its ${quotaRow.quota} ` +
          `enrichments this month`,
      },
    };
  }

  /* PROV-003: every paid lookup goes through the provider seam — cache,
     budget, circuit breaker, retries and the ledger the spend screens read.
     This handler used to call Apollo, Hunter and ZeroBounce with raw fetch,
     which was invisible to all of them. */
  const call = { db: OrgScope.global(), orgId: scope.orgId, entity: { type: "person", id: personId } };

  let match;
  try {
    match = await matchPerson(call, {
      firstName: person.first_name ?? null,
      lastName: person.last_name ?? null,
      title: person.title ?? null,
      companyDomain: domain,
      companyName: String(company?.name ?? domain),
    });
  } catch (e) {
    if (e instanceof ProviderRefused) {
      await settleReveals(scope, personId, "not_found", `no licensed provider answered (${e.meta.refusal})`);
      return { ok: true, result: { skipped: e.meta.refusal, detail: e.meta.error } };
    }
    throw e;
  }

  const provider = match.meta.provider;
  const licence = licenceFor(provider);
  const candidates = [];
  for (const c of match.data?.contacts ?? []) {
    // PROV-004: a locked placeholder is not an address.
    if (c.kind === "email" && isPlaceholderEmail(c.value)) continue;
    // 0105: a person who asked never to be surfaced again stays that way, whoever sells the address.
    if (c.kind === "email" && (await tombstoned(scope, c.value))) continue;
    candidates.push(c);
  }

  if (candidates.length === 0) {
    /* Recorded as an answer, not as nothing — "we looked and found nothing"
       and "we never looked" are different states (§7). The provider cache
       keeps the repeat question from being paid for twice. */
    await trySave(
      scope.insert("enrichment_records", {
        entity_type: "person",
        entity_id: personId,
        provider,
        field: "email",
        value: null,
        confidence: null,
        cost_cents: 0,
      }),
      "that nothing was found for a person",
    );
    await countEnrichment(scope, match.meta.outcome);
    await settleReveals(scope, personId, "not_found", `${provider} had no address for this person`);
    return { ok: true, result: { found: 0, provider, credits: match.meta.credits } };
  }

  let stored = 0;
  let verified = 0;

  for (const candidate of candidates) {
    /* Every answer as its own row (§58); the read side resolves them. */
    await trySave(
      scope.insert("enrichment_records", {
        entity_type: "person",
        entity_id: personId,
        provider,
        field: candidate.kind,
        value: candidate.value,
        confidence: candidate.confidence,
        cost_cents: 0,
        raw: null,
      }),
      "what a provider said about a person",
    );

    let status = "unverified";
    let verifiedAt: string | null = null;

    /* FLOW-108: never downgrade an address something already verified — and
       do not pay a verifier to re-ask a question already answered yes. */
    const { data: existing } = await must<any>(
      scope
        .select("contact_points", "verification_status")
        .eq("kind", candidate.kind)
        .eq("value", candidate.value)
        .maybeSingle(),
      "whether this address was already checked",
    );
    const prior = (existing as { verification_status?: string } | null)?.verification_status;
    const alreadyVerified = prior === "deliverable" || prior === "provider_verified";

    if (alreadyVerified) {
      status = prior;
    } else if (candidate.kind === "email" && (await suppressed(scope, candidate.value))) {
      /* ML-48: an address that bounced, unsubscribed or was erased is never
         mailed again, so a verifier's answer about it buys nothing, and a
         "deliverable" from one would overwrite the bounce that put it there.
         It keeps what it was. */
      status = prior ?? "unverified";
    } else if (candidate.kind === "email") {
      try {
        const verdict = await verifyEmail(call, candidate.value);
        status = verdict.data;
      } catch (e) {
        /* No verifier, or its budget is spent: the address stays unverified,
           which is what it is. Anything else is a real failure. */
        if (!(e instanceof ProviderRefused)) throw e;
      }
      // Only a positive verification gets a timestamp (§7).
      if (status === "deliverable") {
        verifiedAt = new Date().toISOString();
        verified++;
      }
    }

    /* Unique on (org_id, kind, value): the same address found twice is one contact point. */
    const { error: upsertError } = await scope.upsert(
      "contact_points",
      {
        person_id: personId,
        kind: candidate.kind,
        value: candidate.value,
        verification_status: status,
        confidence: candidate.confidence,
        provider,
        ...(verifiedAt ? { verified_at: verifiedAt } : {}),
        /* 0105: a licensed answer stays in this workspace, stamped with whose terms it is held under. */
        ...(provenance ? { source_class: "licensed", licence: licence.provider } : {}),
      },
      { onConflict: "org_id,kind,value" },
    );
    if (!upsertError) stored++;
  }

  await countEnrichment(scope, match.meta.outcome);
  const gotEmail = candidates.some((c) => c.kind === "email");
  await settleReveals(
    scope,
    personId,
    gotEmail && stored > 0 ? "licensed" : "not_found",
    `${provider}${match.meta.outcome === "cache_hit" ? " (cached answer)" : ""}: ${match.meta.credits ?? 0} credit(s)`,
  );

  return { ok: true, result: { found: candidates.length, stored, verified, provider, credits: match.meta.credits } };
}

/* ── 0105 helpers ──────────────────────────────────────────────────────── */

let provenanceApplied: boolean | null = null;

/** Whether 0105's provenance columns exist. Probed once per process; a failed probe is retried next time. */
async function hasProvenanceColumns(scope: OrgScope): Promise<boolean> {
  if (provenanceApplied !== null) return provenanceApplied;
  const { data, error } = await scope.rpc("migration_0105_applied");
  if (error || data !== true) return false;
  /* Only "applied" is cached: the answer flips once, from no to yes. */
  provenanceApplied = true;
  return true;
}

/** Closes every pending reveal for this person in this workspace. A no-op before 0105. */
async function settleReveals(scope: OrgScope, personId: string, outcome: string, detail: string): Promise<void> {
  if (!(await hasProvenanceColumns(scope))) return;
  await mustSave(
    scope
      .update("contact_reveals", { outcome, detail: detail.slice(0, 200), finished_at: new Date().toISOString() })
      .eq("person_id", personId)
      .eq("outcome", "pending"),
    "the answer to your request",
  );
}

/* Both checks below throw when they cannot be answered, and the job retries.
   Read as "no", a moment's database trouble would look up, and store again,
   an address somebody had asked us to forget. */

async function tombstoned(scope: OrgScope, email: string): Promise<boolean> {
  const { data, error } = await scope.rpc("kn_is_tombstoned", { p_scheme: "email", p_value: email.toLowerCase() });
  /* No such function: a database from before the shared record, which has no tombstones. */
  if (error && !["PGRST202", "42883"].includes(String((error as { code?: string }).code))) {
    throw new Error(`enrich_person: the removal list could not be read: ${error.message}`);
  }
  return data === true;
}

/** Tombstoned, or on this workspace's do-not-contact list. */
async function blocked(scope: OrgScope, email: string): Promise<boolean> {
  return (await tombstoned(scope, email)) || (await suppressed(scope, email));
}

/** An address for this person printed on the company's own about, team or contact pages. */
async function publishedAddress(domain: string, first: string, last: string): Promise<{ email: string; quote: string; url: string } | null> {
  try {
    const site = await readSite(domain, { want: ["about", "contact"], maxPages: 3, cache: databaseSiteCache });
    for (const page of site.pages) {
      const hit = findPublishedAddress(page.markdown, domain, first, last);
      if (hit) return { ...hit, url: page.url };
    }
  } catch {
    /* An unreadable site is not an answer; the licensed step decides. */
  }
  return null;
}

/**
 * PROV-104: an enrichment counts against the plan's `enrich` allowance only
 * when a provider was paid for it. An answer from the provider cache cost
 * nothing, and charging it made the allowance run out faster than the spend.
 */
async function countEnrichment(scope: JobContext["scope"], outcome: string): Promise<void> {
  if (outcome === "cache_hit") return;
  await trySave(
    scope.rpc("increment_usage_internal", {
      p_org: scope.orgId,
      p_metric: "enrich",
      p_amount: 1,
    }),
    "what was used this month",
  );
}

/**
 * On this workspace's do-not-contact list, by `can_contact`, the one gate
 * sending uses (0017): it also matches an erased address by its hash, which a
 * plain look-up of `suppressions` would miss.
 */
async function suppressed(scope: OrgScope, email: string): Promise<boolean> {
  const { data, error } = await scope.rpc("can_contact", { p_org: scope.orgId, p_email: email });
  if (error) throw new Error(`enrich_person: the do-not-contact list could not be read: ${error.message}`);
  const row = (Array.isArray(data) ? data[0] : data) as { reason?: string } | null | undefined;
  return row?.reason === "suppressed";
}
