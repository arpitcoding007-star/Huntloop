/**
 * `sync_hubspot` — push one opportunity out, and notice what came back.
 *
 * ── Why "push the opportunity" rather than "sync everything" ─────────────
 *
 * A HubSpot company or contact with no opportunity behind it is exactly the
 * kind of undifferentiated list this product exists not to produce (§6: ten
 * excellent opportunities over a thousand weak leads). Syncing is triggered
 * per opportunity — a rep pushing the ones worth a CRM record — not as a bulk
 * export of every company Huntloop has ever seen. A push runs one
 * opportunity at a time; reading stages back for every pushed deal is
 * `read_hubspot_stages`, once a day (CRM-104).
 *
 * ── Why a deal is only ever created once ──────────────────────────────────
 *
 * `external_ids` is checked before `createDeal` is ever called. A deal has no
 * natural search key (see `@huntloop/crm`'s file header), so the only thing
 * standing between "sync twice" and "two deals for one opportunity" is
 * remembering the id from the first push — which is precisely what
 * `external_ids` is for, reused rather than reinvented.
 *
 * ── What a HubSpot stage change becomes here ──────────────────────────────
 *
 * An evidence row, not a write to `opportunities.status`. HubSpot's stage is
 * a real, citable fact about what a rep did in their CRM — and §52 applies to
 * it exactly as it applies to a provider's claim about headcount: it is
 * recorded with its source, not silently promoted into overwriting a status
 * this product's own scoring engine is responsible for. See the roadmap for
 * the two-way sync this deliberately is not, yet.
 */
import { must, trySave } from "@huntloop/db/read";
import {
  CrmError,
  associate,
  createDeal,
  ensureDealProperties,
  findDealByEvidenceUrl,
  getHubId,
  getDealStage,
  isNotFound,
  scoreReasons,
  updateDealHuntloopFields,
  upsertCompany,
  upsertContact,
  type CrmDealStage,
} from "@huntloop/crm";
import { decryptSecret, rotateSecret } from "@huntloop/db";
import { isPlaceholderEmail, isSendableEmail, isVerifiedEmail } from "@huntloop/db/contact";
import { OrgScope } from "../scope.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { refusesExchange } from "../firewall.ts";

export interface SyncHubspotPayload {
  opportunityId: string;
}

const PROVIDER = "hubspot";

/** The eight score columns of `opportunity_scores` and the labels the app shows for them. */
const SCORE_DIMENSIONS: ReadonlyArray<readonly [string, string]> = [
  ["icp_fit", "ICP fit"],
  ["problem_severity", "Problem severity"],
  ["evidence_strength", "Evidence strength"],
  ["trigger_strength", "Trigger strength"],
  ["trigger_freshness", "Trigger freshness"],
  ["buying_likelihood", "Buying likelihood"],
  ["product_relevance", "Product relevance"],
  ["decision_maker_accessibility", "Decision-maker accessibility"],
];

