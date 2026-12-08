"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseRevealResult, type RevealResult } from "@huntloop/db/consent";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { parseForm } from "../../../../../lib/validation";
import { hasConsentSchema } from "../../../../../lib/data/consent";

/**
 * Reveal Work Email (0105). `reveal_work_email` runs the free half of the
 * waterfall in SQL as the signed-in member: this workspace's own data, then
 * a Huntloop member who chose to share a verified address with this audience,
 * plus the company's own published channels as alternatives. Otherwise it
 * records one pending request, which the engine fills from the company's own
 * site or a licensed provider within the workspace's quota and budget.
 * Members only: a viewer cannot cause spend.
 */
const revealSchema = z.object({ personId: z.string().uuid() });

export async function revealWorkEmailAction(org: string, input: unknown): Promise<ActionResult<RevealResult>> {
  const parsed = parseForm(revealSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(org, "revealWorkEmail", async ({ db, orgId }) => {
    if (!(await hasConsentSchema(db))) return fail("Reveal switches on once the latest database update is applied.");
    const { data, error } = await db.rpc("reveal_work_email", { p_org: orgId, p_person: parsed.value.personId });
    if (error) return fail(error.code === "P0002" ? "That contact no longer exists." : "The address could not be looked up. Try again.");
    const result = parseRevealResult(data);
    revalidatePath(`/${org}/contacts/${parsed.value.personId}`);
    const message =
      result.outcome === "workspace" || result.outcome === "member"
        ? undefined
        : result.outcome === "pending"
          ? result.alreadyRequested
            ? "Already being looked up. The address appears here when it is found."
            : "Looking it up: first the company's own site, then a licensed provider if your plan allows. The address appears here when it is found."
          : result.outcome === "limited"
            ? "You have reached today's reveal limit."
            : result.outcome === "refused"
              ? "Contacts from Exchange introductions are shared there, not looked up."
              : "No address could be found for this person.";
    return ok(result, message);
  });
}
