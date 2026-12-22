"use server";

import { revalidatePath } from "next/cache";
import { research } from "../../../../../lib/ai/research";
import { canSpend, currentViewer } from "../../../../../lib/data/membership";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { parseForm, parseInput, productSchema, urlInputSchema, uuidSchema } from "../../../../../lib/validation";
import { projectForWriteFor } from "../../../../../lib/data/projects";
import { suggestionsFromSite } from "@huntloop/db/brief";

/**
 * Product writes — master context §8.
 *
 * One action for create and update, because the form is the same form and the
 * only difference is whether an id came with it. Splitting them would
 * duplicate the parse, the org resolution and the revalidate for no gain.
 *
 * `revalidatePath` rather than a client-side refetch: the ICP screen reads the
 * product's description, the analyze screen judges against it, and a stale
 * cached render of either would show the user a judgement made against the
 * product they just replaced.
 */

export interface ProductDraft {
  name: string;
  website: string;
  description: string;
  valueProps: string[];
  proofPoints: string[];
  audience: string;
  positioning: string;
  /** "unconfigured" when no model key is set: a worked example, labelled. */
  source: "live" | "unconfigured";
}

/**
 * Draft a new product from its website — onboarding's `research_company`
 * step, reused (§10.2). Returns a draft for the form; it saves nothing, so the
 * person reads it before anything downstream is judged against it.
 *
 * Metered, rate-limited and budget-checked exactly as onboarding is, because
 * it is the same call. `unknown` findings are left out: a sentence about what
 * the site did not establish is not a description of the product.
 */
export async function draftProductFromWebsiteAction(
  org: string,
  url: string,
): Promise<ActionResult<ProductDraft>> {
  const target = parseInput(urlInputSchema, url, "address");
  if (!target.ok) return fail(target.error);
  if (!canSpend(await currentViewer(org))) return fail("Your role is read-only, so it cannot run research.");

  const outcome = await research(org, target.value, { ownSite: true });
  if (!outcome.ok) return fail(outcome.error);

  const u = outcome.result.understanding;
  /* The project brief's own mapping, so the two forms read a site alike. */
  const site = suggestionsFromSite([...u.findings, ...(u.offer ?? [])]);
  const lines = (text: string | undefined) => (text ? text.split("\n").filter(Boolean) : []);
  return ok(
    {
      name: u.companyName,
      website: u.url,
      description: site.sells?.value ?? "",
      valueProps: lines(site.value?.value),
      proofPoints: lines(site.proof?.value),
      audience: site.audience?.value ?? "",
      positioning: site.positioning?.value ?? "",
      source: outcome.result.source,
    },
    outcome.result.source === "live"
      ? "Drafted from the website. Check it, then create the product."
      : "AI isn’t switched on yet, so this is a worked example. Replace it before saving.",
  );
}

export interface ProductInput {
  id?: string;
  name: string;
  website: string;
  description: string;
  valueProps: string[];
  proofPoints: string[];
  audience?: string;
  positioning?: string;
  aiNotes?: string;
}

export async function saveProductAction(
  org: string,
  input: ProductInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(productSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const value = parsed.value;

  return mutate(org, "saveProduct", async ({ db, orgId }) => {
    const row = {
      org_id: orgId,
      name: value.name,
      // Empty string and "not set" are different things in a nullable column,
      // and a `''` website would render as a link to nowhere.
      website: value.website || null,
      description: value.description || null,
      value_props: value.valueProps,
      proof_points: value.proofPoints,
    };
    /* The profile (0091), sent only when the form had it. */
    const profile =
      value.audience !== undefined || value.positioning !== undefined || value.aiNotes !== undefined
        ? { audience: value.audience || null, positioning: value.positioning || null, ai_notes: value.aiNotes || null }
        : {};
    const missingColumn = (e: { code?: string } | null) => e?.code === "42703" || e?.code === "PGRST204";

    if (value.id) {
      const update = (values: Record<string, unknown>) =>
        db.from("products").update(values).eq("id", value.id!).eq("org_id", orgId).is("deleted_at", null).select("id");
      let { data: saved, error } = await update({ ...row, ...profile });
      /* Before 0091: save the product, and say the profile waits. */
      if (missingColumn(error)) ({ data: saved, error } = await update(row));
      if (error) return fail(`That product could not be saved: ${error.message}`);
      if (!saved?.length) return fail("That product no longer exists.");

      revalidatePath(`/${org}`, "layout");
      return ok({ id: value.id }, "Product saved.");
    }

    const inProject = await projectForWriteFor(db, orgId);
    const insert = (values: Record<string, unknown>) => db.from("products").insert(values).select("id").single();
    let { data, error } = await insert({ ...row, ...profile, ...inProject });
    if (missingColumn(error)) ({ data, error } = await insert({ ...row, ...inProject }));
    if (error || !data) return fail(`That product could not be created: ${error?.message ?? "no row came back"}`);

    revalidatePath(`/${org}`, "layout");
    return ok({ id: String(data.id) }, "Product created.");
  });
}

/**
 * Soft delete.
 *
 * `deleted_at`, not `delete from`: `icps.product_id` references this row, and
 * an ICP whose product vanished should still be readable — it was built
 * against something, and erasing what that was makes its criteria unreadable.
 */
export async function deleteProductAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  return mutate(org, "deleteProduct", async ({ db, orgId }) => {
    const ref = uuidSchema.safeParse(id);
    if (!ref.success) return fail("That product reference isn't valid.");
    const { data: removed, error } = await db
      .from("products")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", ref.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .select("id");
    if (error) return fail(`That product could not be removed: ${error.message}`);
    if (!removed?.length) return fail("That product no longer exists.");

    revalidatePath(`/${org}`, "layout");
    return ok(undefined, "Product removed.");
  });
}