export async function syncHubspot(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const opportunityId = String(payload.opportunityId ?? "");
  if (!opportunityId) {
    return { ok: false, permanent: true, error: "sync_hubspot: no opportunityId in payload." };
  }

  const { data: connection, error: connErr } = await scope
    .select("hubspot_connections", "access_token, hub_id, is_enabled")
    .maybeSingle();
  if (connErr) return { ok: false, error: `sync_hubspot: ${connErr.message}` };
  if (!connection || !(connection as { is_enabled: boolean }).is_enabled) {
    /* Not configured is a state, not a failure — the same rule the provider
       registry applies to a missing Apollo key. A sync a customer never
       connected must never look like a sync that failed. */
    return { ok: true, result: { skipped: "no HubSpot connection for this org" } };
  }
  let token: string;
  try {
    const sealed = String((connection as { access_token: string }).access_token);
    token = decryptSecret(sealed);
    /* OUT-003: sealed with the previous key → written back under the current one. */
    const rotated = rotateSecret(sealed);
    if (rotated) await trySave(scope.update("hubspot_connections", { access_token: rotated }), "the HubSpot token under the new key");
  } catch (e) {
    /* Every way this throws is permanent, which is why none of them are told
       apart here: a missing key, a rotated key, and a row written before the
       column was encrypted are all fixed by a person — by setting a variable
       or by reconnecting — and none is fixed by running this job again in
       four minutes. The reason is written to the connection so the settings
       screen can show it, rather than living only in a job row nobody reads. */
    const message = e instanceof Error ? e.message : String(e);
    await trySave(scope.update("hubspot_connections", { last_sync_error: message.slice(0, 1000) }), "HubSpot’s error");
    return { ok: false, permanent: true, error: `sync_hubspot: ${message}` };
  }
  /* CRM-004: connections saved before the portal id was recorded have none,
     and without it the stage read-back has no source URL and cannot be
     stored as a fact. Looked up once and kept. */
  let hubId = (connection as { hub_id: string | null }).hub_id;
  if (!hubId) {
    hubId = await getHubId(token);
    if (hubId) await trySave(scope.update("hubspot_connections", { hub_id: hubId }), "the HubSpot account number");
  }

  const { data: org } = await must<any>(scope.organization("slug").maybeSingle(), "this workspace");
  const slug = org ? String((org as { slug: string }).slug) : scope.orgId;

  const { data: opp, error: oppErr } = await scope
    .select("opportunities", "id, origin, company_id, primary_person_id, why_now, status")
    .eq("id", opportunityId)
    .is("deleted_at", null)
    .maybeSingle();
  if (oppErr) return { ok: false, error: `sync_hubspot: ${oppErr.message}` };
  if (!opp) return { ok: true, result: { skipped: "the opportunity no longer exists" } };

  /* Firewall (0059). The spec allows a CRM push only for an intro in the
     accepted state; intros do not exist yet (Exchange phase 3), so for now
     no Exchange opportunity is pushed. */
  const refused = refusesExchange("sync_hubspot", opp, "opportunity");
  if (refused) return refused;
  const opportunity = opp as {
    id: string; company_id: string; primary_person_id: string | null; why_now: string | null; status: string;
  };

  const { data: company } = await must<any>(
    scope
      .select("companies", "id, name, canonical_domain, industry, employee_count")
      .eq("id", opportunity.company_id)
      .maybeSingle(),
    "the company",
  );
  if (!company) return { ok: true, result: { skipped: "the opportunity's company no longer exists" } };
  const co = company as { id: string; name: string; canonical_domain: string | null; industry: string | null; employee_count: number | null };

  const { data: scoreRow } = await must<any>(
    scope
      .select("opportunity_scores", `score, ${SCORE_DIMENSIONS.map(([column]) => column).join(", ")}`)
      .eq("opportunity_id", opportunityId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "the score",
  );
  const scoreData = (scoreRow ?? null) as Record<string, number | null> | null;
  const score = scoreData ? (scoreData.score ?? null) : null;
  /* The score taken apart for the rep: strongest, weakest, not measured. */
  const reasons = scoreData
    ? scoreReasons(SCORE_DIMENSIONS.map(([column, label]) => ({ label, value: typeof scoreData[column] === "number" ? scoreData[column] : null })))
    : null;

  /* The newest live signal at the company: the same "why now" the list shows
     (PERF-103 in `apps/web/lib/data/opportunities.ts`). Its date goes to HubSpot. */
  const { data: triggerRow } = await must<any>(
    scope
      .select("company_triggers", "event_date")
      .eq("company_id", co.id)
      .is("deleted_at", null)
      .order("event_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "the company’s news",
  );
  const evidenceDate = triggerRow ? isoDay((triggerRow as { event_date: string | null }).event_date) : null;

  const primary = await loadPrimaryPerson(scope, opportunity.primary_person_id);
  const contact = primary ? await loadContact(scope, primary.id) : null;
  /* CRM-106: someone who bounced, opted out or is on the do-not-contact
     list is not copied into another system. The deal and company still go. */
  const person = contact?.suppressed ? null : primary;
  const email = contact?.email ?? null;

  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://app.huntloop.example";
  const evidenceUrl = `${site}/${slug}/opportunities/${opportunityId}`;

  try {
    await ensureDealProperties(token);

    const companyResult = await upsertCompany(token, {
      name: co.name, domain: co.canonical_domain, industry: co.industry, employeeCount: co.employee_count,
      knownId: await mappedId(scope, "company", co.id),
    });
    await linkExternal(scope, "company", co.id, companyResult.id);

    let contactHubspotId: string | null = null;
    if (person) {
      const contactResult = await upsertContact(token, {
        email, firstName: person.first_name, lastName: person.last_name, title: person.title,
        knownId: await mappedId(scope, "person", person.id),
      });
      contactHubspotId = contactResult.id;
      await linkExternal(scope, "person", person.id, contactHubspotId);
      await associate(token, "contacts", contactHubspotId, "companies", companyResult.id);
    }

    const dealInput = {
      name: `${co.name}: Huntloop opportunity`,
      score,
      whyNow: opportunity.why_now ?? "Not yet researched.",
      evidenceUrl,
      evidenceDate,
      scoreReasons: reasons,
    };

    const knownDeal = await mappedId(scope, "opportunity", opportunityId);

    let dealId: string | null = null;
    let created = false;
    if (knownDeal) {
      try {
        await updateDealHuntloopFields(token, knownDeal, dealInput);
        dealId = knownDeal;
      } catch (e) {
        /* CRM-003: deleted in HubSpot, or a different portal is connected
           now. The mapping is stale; forget it and create a new deal. */
        if (!isNotFound(e)) throw e;
        await unlinkExternal(scope, "opportunity", opportunityId);
      }
    }
    if (!dealId) {
      /* CRM-101: a push whose response timed out after HubSpot made the
         deal, or whose mapping write failed, left a deal with no mapping.
         Its Huntloop link finds it, so the retry adopts it. */
      const adopted = await findDealByEvidenceUrl(token, evidenceUrl);
      if (adopted) {
        await updateDealHuntloopFields(token, adopted, dealInput);
        dealId = adopted;
      } else {
        dealId = (await createDeal(token, dealInput)).id;
        created = true;
      }
      await linkExternal(scope, "opportunity", opportunityId, dealId);
    }
    /* CRM-001: on both branches. The v4 default-association PUT is
       idempotent, so a retry after a failed association repairs it. */
    await associate(token, "deals", dealId, "companies", companyResult.id);
    if (contactHubspotId) await associate(token, "deals", dealId, "contacts", contactHubspotId);

    /* Read back the stage HubSpot has it in, and record it as evidence — see
       the file header for why this is a record, not a status overwrite. */
    const stage = await getDealStage(token, dealId);
    if (stage) await recordDealStage(scope, opportunityId, dealId, hubId, stage);

    await trySave(
      scope.update("hubspot_connections", { last_synced_at: new Date().toISOString(), last_sync_error: null }),
      "when HubSpot was last updated",
    );

    return {
      ok: true,
      result: { hubspotDealId: dealId, dealCreated: created, hubspotCompanyId: companyResult.id, stage: stage?.stageId ?? null },
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await trySave(scope.update("hubspot_connections", { last_sync_error: message.slice(0, 1000) }), "HubSpot’s error");

    if (e instanceof CrmError && !e.retryable) {
      /* A rejected token will not fix itself on a retry, same reasoning
         `enrich_company` applies to a wrong Apollo key. */
      return { ok: false, permanent: true, error: `sync_hubspot: ${message}` };
    }
    return { ok: false, error: `sync_hubspot: ${message}` };
  }
}

/**
 * HubSpot's stage for a deal, as one evidence row on the opportunity. Shared
 * with the daily read-back (CRM-104); the upsert key keeps one row per deal.
 */
export async function recordDealStage(
  scope: OrgScope,
  opportunityId: string,
  dealId: string,
  hubId: string | null,
  stage: CrmDealStage,
): Promise<void> {
  const { error } = await scope.upsert(
    "evidence",
    {
      subject_type: "opportunity",
      subject_id: opportunityId,
      /* The label when the portal gave us one, the raw id when it did
         not. Never both, and never the id dressed up as a name: "stage
         a1b2c3-4" is a sentence that looks like information and is not. */
      claim: `HubSpot reports this deal is in stage "${stage.stageLabel ?? stage.stageId}"${stage.isClosed ? (stage.isWon ? " (closed won)" : " (closed lost)") : ""}.`,
      kind: "fact",
      confidence: "high",
      reliability: "provider_attested",
      source_url: hubId ? `https://app.hubspot.com/contacts/${hubId}/deal/${dealId}` : null,
      observed_at: new Date().toISOString(),
      field: "hubspot_stage",
    },
    { onConflict: "org_id,subject_type,subject_id,field,live_source_key", ignoreDuplicates: false },
  );
  if (error) throw new CrmError(`evidence write failed: ${error.message}`, { reason: "failed", retryable: true });
}

interface PrimaryPerson {
  id: string;
  first_name: string | null;
  last_name: string | null;
  title: string | null;
}

/**
 * Pulled out as its own `const`-returning function rather than a mutable
 * `let` reassigned inline. Both are correct; this one is what a `let`
 * narrowed across an `await` and a later `try` block would not reliably give
 * the compiler — a `const` a caller receives from a function call stays
 * narrowed at every use, which is the actual property being relied on below.
 */
async function loadPrimaryPerson(scope: OrgScope, personId: string | null): Promise<PrimaryPerson | null> {
  if (!personId) return null;
  const { data } = await must<any>(
    scope
      .select("people", "id, first_name, last_name, title")
      .eq("id", personId)
      .maybeSingle(),
    "the person",
  );
  return (data as PrimaryPerson | null) ?? null;
}

/**
 * The address to push, or none (CRM-005). Never a provider placeholder or a
 * known-bad address — HubSpot searches contacts by email, and pushing
 * `email_not_unlocked@domain.com` matched and overwrote someone else's
 * contact. A verified address is preferred over an unverified one.
 */
async function loadContact(scope: OrgScope, personId: string): Promise<{ email: string | null; suppressed: boolean }> {
  const { data: points } = await must<any>(
    scope
      .select("contact_points", "value, verification_status")
      .eq("person_id", personId)
      .eq("kind", "email")
      .limit(20),
    "the person’s addresses",
  );
  const rows = (Array.isArray(points) ? points : []) as { value: string; verification_status: string | null }[];
  /* CRM-106: any real address of theirs on the suppression list (the
     address or its domain, as `can_contact` decides) keeps the person out. */
  for (const p of rows) {
    if (isPlaceholderEmail(p.value)) continue;
    const { data, error } = await scope.rpc("can_contact", { p_org: scope.orgId, p_email: String(p.value) });
    if (error) throw new CrmError(`suppression check failed: ${error.message}`, { reason: "failed", retryable: true });
    const row = (Array.isArray(data) ? data[0] : data) as { reason?: string } | null | undefined;
    if (row?.reason === "suppressed") return { email: null, suppressed: true };
  }
  const sendable = rows.filter((p) => isSendableEmail(p.value, p.verification_status));
  const best = sendable.find((p) => isVerifiedEmail(p.verification_status)) ?? sendable[0];
  return { email: best ? String(best.value) : null, suppressed: false };
}

/** The HubSpot id this entity was last pushed as. A failed read throws (retryable). */
async function mappedId(scope: OrgScope, entityType: string, entityId: string): Promise<string | null> {
  const { data, error } = await scope
    .select("external_ids", "provider_id")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("provider", PROVIDER)
    .order("last_seen_at", { ascending: false })
    .limit(1);
  if (error) throw new CrmError(`external_ids read failed: ${error.message}`, { reason: "failed", retryable: true });
  const row = (Array.isArray(data) ? data[0] : null) as { provider_id: string } | null;
  return row ? String(row.provider_id) : null;
}

async function unlinkExternal(scope: OrgScope, entityType: string, entityId: string): Promise<void> {
  const { error } = await scope
    .delete("external_ids")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("provider", PROVIDER);
  if (error) throw new CrmError(`external_ids delete failed: ${error.message}`, { reason: "failed", retryable: true });
}

/**
 * Record the mapping, replacing any older one for the same entity. A failed
 * write throws before any further remote call (CRM-001): carrying on would
 * let the retry create a second deal.
 */
async function linkExternal(scope: OrgScope, entityType: string, entityId: string, providerId: string): Promise<void> {
  const { error } = await scope.upsert(
    "external_ids",
    { entity_type: entityType, entity_id: entityId, provider: PROVIDER, provider_id: providerId, last_seen_at: new Date().toISOString() },
    { onConflict: "org_id,provider,entity_type,provider_id" },
  );
  if (error) throw new CrmError(`external_ids write failed: ${error.message}`, { reason: "failed", retryable: true });
  const { error: staleError } = await scope
    .delete("external_ids")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("provider", PROVIDER)
    .neq("provider_id", providerId);
  if (staleError) throw new CrmError(`external_ids cleanup failed: ${staleError.message}`, { reason: "failed", retryable: true });
}

/** A timestamp as the YYYY-MM-DD a HubSpot date property takes, or null. */
export function isoDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}
