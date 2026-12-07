/** The Knowledge Network core: lockdown, coalescing, leases, tombstones, search (0103). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const OWNER_A = "11111111-1111-1111-1111-111111111111";
const row = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] ?? null;
const as = async (sub: string) => {
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
    sub,
    JSON.stringify({ sub, role: "authenticated", aal: "aal1" }),
  ]);
};

console.log("\n0103 — the Knowledge Network core");
{
  const tables = ["kn_sources", "kn_documents", "kn_entities", "kn_identifiers", "kn_aliases", "kn_entity_versions", "kn_attributes", "kn_facts", "kn_tombstones", "kn_ingest_jobs", "kn_search"];
  /* tenancy.ts grants every table to authenticated, as Supabase's default
     privileges do; what must hold is that RLS still shows a session nothing. */
  const rls = await db.query<{ relname: string }>(`select relname from pg_class where relname = any($1) and relkind = 'r' and not relrowsecurity`, [tables]);
  if (rls.rows.length === 0) ok("every kn_* table has row-level security on");
  else fail("every kn_* table has RLS", JSON.stringify(rls.rows));

  await db.exec("begin");
  await db.exec("reset role");
  const id = await row<{ id: string }>(`select public.kn_upsert_org('Kestrel.example', 'Kestrel Wallets', 'GB') as id`);
  const again = await row<{ id: string }>(`select public.kn_upsert_org('kestrel.example', 'Kestrel', null) as id`);
  if (id?.id && again?.id === id.id) ok("a domain resolves to one entity, however it is written");
  else fail("a domain resolves to one entity", JSON.stringify({ id, again }));
  const kept = await row<{ display_name: string; country: string }>(`select display_name, country from kn_entities where id = $1`, [id!.id]);
  if (kept?.display_name === "Kestrel" && kept.country === "GB") ok("a later read updates the name and keeps what it did not say");
  else fail("a later read updates the name", JSON.stringify(kept));

  await db.query(`insert into kn_facts (entity_id, attr_key, v_text, status, source_id, quote, licence, created_by)
                  select $1, 'org.description', 'White-label hardware wallets for exchanges', 'fact', id, 'We make white-label hardware wallets', 'public_web', 'ingest'
                  from kn_sources limit 1`, [id!.id]);
  await db.query(`select public.kn_refresh_search($1)`, [id!.id]);
  await db.query(`select public.kn_upsert_org('otherco.example', 'Other Co', 'US')`);
  await db.exec("commit");

  await db.exec("begin");
  await as(OWNER_A);
  const byName = await db.query<{ name: string }>(`select name from public.kn_search('kest')`);
  const byFact = await db.query<{ name: string }>(`select name from public.kn_search('hardware wallets')`);
  const byCountry = await db.query<{ name: string }>(`select name from public.kn_search('kestrel', 'organization', 'US')`);
  const tooShort = await db.query(`select * from public.kn_search('k')`);
  if (byName.rows[0]?.name === "Kestrel") ok("search finds an entity by name prefix");
  else fail("search by name prefix", JSON.stringify(byName.rows));
  if (byFact.rows.some((r) => r.name === "Kestrel") && !byFact.rows.some((r) => r.name === "Other Co")) ok("and by the words of its current facts");
  else fail("search by facts", JSON.stringify(byFact.rows));
  if (byCountry.rows.length === 0 && tooShort.rows.length === 0) ok("filters by country, and asks for at least two characters");
  else fail("country filter and minimum length", JSON.stringify({ byCountry: byCountry.rows, tooShort: tooShort.rows.length }));
  const direct: Record<string, number> = {};
  for (const t of tables) direct[t] = Number((await row<{ n: number }>(`select count(*)::int as n from public.${t}`))?.n ?? -1);
  if (Object.values(direct).every((n) => n === 0)) ok("a session reads nothing from any kn_* table directly, even with table grants");
  else fail("a session reads nothing directly", JSON.stringify(direct));
  await db.exec("rollback");

  await db.exec("begin");
  await as(OWNER_A);
  await expectRejectTx(db, "a session cannot create an entity", `select public.kn_upsert_org('forged.example', 'Forged')`);
  await db.exec("rollback");
  await db.exec("begin");
  await db.exec("set local role anon");
  await expectRejectTx(db, "anon cannot search", `select * from public.kn_search('kestrel')`);
  await db.exec("rollback");

  await db.exec("begin");
  await db.exec("reset role");
  const ids = new Set<string>();
  for (let i = 0; i < 50; i++) ids.add((await row<{ id: string }>(`select public.kn_enqueue_ingest('domain:kestrel.example', 'tenant_view', $1) as id`, [i % 3]))!.id);
  const job = await row<{ requests: number; priority: number }>(`select requests, priority from kn_ingest_jobs where target_key = 'domain:kestrel.example'`);
  if (ids.size === 1 && job?.requests === 50 && job.priority === 2) ok("fifty identical requests are one job that counts them and keeps the highest priority");
  else fail("requests coalesce", JSON.stringify({ ids: ids.size, job }));

  const first = await db.query<{ id: string }>(`select id from public.kn_lease_ingest('worker-1', 10, 300)`);
  const second = await db.query(`select id from public.kn_lease_ingest('worker-2', 10, 300)`);
  if (first.rows.length === 1 && second.rows.length === 0) ok("a leased job is not leased again while the lease holds");
  else fail("leases are exclusive", JSON.stringify({ first: first.rows.length, second: second.rows.length }));
  const wrong = await row<{ v: boolean }>(`select public.kn_finish_ingest($1, 'worker-2', 'done') as v`, [first.rows[0]!.id]);
  const right = await row<{ v: boolean }>(`select public.kn_finish_ingest($1, 'worker-1', 'done') as v`, [first.rows[0]!.id]);
  if (wrong?.v === false && right?.v === true) ok("only the lease holder can finish a job");
  else fail("only the lease holder finishes", JSON.stringify({ wrong, right }));
  const reopened = await row<{ id: string }>(`select public.kn_enqueue_ingest('domain:kestrel.example', 'refresh') as id`);
  if (reopened?.id && reopened.id !== first.rows[0]!.id) ok("a finished target can be asked for again");
  else fail("a finished target can be asked for again", JSON.stringify(reopened));

  await db.query(`update kn_ingest_jobs set lease_until = now() - interval '1 second', status = 'leased', lease_owner = 'dead' where id = $1`, [reopened!.id]);
  const rescued = await db.query(`select id from public.kn_lease_ingest('worker-3', 10, 300)`);
  if (rescued.rows.length === 1) ok("an expired lease is taken over");
  else fail("an expired lease is taken over", JSON.stringify(rescued.rows));

  const removed = await row<{ n: number }>(`select public.kn_remove_domain('KESTREL.example', 'owner_removal') as n`);
  const stone = await row<{ value_hash: string }>(`select value_hash from kn_tombstones where scheme = 'domain'`);
  const blocked = await row<{ id: string | null }>(`select public.kn_upsert_org('kestrel.example', 'Kestrel again') as id`);
  const notQueued = await row<{ id: string | null }>(`select public.kn_enqueue_ingest('domain:kestrel.example', 'seed') as id`);
  const gone = await row<{ n: number }>(`select count(*)::int as n from kn_search where name like 'Kestrel%'`);
  if (removed?.n === 1 && stone && !stone.value_hash.includes("kestrel") && blocked?.id === null && notQueued?.id === null && gone?.n === 0)
    ok("a removed domain is tombstoned by hash, leaves search, and cannot be re-ingested or queued");
  else fail("removal wins", JSON.stringify({ removed, stone, blocked, notQueued, gone }));

  await expectRejectTx(db, "a fact needs a quote unless the owner gave it",
    `insert into kn_facts (entity_id, attr_key, v_text, status, source_id, licence, created_by)
     select e.id, 'org.description', 'x', 'fact', s.id, 'public_web', 'ingest' from kn_entities e, kn_sources s limit 1`);
  await expectRejectTx(db, "an unknown carries no value",
    `insert into kn_facts (entity_id, attr_key, v_text, status, source_id, licence, created_by)
     select e.id, 'org.description', 'x', 'unknown', s.id, 'public_web', 'ingest' from kn_entities e, kn_sources s limit 1`);
  await expectRejectTx(db, "an unregistered attribute is refused",
    `insert into kn_facts (entity_id, attr_key, v_text, status, source_id, quote, licence, created_by)
     select e.id, 'org.vibes', 'x', 'fact', s.id, 'q', 'public_web', 'ingest' from kn_entities e, kn_sources s limit 1`);
  await expectRejectTx(db, "a second live owner of one domain is refused",
    `insert into kn_identifiers (entity_id, scheme, value) select id, 'domain', 'otherco.example' from kn_entities where display_name = 'Kestrel'`);

  const other = (await row<{ id: string }>(`select id from kn_entities where display_name = 'Other Co'`))!.id;
  const f1 = await row<{ id: string }>(`select public.kn_record_fact($1, 'org.industry', '"crypto"', 'Wallets for crypto exchanges', 'https://otherco.example/') as id`, [other]);
  const f2 = await row<{ id: string }>(`select public.kn_record_fact($1, 'org.industry', '"crypto"', 'Wallets for crypto exchanges', 'https://otherco.example/') as id`, [other]);
  const f3 = await row<{ id: string }>(`select public.kn_record_fact($1, 'org.industry', '"fintech"', 'Payments for exchanges', 'https://otherco.example/') as id`, [other]);
  const current = await db.query<{ v_enum: string[]; freshness: string }>(`select v_enum, freshness from kn_current_facts where entity_id = $1 and attr_key = 'org.industry'`, [other]);
  if (f1?.id && f2?.id === f1.id && f3?.id !== f1.id && current.rows.length === 1 && current.rows[0]!.v_enum[0] === "fintech" && current.rows[0]!.freshness === "fresh")
    ok("the same value read again refreshes one fact; a new value supersedes it, and the current view shows one, fresh");
  else fail("facts refresh and supersede", JSON.stringify({ f1, f2, f3, current: current.rows }));
  const range = await row<{ id: string }>(`select public.kn_record_fact($1, 'org.employee_range', '{"min": 51, "max": 200}', '51-200 employees', null) as id`, [other]);
  const stored = await row<{ lo: string; hi: string }>(`select lower(v_range) as lo, upper(v_range) as hi from kn_facts where id = $1`, [range!.id]);
  if (Number(stored?.lo) === 51 && Number(stored?.hi) >= 200) ok("a range is stored as a range, filterable");
  else fail("a range is stored as a range", JSON.stringify(stored));
  await expectRejectTx(db, "an enum value outside the registry is refused", `select public.kn_record_fact('${other}', 'org.industry', '"alchemy"', 'q', null)`);
  await expectRejectTx(db, "a fact with no quote is refused", `select public.kn_record_fact('${other}', 'org.description', '"x"', '  ', null)`);
  await expectRejectTx(db, "an unregistered attribute is refused by the function too", `select public.kn_record_fact('${other}', 'org.vibes', '"x"', 'q', null)`);

  if ((await row<{ v: boolean }>(`select public.migration_0103_applied() as v`))?.v === true) ok("migration_0103_applied()");
  else fail("migration_0103_applied()", "missing");
  await db.exec("rollback");

  /* The committed fixtures above are removed so later subjects start clean. */
  await db.exec("reset role");
  await db.exec(`delete from kn_search; delete from kn_identifiers; delete from kn_entity_versions; delete from kn_facts; delete from kn_entities; delete from kn_sources where name like 'ingest:%'`);
}
