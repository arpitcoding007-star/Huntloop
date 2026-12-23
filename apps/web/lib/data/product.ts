import { must } from "@huntloop/db";
import "server-only";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";
import { projectMatchFor } from "./projects";

/**
 * The product Huntloop is hunting for — master context §8.
 *
 * §8 is upstream of everything: the ICP is defined against a product, sources
 * are recommended from the ICP, and every qualification judgement asks "would
 * this company buy *this*". So an org with no product row is a real and
 * expected state, not an error, and the screen says what is missing rather
 * than rendering an empty form with no explanation.
 *
 * `value_props` and `proof_points` are jsonb arrays of strings. As with
 * `icp.ts`, the shape is a contract this file defines and reads defensively:
 * a row written by an older onboarding step degrades to an empty list rather
 * than throwing on a page render.
 */

export interface Product {
  id: string;
  name: string;
  website: string | null;
  description: string | null;
  valueProps: string[];
  proofPoints: string[];
  /** Who it is for, in the user's words (0091). */
  audience: string | null;
  /** How it is positioned against the alternatives (0091). */
  positioning: string | null;
  /** Standing notes for the AI, read only for work about this product (0091). */
  aiNotes: string | null;
  updatedAt: string | null;
}

/** Every product for the org, newest first. Most orgs have exactly one. */
export async function listProducts(orgSlug: string): Promise<Loaded<Product[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listProducts");

      const inProject = await projectMatchFor(db, orgId);
      const read = (columns: string) =>
        db
          .from("products")
          .select(columns)
          .eq("org_id", orgId)
          .match(inProject)
          .is("deleted_at", null)
          .order("created_at", { ascending: true });
      const base = "id, name, website, description, value_props, proof_points, updated_at";
      let { data, error } = await read(`${base}, audience, positioning, ai_notes`);
      /* Before 0091 there is no profile: read the product without it. */
      if (error?.code === "42703" || error?.code === "PGRST204") ({ data, error } = await read(base));

      if (error) throw new Error(`listProducts: ${error.message}`);
      return (data ?? []).map(mapProduct);
    },
    () => [DEMO],
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any --
   Supabase row types are generated from a live project's schema; see the same
   note in icp.ts. Confined to the mapper so the rest of the file is checked. */
function mapProduct(row: any): Product {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    website: row.website ?? null,
    description: row.description ?? null,
    valueProps: strings(row.value_props),
    proofPoints: strings(row.proof_points),
    audience: row.audience ?? null,
    positioning: row.positioning ?? null,
    aiNotes: row.ai_notes ?? null,
    updatedAt: row.updated_at ?? null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}

/**
 * The demo product.
 *
 * Matches what onboarding pre-fills, so a deployment with no database shows
 * the same product the ICP screen judges against rather than a second,
 * differently-worded one. The org layout's banner already says this is demo
 * data; the screen renders `DemoFigures` too when it is not reading live rows.
 */
const DEMO: Product = {
  id: "demo-product",
  name: "Huntloop",
  website: "https://huntloop.example",
  description:
    "Finds companies with a problem you solve, proves it with evidence, and says why now.",
  valueProps: ["Evidence before pitch", "Why-now on every opportunity"],
  proofPoints: [],
  audience: "Founders and sales leads at B2B companies with 10 to 200 people.",
  positioning: "Evidence first, unlike list tools that sell volume.",
  aiNotes: null,
  updatedAt: null,
};

/** What a product card says beyond the product itself (§10.2). */
export interface ProductStats {
  /** Customer profiles bound to the product — who it is for. */
  profiles: string[];
  /** Open opportunities found through those profiles. */
  open: number;
}

const OPEN_LIMIT = 10_000;

/**
 * Per product: the profiles bound to it and how many open opportunities came
 * through them. Products link to opportunities only through `icps.product_id`
 * (P5), so an opportunity scored against an unbound profile counts for none.
 * Read-only and allowed to fail to empty: the cards lose their counts, never
 * the product list.
 */
export async function getProductStats(orgSlug: string): Promise<Loaded<Record<string, ProductStats>>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getProductStats");
      const { data: icps } = await must(
        db
          .from("icps")
          .select("id, name, product_id")
          .eq("org_id", orgId)
          .match(await projectMatchFor(db, orgId))
          .not("product_id", "is", null)
          .is("deleted_at", null),
        "your customer profile",
      );
      const out: Record<string, ProductStats> = {};
      const productOf = new Map<string, string>();
      for (const icp of (icps ?? []) as { id: string; name: string; product_id: string }[]) {
        const stats = (out[icp.product_id] ??= { profiles: [], open: 0 });
        stats.profiles.push(icp.name);
        productOf.set(String(icp.id), icp.product_id);
      }
      if (productOf.size === 0) return out;

      const { data: opps } = await must(
        db
          .from("opportunities")
          .select("icp_id")
          .eq("org_id", orgId)
          .in("icp_id", [...productOf.keys()])
          .not("status", "in", "(won,lost,archived)")
          .is("deleted_at", null)
          .limit(OPEN_LIMIT),
        "your opportunities",
      );
      for (const o of (opps ?? []) as { icp_id: string | null }[]) {
        const product = o.icp_id ? productOf.get(String(o.icp_id)) : undefined;
        if (product && out[product]) out[product].open++;
      }
      return out;
    },
    () => ({ [DEMO.id]: { profiles: ["Founder-led B2B teams"], open: 3 } }),
  );
}
