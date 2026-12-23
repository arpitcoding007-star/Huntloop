/**
 * "Already in your CRM": asked once, before the first cold email.
 *
 * A cold first email to a paying customer, or to a company a colleague is
 * already in a deal with, is the mistake a CRM exists to prevent. When
 * HubSpot is connected, the engine asks it before drafting the opening. A
 * customer or somebody else's open deal holds the enrollment for a person,
 * with the reason on it; being merely known, or a lost deal, does not.
 *
 * ── How a person overrides it ────────────────────────────────────────────
 *
 * Resume, on the campaign screen. What HubSpot said is stored as evidence on
 * the opportunity, dated; an enrollment older than that evidence has already
 * been held once, so resuming it is an answer and it is not asked again. For
 * that to be true of every enrollment, a hold covers all of the opportunity's
 * waiting enrollments, not only the one that happened to come up first.
 */
import { mustSave, trySave } from "@huntloop/db/read";
import { CrmError, companyStanding, getHubId, type CrmStanding } from "@huntloop/crm";
import { decryptSecret } from "@huntloop/db";
import { CAMPAIGN_NOT_RUNNING } from "./enrollment-reasons.ts";
import type { OrgScope } from "./scope.ts";

export const CRM_STANDING_FIELD = "hubspot_standing";

const SAID = {
  customer: "HubSpot already has this company as a customer.",
  open_deal: "HubSpot already has an open deal with this company, not created by Huntloop.",
} as const;

export type StandingCheck =
  | { state: "clear" }
  /** HubSpot could not answer just now. The opening waits rather than guessing. */
  | { state: "later" }
  | { state: "held"; reason: string };

export async function checkCrmStanding(
  scope: OrgScope,
  input: { enrolledAt: string | null; opportunityId: string; companyId: string },
): Promise<StandingCheck> {
  const { data: connection, error } = await scope
    .select("hubspot_connections", "access_token, hub_id, is_enabled")
    .maybeSingle();
  if (error) return { state: "later" };
  const conn = connection as { access_token: string; hub_id: string | null; is_enabled: boolean } | null;
  if (!conn?.is_enabled) return { state: "clear" };

  const { data: asked, error: askedError } = await scope
    .select("evidence", "observed_at")
    .eq("subject_type", "opportunity")
    .eq("subject_id", input.opportunityId)
    .eq("field", CRM_STANDING_FIELD)
    .is("deleted_at", null)
    .order("observed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (askedError) return { state: "later" };
  const askedAt = Date.parse(String((asked as { observed_at?: string } | null)?.observed_at ?? ""));
  if (Number.isFinite(askedAt) && askedAt >= Date.parse(String(input.enrolledAt ?? ""))) return { state: "clear" };

  const { data: company, error: companyError } = await scope
    .select("companies", "canonical_domain")
    .eq("id", input.companyId)
    .maybeSingle();
  /* "No website" and "not read" are different: the second is asked again. */
  if (companyError) return { state: "later" };
  const domain = (company as { canonical_domain?: string | null } | null)?.canonical_domain;
  if (!domain) return { state: "clear" };

  let found: CrmStanding | null;
  let hubId = conn.hub_id;
  try {
    const token = decryptSecret(String(conn.access_token));
    found = await companyStanding(token, domain);
    if (found && !hubId) hubId = await getHubId(token);
  } catch (e) {
    if (e instanceof CrmError && e.retryable) return { state: "later" };
    /* A revoked token or an unreadable key is fixed by a person, on the
       connection. Until then it is said there, and outreach goes on as it
       does with no CRM connected: a broken integration must not stop mail. */
    await trySave(
      scope.update("hubspot_connections", { last_sync_error: (e instanceof Error ? e.message : String(e)).slice(0, 1000) }),
      "the CRM’s error",
    );
    return { state: "clear" };
  }
  if (!found || found.standing === "known") return { state: "clear" };

  const said = SAID[found.standing];
  const reason = `${said} Nothing was sent. Resume to write to them anyway, or stop.`;
  const hold = { status: "parked", parked_reason: reason, next_action_at: null };
  /* The hold before the record of it. The record is what makes the next run
     answer "already asked, go ahead", so saved first, a hold that then failed
     sent the email it was there to stop. */
  await mustSave(
    scope.update("enrollments", hold).eq("opportunity_id", input.opportunityId).in("status", ["active", "paused"]).is("deleted_at", null),
    "the hold on this sequence",
  );
  await mustSave(
    scope
      .update("enrollments", hold)
      .eq("opportunity_id", input.opportunityId)
      .eq("status", "parked")
      .eq("parked_reason", CAMPAIGN_NOT_RUNNING)
      .is("deleted_at", null),
    "the hold on this sequence",
  );
  await trySave(
    scope.upsert(
      "evidence",
      {
        subject_type: "opportunity",
        subject_id: input.opportunityId,
        claim: said,
        kind: "fact",
        confidence: "high",
        reliability: "provider_attested",
        source_url: hubId ? `https://app.hubspot.com/contacts/${hubId}/company/${found.companyId}` : null,
        observed_at: new Date().toISOString(),
        field: CRM_STANDING_FIELD,
      },
      { onConflict: "org_id,subject_type,subject_id,field,live_source_key", ignoreDuplicates: false },
    ),
    "what the CRM said",
  );
  /* Unrecorded, Resume asks the CRM once more and holds again. */
  return { state: "held", reason };
}
