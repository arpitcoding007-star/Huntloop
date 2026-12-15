"use server";

import { revalidatePath } from "next/cache";
import { fail, mutate, ok, type ActionResult } from "../../../../lib/data/org";
import { engineReadiness } from "../../../../lib/data/engine";
import { checkQuota, quotaMessage } from "../../../../lib/data/usage";
import { readWaiting } from "../../../../lib/data/waiting";
import { parseForm, pickedCompaniesSchema, readCompaniesSchema } from "../../../../lib/validation";
import { enrollOpportunitiesAction } from "../opportunities/actions";

/**
 * Turns companies from the sorted list into opportunities, with no AI: the
 * reason is the fit a person can check, and the priority is Watch, because
 * nothing here says why now. Optionally straight into a campaign.
 *
 * Only companies still on this project's list are taken, so a stale page or a
 * made-up id adds nothing.
 */
export async function addCompaniesAction(
  org: string,
  input: { companyIds: string[]; campaignId: string | null },
): Promise<ActionResult<{ added: number }>> {
  const parsed = parseForm(pickedCompaniesSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const { companyIds, campaignId } = parsed.value;

  const added = await mutate(org, "addCompanies", async ({ db, orgId }): Promise<ActionResult<string[]>> => {
    const waiting = await readWaiting(db, orgId);
    if (!waiting.icpId) return fail("There is no customer profile in this project yet. Create one first.");
    const wanted = new Set(companyIds);
    const picked = waiting.companies.filter((c) => wanted.has(c.id));
    if (!picked.length) return fail("Those companies are no longer on the list. Reload the page.");

    /* The plan's allowance, against the rows as well as the counter: a session
       may not raise the counter (0047), so what it added is counted directly. */
    const quota = await checkQuota(db, orgId, "opportunities");
    if (quota.limit !== null) {
      const now = new Date();
      const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
      const { count, error } = await db
        .from("opportunities")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .gte("created_at", month);
      const used = Math.max(quota.used, error ? 0 : (count ?? 0));
      if (used + picked.length > quota.limit) return fail(quotaMessage("opportunities", { ...quota, used }));
    }

    const { data, error } = await db
      .from("opportunities")
      .upsert(
        picked.map((c) => ({
          org_id: orgId,
          company_id: c.id,
          icp_id: waiting.icpId,
          priority: "watch",
          priority_reason: `${c.why} Added from the list; nobody has researched it yet.`,
          discovered_via: "list",
        })),
        { onConflict: "org_id,company_id,icp_id", ignoreDuplicates: true },
      )
      .select("id");
    if (error) return fail(`Those companies could not be added: ${error.message}`);
    revalidatePath(`/${org}/matches`);
    revalidatePath(`/${org}/opportunities`);
    return ok((data ?? []).map((r) => String(r.id)));
  });
  if (!added.ok) return added;

  const n = added.data.length;
  const said = `Added ${n} ${n === 1 ? "company" : "companies"} to Opportunities.`;
  if (!campaignId || !n) return ok({ added: n }, said);
  const enrolled = await enrollOpportunitiesAction(org, campaignId, added.data);
  return enrolled.ok
    ? ok({ added: n }, `${said} ${enrolled.message ?? ""}`.trim())
    : fail(`${said} They were not put in the campaign: ${enrolled.error}`);
}

/** Has these companies read now, whatever the depth. The person has seen the cost. */
export async function readCompaniesAction(org: string, input: { companyIds: string[] }): Promise<ActionResult<{ asked: number }>> {
  const parsed = parseForm(readCompaniesSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);

  return mutate(org, "readCompanies", async ({ db, orgId }) => {
    if (!(await engineReadiness(db, orgId)).driven) {
      return fail("Nothing is running the engine for this workspace yet, so they would never be read.");
    }
    const quota = await checkQuota(db, orgId, "ai_runs");
    if (!quota.allowed) return fail(quotaMessage("ai_runs", quota));
    const { data, error } = await db
      .from("companies")
      .update({ research_asked_at: new Date().toISOString() })
      .eq("org_id", orgId)
      .in("id", parsed.value.companyIds)
      .neq("origin", "exchange")
      .is("deleted_at", null)
      .select("id");
    if (error) return fail(`They could not be queued: ${error.message}`);
    const asked = (data ?? []).length;
    revalidatePath(`/${org}/matches`);
    return ok({ asked }, `${asked} ${asked === 1 ? "company" : "companies"} queued. Each appears above once Huntloop has read and judged it.`);
  });
}
