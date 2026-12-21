/** 0107: merging people and undoing it. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const OWNER_A = "11111111-1111-1111-1111-111111111111";
const VIEWER_A = "22222222-2222-2222-2222-222222222222";
const OWNER_B = "33333333-3333-3333-3333-333333333333";
const COMPANY_A = "c0000000-0000-0000-0000-00000000000a";
const COMPANY_B = "c0000000-0000-0000-0000-00000000000b";
const OPP_A = "0bbbbbbb-0000-0000-0000-00000000000a";

const as = async (sub: string) => {
  await db.exec("reset role; set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub, JSON.stringify({ sub, role: "authenticated", aal: "aal1" }),
  ]);
};
const asRoot = async () => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)`);
};
const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const val = async <T>(sql: string, params: unknown[] = []) => ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
const is = (name: string, good: unknown, detail?: unknown) => (good ? ok(name) : fail(name, JSON.stringify(detail ?? null)));

const person = (first: string | null, last: string | null, extra: Record<string, string | null> = {}, org = A, company = COMPANY_A) =>
  val<string>(
    `insert into people (org_id, company_id, first_name, last_name, title, linkedin_url, origin) values ($1, $2, $3, $4, $5, $6, $7) returning id as v`,
    [org, company, first, last, extra.title ?? null, extra.linkedin ?? null, extra.origin ?? "engine"],
  ) as Promise<string>;
const email = (id: string, value: string) =>
  db.query(`insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', $3)`, [A, id, value]);

/* ── 0107 ────────────────────────────────────────────────────────────────── */

