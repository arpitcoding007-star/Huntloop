import "server-only";
import { isVerifiedEmail } from "@huntloop/db/contact";
import { requireOrgId } from "./org";
import { load, type Loaded } from "./source";
import { fullerSide, personName, type DuplicatePair, type DuplicateSide, type PersonMerge } from "./duplicate-people.shared";

export type { DuplicatePair, PersonMerge } from "./duplicate-people.shared";

/** Pairs shown at once. More than this is a session's work, and the next ones follow. */
export const PAIR_LIMIT = 25;
const MERGE_LIMIT = 20;

type Row = Record<string, unknown>;
const one = (v: unknown): Row | null => ((Array.isArray(v) ? v[0] : v) as Row | undefined) ?? null;

export async function listDuplicatePeople(orgSlug: string): Promise<Loaded<{ pairs: DuplicatePair[]; more: boolean }>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listDuplicatePeople");
      const { data: found, error } = await db.rpc("duplicate_people", { p_org: orgId, p_limit: PAIR_LIMIT + 1 });
      if (error) throw new Error(`listDuplicatePeople: ${error.message}`);
      const proposed = (found ?? []) as { person_a: string; person_b: string; matched_on: string }[];
      const shown = proposed.slice(0, PAIR_LIMIT);
      if (shown.length === 0) return { pairs: [], more: false };

      const ids = [...new Set(shown.flatMap((p) => [p.person_a, p.person_b]))];
      const [people, deals] = await Promise.all([
        db
          .from("people")
          .select(
            "id, first_name, last_name, title, linkedin_url, source, companies(id, name), contact_points(kind, value, verification_status, deleted_at)",
          )
          .eq("org_id", orgId)
          .in("id", ids)
          .is("deleted_at", null),
        db.from("opportunities").select("primary_person_id").eq("org_id", orgId).in("primary_person_id", ids).is("deleted_at", null),
      ]);
      if (people.error) throw new Error(`listDuplicatePeople people: ${people.error.message}`);
      if (deals.error) throw new Error(`listDuplicatePeople deals: ${deals.error.message}`);

      const contactFor = new Map<string, number>();
      for (const d of (deals.data ?? []) as Row[]) {
        const id = String(d.primary_person_id);
        contactFor.set(id, (contactFor.get(id) ?? 0) + 1);
      }
      const sides = new Map<string, { side: DuplicateSide; company: { id: string; name: string } }>();
      for (const r of (people.data ?? []) as unknown as Row[]) {
        const points = ((Array.isArray(r.contact_points) ? r.contact_points : []) as Row[]).filter((p) => p.deleted_at === null);
        const company = one(r.companies);
        const id = String(r.id);
        sides.set(id, {
          company: { id: String(company?.id ?? ""), name: String(company?.name ?? "Unknown company") },
          side: {
            id,
            name: personName(r.first_name, r.last_name),
            title: (r.title as string | null) ?? null,
            linkedin: (r.linkedin_url as string | null) ?? (points.find((p) => p.kind === "linkedin")?.value as string | undefined) ?? null,
            emails: points
              .filter((p) => p.kind === "email")
              .map((p) => ({ value: String(p.value), verified: isVerifiedEmail(p.verification_status as string | null) })),
            phones: points.filter((p) => p.kind === "phone").map((p) => String(p.value)),
            source: (r.source as string | null) ?? null,
            contactFor: contactFor.get(id) ?? 0,
          },
        });
      }

      const pairs = shown.flatMap((p): DuplicatePair[] => {
        const a = sides.get(p.person_a);
        const b = sides.get(p.person_b);
        if (!a || !b) return [];
        return [
          {
            id: `${p.person_a}:${p.person_b}`,
            matchedOn: p.matched_on,
            company: a.company,
            a: a.side,
            b: b.side,
            fuller: fullerSide(a.side, b.side),
          },
        ];
      });
      return { pairs, more: proposed.length > PAIR_LIMIT };
    },
    () => ({ pairs: [], more: false }),
  );
}

/**
 * How many pairs wait, for the line on People. Never breaks that page: a
 * count that cannot be read is not shown.
 */
export async function countDuplicatePeople(orgSlug: string): Promise<number> {
  try {
    const { data } = await load(
      async (db) => {
        const orgId = await requireOrgId(orgSlug, "countDuplicatePeople");
        const { data: found, error } = await db.rpc("duplicate_people", { p_org: orgId, p_limit: PAIR_LIMIT + 1 });
        return error ? 0 : ((found ?? []) as unknown[]).length;
      },
      () => 0,
    );
    return data;
  } catch {
    return 0;
  }
}

/** Merges still standing, newest first, so one made by mistake can be taken back. */
export async function listPersonMerges(orgSlug: string): Promise<Loaded<PersonMerge[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listPersonMerges");
      const { data, error } = await db
        .from("person_merges")
        .select("id, winner_id, loser_id, merged_at")
        .eq("org_id", orgId)
        .is("reverted_at", null)
        .order("merged_at", { ascending: false })
        .limit(MERGE_LIMIT);
      if (error) throw new Error(`listPersonMerges: ${error.message}`);
      const rows = (data ?? []) as { id: string; winner_id: string; loser_id: string; merged_at: string }[];
      if (rows.length === 0) return [];

      const ids = [...new Set(rows.flatMap((r) => [r.winner_id, r.loser_id]))];
      const named = await db.from("people").select("id, first_name, last_name, deleted_at, companies(name)").eq("org_id", orgId).in("id", ids);
      if (named.error) throw new Error(`listPersonMerges: ${named.error.message}`);
      const by = new Map(((named.data ?? []) as unknown as Row[]).map((p) => [String(p.id), p]));
      return rows.flatMap((r): PersonMerge[] => {
        const winner = by.get(r.winner_id);
        const loser = by.get(r.loser_id);
        if (!winner || !loser) return [];
        return [
          {
            id: r.id,
            winnerId: r.winner_id,
            winner: personName(winner.first_name, winner.last_name),
            loser: personName(loser.first_name, loser.last_name),
            company: (one(winner.companies)?.name as string | undefined) ?? null,
            mergedAt: r.merged_at,
            canUndo: winner.deleted_at === null,
          },
        ];
      });
    },
    () => [],
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Where a merged person's old link should go, or null. */
export async function personMergedInto(orgSlug: string, id: string): Promise<string | null> {
  const { data } = await load(
    async (db) => {
      if (!UUID.test(id)) return null;
      const orgId = await requireOrgId(orgSlug, "personMergedInto");
      const { data: row, error } = await db.from("people").select("merged_into_id").eq("org_id", orgId).eq("id", id).maybeSingle();
      if (error) throw new Error(`personMergedInto: ${error.message}`);
      return row?.merged_into_id ? String(row.merged_into_id) : null;
    },
    () => null,
  );
  return data;
}
