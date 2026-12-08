import "server-only";
import type { TenantClient } from "@huntloop/db";
import {
  isAddressClass,
  isConsentPurpose,
  isConsentScope,
  type AddressClass,
  type ConsentPurposeKey,
  type ConsentScope,
} from "@huntloop/db/consent";
import { resolveDataSource } from "./source";

/**
 * The Privacy, Data & Visibility Center's reads (migration 0105).
 *
 * Every read goes through row-level security as the signed-in person: their
 * own grants, addresses and history, and the company's grants only for a
 * member of that workspace (history for admins). Nothing here can read
 * another person's addresses; the preview comes from the same SQL function
 * other workspaces' searches use, so what it shows is exactly what they see.
 */

let applied: boolean | null = null;

/** Whether 0105 is applied. Probed once per process, like the other capability checks. */
export async function hasConsentSchema(db: TenantClient): Promise<boolean> {
  if (applied !== null) return applied;
  const { error } = await db.from("consent_purposes").select("key").limit(1);
  if (!error) {
    applied = true;
    return true;
  }
  if (error.code === "42P01" || error.code === "PGRST205" || /consent_purposes/.test(error.message)) {
    applied = false;
    return false;
  }
  return false;
}

export interface PurposeView {
  key: ConsentPurposeKey;
  subject: "person" | "organization";
  label: string;
  description: string;
  fields: string[];
  maxScope: ConsentScope;
  requires: string | null;
  version: number;
  grant: { granted: boolean; scope: ConsentScope; fields: string[]; updatedAt: string; outdated: boolean } | null;
}

export interface AddressView {
  id: string;
  kind: "email" | "phone";
  value: string;
  cls: AddressClass;
  inThisWorkspace: boolean;
  ownershipVerifiedAt: string | null;
  ownershipMethod: string | null;
  affiliationVerifiedAt: string | null;
  revealsLast30Days: number;
  revealsTotal: number;
}

export interface ConsentEventView {
  id: string;
  purpose: string;
  forCompany: boolean;
  action: "granted" | "withdrawn" | "changed";
  scope: ConsentScope;
  fields: string[];
  surface: string;
  at: string;
}

export interface VisibilityCenter {
  available: boolean;
  loginEmail: string;
  orgId: string | null;
  orgDomain: string | null;
  person: PurposeView[];
  company: PurposeView[];
  addresses: AddressView[];
  history: ConsentEventView[];
  preview: Record<string, unknown> | null;
}

const EMPTY: VisibilityCenter = {
  available: false,
  loginEmail: "",
  orgId: null,
  orgDomain: null,
  person: [],
  company: [],
  addresses: [],
  history: [],
  preview: null,
};

/** A PostgREST row without generated types. */
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped PostgREST rows

