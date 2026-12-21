/**
 * `refresh_person_reason`: keep "why this person" true as evidence arrives.
 *
 * `rank_contacts` usually runs once per opportunity, often before research has
 * landed, so the sentence it saves can miss the press release that names the
 * contact, or go on citing a claim that has since been replaced. Whatever adds
 * a claim that could name someone queues this.
 *
 * It rewrites one sentence and nothing else: the contact stays who they are,
 * no score is added, and nothing is looked up or paid for. Choosing someone
 * else because of a news item is a different decision, and not this job's.
 * A contact a person chose is left alone, as `rank_contacts` leaves it.
 */
import { rankContacts } from "@huntloop/db/contact";
import { EXCHANGE_ORIGIN } from "../firewall.ts";
import { enqueue } from "../queue.ts";
import type { JobContext, JobOutcome } from "../registry.ts";
import { loadEvidence, loadPeople, loadPersonas } from "./rank-contacts.ts";

/** One company has an opportunity per profile it fits; a handful, never this many. */
const MAX_OPPORTUNITIES = 50;

/** Queue it for a company. Ten articles in one tick are one refresh. */
export async function queuePersonReason(orgId: string, companyId: string): Promise<void> {
  await enqueue({
    orgId,
    name: "refresh_person_reason",
    payload: { companyId },
    idempotencyKey: `person-reason:${companyId}`,
  });
}

export async function refreshPersonReason(ctx: JobContext): Promise<JobOutcome> {
  const { scope, payload } = ctx;
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    return { ok: false, permanent: true, error: "refresh_person_reason: no companyId in payload." };
  }

  const { data, error } = await scope
    .select("opportunities", "id, icp_id, primary_person_id, why_this_person")
    .eq("company_id", companyId)
    .eq("contact_selected_by", "system")
    .neq("origin", EXCHANGE_ORIGIN)
    .not("primary_person_id", "is", null)
    .is("deleted_at", null)
    .limit(MAX_OPPORTUNITIES);
  if (error) return { ok: false, error: `refresh_person_reason: ${error.message}` };

  const opportunities = (data ?? []) as Array<{
    id: string;
    icp_id: string | null;
    primary_person_id: string;
    why_this_person: string | null;
  }>;
  if (!opportunities.length) return { ok: true, result: { skipped: "no contact chosen at this company" } };

  const people = await loadPeople(scope, companyId);
  let updated = 0;
  for (const opportunity of opportunities) {
    const person = people.find((p) => p.id === opportunity.primary_person_id);
    if (!person) continue;

    const evidence = await loadEvidence(scope, opportunity.id, companyId);
    if (!evidence.ok) return { ok: false, error: `refresh_person_reason: ${evidence.error}` };
    const personas = await loadPersonas(scope, opportunity.icp_id);

    /* Everyone, not only the contact: a namesake at the company means neither is cited. */
    const reason = rankContacts(people.map((p) => p.subject), personas, ctx.now, evidence.claims)
      .find((r) => r.subject === person.subject)?.fit.reason;
    if (!reason || reason === opportunity.why_this_person) continue;

    /* Still the same contact, or the sentence would describe somebody else. */
    const { error: writeError } = await scope
      .update("opportunities", { why_this_person: reason })
      .eq("id", opportunity.id)
      .eq("primary_person_id", person.id)
      .eq("contact_selected_by", "system");
    if (writeError) return { ok: false, error: `refresh_person_reason: ${writeError.message}` };
    updated++;
  }
  return { ok: true, result: { checked: opportunities.length, updated } };
}
