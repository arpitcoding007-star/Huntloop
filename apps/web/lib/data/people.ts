import "server-only";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * People across every company (redesign, Contacts → People, screen 58).
 *
 * `people` (0003) has always been read one company at a time, on the company
 * page. This is the same table across the workspace. Contact details are
 * summarised as "has an email, verified or not" rather than shown: the value
 * lives on the person's company page, where it is used.
 */
export interface PersonRow {
  id: string;
  name: string;
  title: string | null;
  seniority: string | null;
  decisionMaker: boolean;
  companyId: string;
  companyName: string;
  companyDomain: string | null;
  email: "verified" | "unverified" | "none";
  hasLinkedIn: boolean;
  source: string | null;
}

const LIMIT = 200;

export async function listPeople(
  orgSlug: string,
  opts: { q?: string; decisionMakers?: boolean } = {},
): Promise<Loaded<{ rows: PersonRow[]; capped: boolean }>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listPeople");
      let query = db
        .from("people")
        .select(
          "id, first_name, last_name, title, seniority, is_decision_maker, linkedin_url, source, company_id, companies(name, canonical_domain), contact_points(kind, verification_status)",
        )
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .order("is_decision_maker", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(LIMIT + 1);
      if (opts.decisionMakers) query = query.eq("is_decision_maker", true);
      const q = opts.q?.trim().replace(/[%,()]/g, " ");
      if (q) query = query.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,title.ilike.%${q}%`);

      const { data, error } = await query;
      if (error) throw new Error(`listPeople: ${error.message}`);
      const all = (data ?? []) as unknown as Record<string, unknown>[];
      const rows = all.slice(0, LIMIT).map((r): PersonRow => {
        const company = (Array.isArray(r.companies) ? r.companies[0] : r.companies) as
          | { name?: string; canonical_domain?: string | null }
          | null;
        const points = (Array.isArray(r.contact_points) ? r.contact_points : []) as {
          kind: string;
          verification_status: string;
        }[];
        const emails = points.filter((p) => p.kind === "email");
        const name = [r.first_name, r.last_name].filter(Boolean).join(" ").trim();
        return {
          id: String(r.id),
          name: name || "Name not known",
          title: (r.title as string | null) ?? null,
          seniority: (r.seniority as string | null) ?? null,
          decisionMaker: r.is_decision_maker === true,
          companyId: String(r.company_id),
          companyName: company?.name ?? "Unknown company",
          companyDomain: company?.canonical_domain ?? null,
          email: emails.some((e) => e.verification_status === "verified")
            ? "verified"
            : emails.length > 0
              ? "unverified"
              : "none",
          hasLinkedIn: Boolean(r.linkedin_url) || points.some((p) => p.kind === "linkedin"),
          source: (r.source as string | null) ?? null,
        };
      });
      return { rows, capped: all.length > LIMIT };
    },
    () => ({ rows: [], capped: false }),
  );
}
