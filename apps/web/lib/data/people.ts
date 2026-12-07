import "server-only";
import { requireOrgId } from "./org";
import { peopleSearchFilters } from "./people-search";
import { isVerifiedEmail, unsendableReason, verificationLabel } from "@huntloop/db/contact";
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
      for (const filter of peopleSearchFilters(opts.q)) query = query.or(filter);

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

/**
 * One person (UX-102): who they are, how Huntloop can reach them, whether it
 * may, and the opportunities at their company. A contact row used to lead
 * only to the company, so a person's verification, suppression and history
 * had no page of their own.
 */
export interface PersonDetail {
  id: string;
  name: string;
  title: string | null;
  seniority: string | null;
  decisionMaker: boolean;
  source: string | null;
  linkedin: string | null;
  companyId: string;
  companyName: string;
  companyDomain: string | null;
  contactPoints: {
    kind: string;
    value: string;
    verification: string;
    verified: boolean;
    /** Why outreach will not use it, or null when it may. */
    unsendable: string | null;
  }[];
  opportunities: { id: string; priority: string; reason: string; status: string; profile: string | null }[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getPerson(orgSlug: string, id: string): Promise<Loaded<PersonDetail | null>> {
  return load(
    async (db) => {
      if (!UUID_RE.test(id)) return null;
      const orgId = await requireOrgId(orgSlug, "getPerson");
      const { data, error } = await db
        .from("people")
        .select(
          "id, first_name, last_name, title, seniority, is_decision_maker, linkedin_url, source, company_id, companies(name, canonical_domain), contact_points(kind, value, verification_status, deleted_at)",
        )
        .eq("org_id", orgId)
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw new Error(`getPerson: ${error.message}`);
      if (!data) return null;
      const r = data as unknown as Record<string, unknown>;
      const company = (Array.isArray(r.companies) ? r.companies[0] : r.companies) as
        | { name?: string; canonical_domain?: string | null }
        | null;
      const points = ((Array.isArray(r.contact_points) ? r.contact_points : []) as {
        kind: string;
        value: string;
        verification_status: string | null;
        deleted_at: string | null;
      }[]).filter((p) => p.deleted_at === null);

      const emails = points.filter((p) => p.kind === "email" && p.value.includes("@")).map((p) => p.value.trim().toLowerCase());
      const domains = new Set(emails.map((e) => e.slice(e.lastIndexOf("@") + 1)));
      if (company?.canonical_domain) domains.add(String(company.canonical_domain).toLowerCase());

      const [suppressionRes, opportunityRes] = await Promise.all([
        emails.length
          ? db.from("suppressions").select("kind, value, source").eq("org_id", orgId).in("value", [...emails, ...domains]).limit(100)
          : Promise.resolve({ data: [], error: null }),
        db
          .from("opportunities")
          .select("id, priority, priority_reason, status, icps(name)")
          .eq("org_id", orgId)
          .eq("company_id", String(r.company_id))
          .is("deleted_at", null)
          .order("first_seen_at", { ascending: false })
          .limit(20),
      ]);
      if (suppressionRes.error) throw new Error(`getPerson suppressions: ${suppressionRes.error.message}`);
      if (opportunityRes.error) throw new Error(`getPerson opportunities: ${opportunityRes.error.message}`);
      const suppressions = ((suppressionRes.data ?? []) as { kind: string; value: string; source: string | null }[]).map(
        (s) => ({ kind: String(s.kind), value: String(s.value), source: s.source ?? null }),
      );

      const name = [r.first_name, r.last_name].filter(Boolean).join(" ").trim();
      return {
        id: String(r.id),
        name: name || "Name not known",
        title: (r.title as string | null) ?? null,
        seniority: (r.seniority as string | null) ?? null,
        decisionMaker: r.is_decision_maker === true,
        source: (r.source as string | null) ?? null,
        linkedin: (r.linkedin_url as string | null) ?? points.find((p) => p.kind === "linkedin")?.value ?? null,
        companyId: String(r.company_id),
        companyName: company?.name ?? "Unknown company",
        companyDomain: company?.canonical_domain ?? null,
        contactPoints: points
          .filter((p) => p.kind !== "linkedin")
          .map((p) => ({
            kind: p.kind,
            value: p.value,
            verification: verificationLabel(p.verification_status),
            verified: isVerifiedEmail(p.verification_status),
            unsendable: p.kind === "email" ? unsendableReason(p.value, p.verification_status, suppressions) : null,
          })),
        opportunities: ((opportunityRes.data ?? []) as Record<string, unknown>[]).map((o) => {
          const icp = (Array.isArray(o.icps) ? o.icps[0] : o.icps) as { name?: string | null } | null;
          return {
            id: String(o.id),
            priority: String(o.priority),
            reason: String(o.priority_reason ?? ""),
            status: String(o.status),
            profile: icp?.name ?? null,
          };
        }),
      };
    },
    () => null,
  );
}