console.log("\n0107 — one person, one row");
await db.exec("begin");
{
  await asRoot();
  const dana = await person("Dana", "Okonkwo", { linkedin: "https://www.linkedin.com/in/dana-ok/" });
  const twin = await person(" dana ", "OKONKWO", { title: "VP Finance" });
  const sameName = await person("Dana", "Okonkwo", { linkedin: "linkedin.com/in/another-dana" });
  await person("Dana", null);
  await email(dana, "dana@dup.test");
  await email(twin, "d.okonkwo@dup.test");

  await as(VIEWER_A);
  const pairs = await rows<{ person_a: string; person_b: string; matched_on: string }>(`select * from duplicate_people($1)`, [A]);
  const has = (x: string, y: string) => pairs.some((p) => [p.person_a, p.person_b].sort().join() === [x, y].sort().join());
  is("one name written two ways at one company is proposed", has(dana, twin), pairs);
  is("one name with two different profiles is two people", !has(dana, sameName), pairs);
  await as(OWNER_B);
  is("another workspace sees none of it", (await rows(`select * from duplicate_people($1)`, [A])).length === 0);

  await asRoot();
  const listId = await val<string>(
    `insert into lists (org_id, owner_id, name, entity, kind, project_id) values ($1, $2, 'Both', 'people', 'static', default_project_id($1)) returning id as v`,
    [A, OWNER_A],
  );
  await db.query(`insert into list_members (list_id, org_id, person_id) values ($1, $2, $3), ($1, $2, $4)`, [listId, A, dana, twin]);
  await db.query(`update opportunities set primary_person_id = $2 where id = $1`, [OPP_A, twin]);
  await db.query(`insert into external_ids (org_id, entity_type, entity_id, provider, provider_id) values ($1, 'person', $2, 'hubspot', '501'), ($1, 'person', $3, 'hubspot', '502')`, [A, dana, twin]);

  await as(VIEWER_A);
  await expectRejectTx(db, "a viewer cannot merge", `select merge_people_for_org($1, $2, $3, 'x')`, [A, dana, twin]);
  await as(OWNER_B);
  await expectRejectTx(db, "nor can another workspace's owner", `select merge_people_for_org($1, $2, $3, 'x')`, [A, dana, twin]);
  await as(OWNER_A);
  await expectRejectTx(db, "the unguarded function is out of reach", `select merge_people($1, $2, $3, 'x')`, [A, dana, twin]);
  await expectRejectTx(db, "a person is not merged with themselves", `select merge_people_for_org($1, $2, $2, 'x')`, [A, dana]);

  await asRoot();
  const other = await val<string>(`insert into companies (org_id, canonical_domain, name) values ($1, 'elsewhere.test', 'Elsewhere') returning id as v`, [A]);
  const moved = await person("Dana", "Okonkwo", {}, A, other!);
  const met = await person("Dana", "Okonkwo", { origin: "exchange" });
  const theirs = await person("Dana", "Okonkwo", {}, B, COMPANY_B);
  await as(OWNER_A);
  await expectRejectTx(db, "someone who changed jobs stays two contacts", `select merge_people_for_org($1, $2, $3, 'x')`, [A, dana, moved]);
  await expectRejectTx(db, "an Exchange contact is never merged into a researched one", `select merge_people_for_org($1, $2, $3, 'x')`, [A, dana, met]);
  await expectRejectTx(db, "another workspace's person cannot be pulled in", `select merge_people_for_org($1, $2, $3, 'x')`, [A, dana, theirs]);

  await expectRejectTx(db, "nor pointed at by writing the column directly", `update people set merged_into_id = $2 where id = $1`, [dana, theirs]);

  const merge = await val<string>(`select merge_people_for_org($1, $2, $3, 'Same Dana') as v`, [A, dana, twin]);
  await asRoot();
  const points = await rows<{ value: string }>(`select value from contact_points where person_id = $1 order by value`, [dana]);
  is("both addresses are the survivor's", points.length === 2, points);
  is("the opportunity's contact follows", (await val(`select primary_person_id as v from opportunities where id = $1`, [OPP_A])) === dana);
  is("both HubSpot ids are kept, so an erasure can name both copies", (await val<number>(`select count(*)::int as v from external_ids where entity_id = $1`, [dana])) === 2);
  is("a list that held both holds one", (await val<number>(`select count(*)::int as v from list_members where list_id = $1 and person_id is not null`, [listId])) === 1);
  is("an empty title is filled", (await val(`select title as v from people where id = $1`, [dana])) === "VP Finance");
  const gone = (await rows<{ d: string | null; m: string | null }>(`select deleted_at as d, merged_into_id as m from people where id = $1`, [twin]))[0];
  is("the other row stays, removed, pointing at the survivor", gone?.d !== null && gone?.m === dana, gone);
  is("no name or address is copied into the record", !/okonkwo|dup\.test|VP Finance/i.test(JSON.stringify(await rows(`select moved, filled from person_merges where id = $1`, [merge]))));

  await as(OWNER_A);
  await db.query(`select unmerge_people_for_org($1, $2)`, [A, merge]);
  await asRoot();
  is("undo gives the address back", (await val(`select person_id as v from contact_points where value = 'd.okonkwo@dup.test'`)) === twin);
  is("and the contact, the CRM id and the list", (await val(`select primary_person_id as v from opportunities where id = $1`, [OPP_A])) === twin
    && (await val<number>(`select count(*)::int as v from external_ids where entity_id = $1`, [twin])) === 1
    && (await val<number>(`select count(*)::int as v from list_members where list_id = $1 and person_id is not null`, [listId])) === 2);
  is("and takes back the title it lent", (await val(`select title as v from people where id = $1`, [dana])) === null);
  is("the survivor keeps what was always theirs", (await val(`select person_id as v from contact_points where value = 'dana@dup.test'`)) === dana);
  await as(OWNER_A);
  const after = await rows<{ person_a: string; person_b: string }>(`select * from duplicate_people($1)`, [A]);
  is("two people once kept apart are not proposed again", !after.some((p) => [p.person_a, p.person_b].sort().join() === [dana, twin].sort().join()), after);
  await expectRejectTx(db, "a merge is undone once", `select unmerge_people_for_org($1, $2)`, [A, merge]);

  /* A chain, then an erasure by the one address the survivor holds. */
  const third = await person("D.", "Okonkwo", { title: "Finance lead" });
  await val(`select merge_people_for_org($1, $2, $3, 'chain') as v`, [A, twin, dana]);
  await asRoot();
  await db.query(`select merge_people($1, $2, $3, 'chain')`, [A, third, twin]);
  await as(OWNER_A);
  const chained = await val<string>(`select id as v from person_merges where loser_id = $1 and reverted_at is null`, [dana]);
  await expectRejectTx(db, "an earlier merge waits for the later one to be undone", `select unmerge_people_for_org($1, $2)`, [A, chained]);
  await asRoot();
  const exported = await val<{ people: unknown[] }>(`select export_contact($1, 'dana@dup.test') as v`, [A]);
  is("an export shows all three rows that are this person", exported?.people.length === 3, exported?.people.length);
  await db.query(`select erase_contact($1, 'dana@dup.test')`, [A]);
  is("an erasure leaves no name in any of them", (await val<number>(`select count(*)::int as v from people where id = any($1) and (first_name is not null or last_name is not null or title is not null)`, [[dana, twin, third]])) === 0);
  is("nor any other address of theirs", (await val<number>(`select count(*)::int as v from contact_points where value like '%@dup.test'`)) === 0);
  is("and the merges cannot be undone back into view", (await val<number>(`select count(*)::int as v from person_merges where winner_id = any($1) or loser_id = any($1)`, [[dana, twin, third]])) === 0);
  is("the namesake with their own profile is untouched", (await val(`select first_name as v from people where id = $1`, [sameName])) === "Dana");
}
await db.exec("rollback");

await db.exec("reset role");