export async function getVisibilityCenter(orgSlug: string): Promise<VisibilityCenter> {
  const { db } = await resolveDataSource();
  if (!db) return EMPTY;
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return EMPTY;
  if (!(await hasConsentSchema(db))) return { ...EMPTY, loginEmail: auth.user.email ?? "" };

  const orgRes = await db.from("organizations").select("id, primary_domain").eq("slug", orgSlug).maybeSingle();
  if (orgRes.error) throw new Error(`getVisibilityCenter: ${orgRes.error.message}`);
  const org = orgRes.data as Row | null;
  const orgId = org?.id ? String(org.id) : null;

  const [purposes, grants, addresses, counts, events, preview] = await Promise.all([
    db.from("consent_purposes").select("key, subject, label, description, fields, max_scope, requires, version, sort").order("sort"),
    db
      .from("consent_grants")
      .select("purpose, user_id, org_id, granted, scope, fields, purpose_version, updated_at")
      .or(orgId ? `user_id.eq.${auth.user.id},org_id.eq.${orgId}` : `user_id.eq.${auth.user.id}`),
    db
      .from("contact_addresses")
      .select("id, kind, value, class, org_id, ownership_verified_at, ownership_method, affiliation_verified_at, created_at")
      .eq("user_id", auth.user.id)
      .order("created_at"),
    db.rpc("my_reveal_counts"),
    db
      .from("consent_events")
      .select("id, purpose, user_id, org_id, action, scope, fields, surface, at")
      .or(orgId ? `user_id.eq.${auth.user.id},org_id.eq.${orgId}` : `user_id.eq.${auth.user.id}`)
      .order("at", { ascending: false })
      .limit(50),
    db.rpc("network_profile_preview"),
  ]);
  for (const r of [purposes, grants, addresses, events]) {
    if (r.error) throw new Error(`getVisibilityCenter: ${r.error.message}`);
  }

  const countById = new Map<string, { last30: number; total: number }>();
  for (const c of (counts.data ?? []) as Row[]) {
    countById.set(String(c.address_id), { last30: Number(c.last_30_days ?? 0), total: Number(c.total ?? 0) });
  }

  const view = (subject: "person" | "organization"): PurposeView[] =>
    ((purposes.data ?? []) as Row[])
      .filter((p) => p.subject === subject && isConsentPurpose(p.key))
      .map((p) => {
        const g = ((grants.data ?? []) as Row[]).find(
          (x) => x.purpose === p.key && (subject === "person" ? x.user_id === auth.user!.id : x.org_id === orgId),
        );
        return {
          key: p.key,
          subject,
          label: String(p.label),
          description: String(p.description),
          fields: Array.isArray(p.fields) ? p.fields.map(String) : [],
          maxScope: isConsentScope(p.max_scope) ? p.max_scope : "private",
          requires: p.requires ? String(p.requires) : null,
          version: Number(p.version ?? 1),
          grant: g
            ? {
                granted: g.granted === true,
                scope: isConsentScope(g.scope) ? g.scope : "private",
                fields: Array.isArray(g.fields) ? g.fields.map(String) : [],
                updatedAt: String(g.updated_at),
                outdated: g.granted === true && Number(g.purpose_version) < Number(p.version ?? 1),
              }
            : null,
        };
      });

  return {
    available: true,
    loginEmail: auth.user.email ?? "",
    orgId,
    orgDomain: org?.primary_domain ? String(org.primary_domain) : null,
    person: view("person"),
    company: orgId ? view("organization") : [],
    addresses: ((addresses.data ?? []) as Row[])
      .filter((a) => isAddressClass(a.class))
      .map((a) => ({
        id: String(a.id),
        kind: a.kind === "phone" ? "phone" : "email",
        value: String(a.value),
        cls: a.class as AddressClass,
        inThisWorkspace: orgId !== null && a.org_id === orgId,
        ownershipVerifiedAt: a.ownership_verified_at ? String(a.ownership_verified_at) : null,
        ownershipMethod: a.ownership_method ? String(a.ownership_method) : null,
        affiliationVerifiedAt: a.affiliation_verified_at ? String(a.affiliation_verified_at) : null,
        revealsLast30Days: countById.get(String(a.id))?.last30 ?? 0,
        revealsTotal: countById.get(String(a.id))?.total ?? 0,
      })),
    history: ((events.data ?? []) as Row[]).map((e) => ({
      id: String(e.id),
      purpose: String(e.purpose),
      forCompany: e.org_id !== null && e.org_id !== undefined,
      action: e.action === "granted" || e.action === "changed" ? e.action : "withdrawn",
      scope: isConsentScope(e.scope) ? e.scope : "private",
      fields: Array.isArray(e.fields) ? e.fields.map(String) : [],
      surface: String(e.surface),
      at: String(e.at),
    })),
    preview: preview.error || !preview.data || typeof preview.data !== "object" ? null : (preview.data as Record<string, unknown>),
  };
}

/** Everything the signed-in person's own data holds, for the export download. */
export async function exportMyData(db: TenantClient, userId: string): Promise<Record<string, unknown>> {
  const [profile, grants, events, addresses, counts] = await Promise.all([
    db
      .from("profiles")
      .select("full_name, email, role, job_title, department, seniority, employment_type, specializations, network_consent, created_at, updated_at")
      .eq("id", userId)
      .maybeSingle(),
    db.from("consent_grants").select("purpose, granted, scope, fields, purpose_version, surface, granted_at, withdrawn_at, updated_at").eq("user_id", userId),
    db.from("consent_events").select("purpose, action, scope, fields, purpose_version, surface, at").eq("user_id", userId).order("at"),
    db.from("contact_addresses").select("kind, value, class, ownership_verified_at, ownership_method, affiliation_verified_at, created_at").eq("user_id", userId),
    db.rpc("my_reveal_counts"),
  ]);
  return {
    exported_at: new Date().toISOString(),
    note:
      "Your own profile, permissions, permission history and addresses on Huntloop. Workspace data (companies, contacts, messages) belongs to each workspace and is exported by its admins under Settings → Data & privacy.",
    profile: profile.data ?? null,
    permissions: grants.data ?? [],
    permission_history: events.data ?? [],
    addresses: addresses.data ?? [],
    times_your_shared_address_was_given_out: counts.data ?? [],
  };
}
