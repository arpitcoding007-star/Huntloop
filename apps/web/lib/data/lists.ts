import { must, type TenantClient } from "@huntloop/db";
import "server-only";
import { currentUserId, requireOrgId } from "./org";
import { load, type Loaded } from "./source";

/**
 * Hand-picked lists of people (`lists`, `list_members`, 0086). Shared with the
 * workspace: any member can see a list, add people to it and take them off;
 * renaming and deleting belong to its owner or an admin (RLS).
 *
 * 0086 also copied every saved filter into `lists` as `kind = 'filter'`. Those
 * stay where people use them, on Opportunities and Companies, so only static
 * lists are read here.
 *
 * Counts are head counts on `list_members`, one per list, not a
 * `list_members(count)` embed: embedded aggregates are refused by the live
 * test database and may be off on Supabase (see the PERF-105 note in the changelog).
 */
export interface PeopleList {
  id: string;
  name: string;
  count: number;
}

export interface ListMember {
  personId: string;
  name: string;
  title: string | null;
  companyId: string | null;
  companyName: string | null;
}

export interface ListDetail {
  id: string;
  name: string;
  /** Whether the viewer made it: the owner may delete it, as may an admin. */
  mine: boolean;
  members: ListMember[];
}

/** Every static people list in the workspace, newest change first, with sizes. */
export async function listPeopleLists(orgSlug: string): Promise<Loaded<PeopleList[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listPeopleLists");
      return readPeopleLists(db, orgId);
    },
    () => [],
  );
}

export async function readPeopleLists(db: TenantClient, orgId: string): Promise<PeopleList[]> {
  const { data, error } = await db
    .from("lists")
    .select("id, name")
    .eq("org_id", orgId)
    .eq("entity", "people")
    .eq("kind", "static")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`listPeopleLists: ${error.message}`);
  const lists = (data ?? []) as { id: string; name: string }[];
  if (lists.length === 0) return [];

  /* One head count per list: exact however long a list grows, and no rows
     cross the wire. A count that fails reads as zero rather than failing the page. */
  const counts = await Promise.all(
    lists.map(async (l) => {
      const { count } = await must(
        db
          .from("list_members")
          .select("list_id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .eq("list_id", l.id),
        "the list",
      );
      return count ?? 0;
    }),
  );
  return withCounts(lists, counts);
}

/** Pure: attach each list's member count. */
export function withCounts(lists: { id: string; name: string }[], counts: number[]): PeopleList[] {
  return lists.map((l, i) => ({ id: l.id, name: l.name, count: Math.max(0, counts[i] ?? 0) }));
}

/** One list and the people on it, or null when it is gone or not this workspace's. */
export async function getPeopleList(orgSlug: string, listId: string): Promise<Loaded<ListDetail | null>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getPeopleList");
      const { data: list, error } = await db
        .from("lists")
        .select("id, name, owner_id")
        .eq("org_id", orgId)
        .eq("id", listId)
        .eq("entity", "people")
        .eq("kind", "static")
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw new Error(`getPeopleList: ${error.message}`);
      if (!list) return null;

      const { data: rows, error: membersError } = await db
        .from("list_members")
        .select("person_id, added_at, people(id, first_name, last_name, title, company_id, deleted_at, companies(id, name))")
        .eq("org_id", orgId)
        .eq("list_id", listId)
        .not("person_id", "is", null)
        .order("added_at", { ascending: false })
        .limit(500);
      if (membersError) throw new Error(`getPeopleList: ${membersError.message}`);

      const row = list as { id: string; name: string; owner_id: string };
      const me = await currentUserId(db);
      return { id: row.id, name: row.name, mine: me === row.owner_id, members: toMembers(rows ?? []) };
    },
    () => null,
  );
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded rows */
function one(value: any): any {
  return Array.isArray(value) ? value[0] : value;
}

/** Pure: embedded member rows to display rows, dropping a person since removed. */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embedded rows */
export function toMembers(rows: any[]): ListMember[] {
  return rows.flatMap((r) => {
    const p = one(r.people);
    if (!p || p.deleted_at) return [];
    const c = one(p.companies);
    return [
      {
        personId: String(p.id),
        name: [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || "Unnamed person",
        title: p.title ? String(p.title) : null,
        companyId: c?.id ? String(c.id) : p.company_id ? String(p.company_id) : null,
        companyName: c?.name ? String(c.name) : null,
      },
    ];
  });
}

/** The ids of the static lists one person is on. */
export async function listIdsForPerson(orgSlug: string, personId: string): Promise<Loaded<string[]>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "listIdsForPerson");
      const { data, error } = await db
        .from("list_members")
        .select("list_id")
        .eq("org_id", orgId)
        .eq("person_id", personId)
        .limit(200);
      if (error) throw new Error(`listIdsForPerson: ${error.message}`);
      return ((data ?? []) as { list_id: string }[]).map((r) => r.list_id);
    },
    () => [],
  );
}
