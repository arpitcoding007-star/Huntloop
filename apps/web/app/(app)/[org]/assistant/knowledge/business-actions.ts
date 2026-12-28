"use server";

import { revalidatePath } from "next/cache";
import { MAX_BUSINESS_PRODUCTS, productKey, type BusinessProduct } from "@huntloop/db/business";
import { changeBusiness } from "../../../../../lib/data/business";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { projectIdForOrg } from "../../../../../lib/data/projects";
import { businessProductSchema, parseForm } from "../../../../../lib/validation";

/**
 * Corrections to the list of products and services. The website was read by a
 * model, so a person can fix, add or remove any of them, and a new reading of
 * the site leaves what they decided alone.
 */

const GONE = "Connect your website first.";
const notSaved = (r: { reason: string; error?: string }) =>
  fail(r.reason === "gone" ? GONE : r.error ? `That could not be saved: ${r.error}` : "Someone else changed the list at the same moment. Try again.");

export async function saveBusinessProductAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(businessProductSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const v = parsed.value;

  return mutate(org, "saveBusinessProduct", async ({ db, orgId }) => {
    let problem: string | null = null;
    const saved = await changeBusiness(db, orgId, await projectIdForOrg(db, orgId), ({ business }) => {
      if (!business) {
        problem = "The products are still being read. Try again in a minute.";
        return null;
      }
      const before = v.id ? business.products.find((p) => p.id === v.id) : undefined;
      if (v.id && !before) {
        problem = "That product is no longer on the list.";
        return null;
      }
      const id = before?.id ?? productKey(v.name);
      if (!id) {
        problem = "Give it a name with letters or numbers.";
        return null;
      }
      if (!before && business.products.some((p) => p.id === id)) {
        problem = `${v.name} is already on the list.`;
        return null;
      }
      if (!before && business.products.length >= MAX_BUSINESS_PRODUCTS) {
        problem = `The list holds ${MAX_BUSINESS_PRODUCTS} products. Remove one first.`;
        return null;
      }
      const old = before?.details ?? null;
      const price = v.price === (old?.price?.text ?? "") ? (old?.price ?? null) : v.price ? { text: v.price, quote: "" } : null;
      const next: BusinessProduct = {
        id,
        name: v.name,
        kind: before?.kind ?? "product",
        category: v.category || "Other",
        oneLine: v.oneLine,
        pages: before?.pages ?? [],
        outdated: false,
        tries: before?.tries ?? 0,
        edited: true,
        details: {
          fits: null,
          problem: null,
          features: [],
          useCases: [],
          availability: null,
          goodToKnow: [],
          ...old,
          about: v.about || v.oneLine,
          howItWorks: v.howItWorks || null,
          different: v.different || null,
          customers: v.customers || null,
          price,
        },
      };
      return {
        business: {
          ...business,
          products: before ? business.products.map((p) => (p.id === id ? next : p)) : [...business.products, next],
          removed: business.removed.filter((r) => r !== id),
        },
      };
    });
    if (problem) return fail(problem);
    if (!saved.ok) return notSaved(saved);
    revalidatePath(`/${org}`, "layout");
    return ok(undefined, "Saved. Scoring, drafts and the assistant use it from the next run.");
  });
}

export async function removeBusinessProductAction(org: string, id: string): Promise<ActionResult<undefined>> {
  const key = productKey(String(id).slice(0, 200));
  return mutate(org, "removeBusinessProduct", async ({ db, orgId }) => {
    const saved = await changeBusiness(db, orgId, await projectIdForOrg(db, orgId), ({ business }) =>
      business?.products.some((p) => p.id === key)
        ? { business: { ...business, products: business.products.filter((p) => p.id !== key), removed: [...new Set([...business.removed, key])].slice(-100) } }
        : null,
    );
    if (!saved.ok && saved.reason !== "stopped") return notSaved(saved);
    revalidatePath(`/${org}`, "layout");
    return ok(undefined);
  });
}
