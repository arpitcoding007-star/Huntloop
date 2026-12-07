/** Knowledge Network 0104: change-aware documents, company channels, registry identifiers, site status. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

const OWNER_A = "11111111-1111-1111-1111-111111111111";
const row = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0] ?? null;

console.log("\n0104 — documents, channels, identifiers");
{
  const locked = await db.query(`select relname from pg_class where relname = 'kn_channels' and relrowsecurity`);
  if (locked.rows.length === 1) ok("kn_channels has row-level security on");
  else fail("kn_channels RLS", JSON.stringify(locked.rows));

  await db.exec("begin");
  await db.exec("reset role");
  const e = (await row<{ id: string }>(`select public.kn_upsert_org('lattice.example', 'Lattice Parts', 'GB') as id`))!.id;
  const other = (await row<{ id: string }>(`select public.kn_upsert_org('rival.example', 'Rival', 'GB') as id`))!.id;

  // Documents: first read is a change; the same sections again are not; facts are re-dated.
  const first = await row<{ document_id: string; changed: boolean }>(
    `select * from public.kn_note_document('https://lattice.example/', 200, '"v1"', null, 'h1', '{"jsonld":"a","meta":"b"}')`);
  await db.query(`select public.kn_record_fact($1, 'org.description', '"Distributor of passive components for EMS firms"', 'Distributor of passive components for EMS firms', 'https://lattice.example/')`, [e]);
  await db.query(`update kn_facts set last_verified_at = now() - interval '40 days' where entity_id = $1`, [e]);
  const same = await row<{ changed: boolean }>(`select * from public.kn_note_document('https://lattice.example/', 200, '"v2"', null, 'h2', '{"jsonld":"a","meta":"b"}')`);
  const redated = await row<{ fresh: boolean }>(`select last_verified_at > now() - interval '1 minute' as fresh from kn_facts where entity_id = $1 and superseded_by is null`, [e]);
  const notModified = await row<{ changed: boolean }>(`select * from public.kn_note_document('https://lattice.example/', 304, null, null, null, '{}')`);
  const kept = await row<{ etag: string; http_status: number; section_hashes: Record<string, string> }>(`select etag, http_status, section_hashes from public.kn_document_state('https://lattice.example/')`);
  const moved = await row<{ changed: boolean }>(`select * from public.kn_note_document('https://lattice.example/', 200, '"v3"', null, 'h3', '{"jsonld":"z","meta":"b"}')`);
  if (first?.changed === true && same?.changed === false && redated?.fresh === true && notModified?.changed === false && moved?.changed === true)
    ok("a first read is a change; unchanged sections or a 304 are not, and re-date the facts they back; a changed section is");
  else fail("document change detection", JSON.stringify({ first, same, redated, notModified, moved }));
  if (kept?.etag === '"v2"' && kept.http_status === 200 && kept.section_hashes.jsonld === "a") ok("a 304 keeps the last ETag, status and section hashes");
  else fail("a 304 keeps state", JSON.stringify(kept));
  const due = await row<{ fresh: boolean; never: boolean }>(`select public.kn_read_due('lattice.example', 24) as fresh, public.kn_read_due('unread.example', 24) as never`);
  if (due?.fresh === false && due.never === true) ok("a read within the window is not due; an unread domain is");
  else fail("kn_read_due", JSON.stringify(due));
  const forDomain = await row<{ id: string }>(`select public.kn_entity_for_domain('LATTICE.example') as id`);
  if (forDomain?.id === e) ok("kn_entity_for_domain finds the active owner of a domain");
  else fail("kn_entity_for_domain", JSON.stringify(forDomain));

  // Identifiers: added with a quote, idempotent, never moved to another entity.
  const added = await row<{ v: string }>(`select public.kn_add_identifier($1, 'uk_company', '0123 4567', 'Registered in England No. 01234567', 'https://lattice.example/') as v`, [e]);
  const again = await row<{ v: string }>(`select public.kn_add_identifier($1, 'uk_company', '01234567', 'Company No. 01234567', null) as v`, [e]);
  const stolen = await row<{ v: string }>(`select public.kn_add_identifier($1, 'uk_company', '01234567', 'Company No. 01234567', null) as v`, [other]);
  const bad = await row<{ v: string }>(`select public.kn_add_identifier($1, 'domain', 'evil.example', 'x', null) as v`, [e]);
  const noQuote = await row<{ v: string }>(`select public.kn_add_identifier($1, 'gb_vat', 'GB123456789', ' ', null) as v`, [e]);
  const stored = await row<{ value: string; quote: string; document_id: string }>(`select value, quote, document_id from kn_identifiers where scheme = 'uk_company'`);
  if (added?.v === "added" && again?.v === "exists" && stolen?.v === "conflict" && bad?.v === "refused" && noQuote?.v === "refused")
    ok("a registry number is added once, normalised; another entity's number is a conflict for the resolver; domains and unquoted numbers are refused");
  else fail("kn_add_identifier", JSON.stringify({ added, again, stolen, bad, noQuote }));
  if (stored?.value === "01234567" && stored.quote.includes("01234567") && stored.document_id === first!.document_id) ok("an identifier keeps the words and the page it was read from");
  else fail("identifier evidence", JSON.stringify(stored));

  // Channels: role addresses at the company's own domain only.
  const sales = await row<{ id: string }>(`select public.kn_record_channel($1, 'email', null, 'Sales@Lattice.example', 'Email sales@lattice.example for quotes', 'https://lattice.example/') as id`, [e]);
  const sub = await row<{ id: string }>(`select public.kn_record_channel($1, 'email', null, 'support@eu.lattice.example', 'support@eu.lattice.example', null) as id`, [e]);
  const person = await row<{ id: string }>(`select public.kn_record_channel($1, 'email', null, 'jane.doe@lattice.example', 'jane.doe@lattice.example', null) as id`, [e]);
  const offsite = await row<{ id: string }>(`select public.kn_record_channel($1, 'email', null, 'sales@gmail.com', 'sales@gmail.com', null) as id`, [e]);
  const form = await row<{ id: string }>(`select public.kn_record_channel($1, 'form', 'sales', 'https://lattice.example/contact', 'Contact sales', null) as id`, [e]);
  const plain = await row<{ id: string }>(`select public.kn_record_channel($1, 'form', 'sales', 'http://lattice.example/contact', 'Contact sales', null) as id`, [e]);
  const dupe = await row<{ id: string }>(`select public.kn_record_channel($1, 'email', null, 'sales@lattice.example', 'sales@lattice.example', null) as id`, [e]);
  const purpose = await row<{ purpose: string; value: string }>(`select purpose, value from kn_channels where id = $1`, [sales!.id]);
  if (sales?.id && sub?.id && person?.id === null && offsite?.id === null && form?.id && plain?.id === null && dupe?.id === sales.id && purpose?.purpose === "sales" && purpose.value === "sales@lattice.example")
    ok("role addresses at the company's domain are kept with a purpose; personal, off-site and non-https values are refused; a repeat updates one row");
  else fail("kn_record_channel", JSON.stringify({ sales, sub, person, offsite, form, plain, dupe, purpose }));
  await expectRejectTx(db, "a channel needs a quote", `select public.kn_record_channel('${e}', 'email', null, 'info@lattice.example', '', null)`);
  await db.query(`insert into kn_tombstones (scheme, value_hash, reason, scope) values ('email', public.kn_hash('press@lattice.example'), 'person_opt_out', 'channel')`);
  const stoned = await row<{ id: string }>(`select public.kn_record_channel($1, 'email', null, 'press@lattice.example', 'press@lattice.example', null) as id`, [e]);
  if (stoned?.id === null) ok("a tombstoned address is never stored");
  else fail("tombstoned channel", JSON.stringify(stoned));

  const status = await row<{ id: string }>(`select public.kn_record_fact($1, 'org.site_status', '"parked"', 'This domain is for sale', 'https://rival.example/') as id`, [other]);
  if (status?.id) ok("org.site_status is a registered attribute");
  else fail("org.site_status", JSON.stringify(status));

  await db.query(`select public.kn_remove_domain('lattice.example', 'owner_removal')`);
  const retired = await row<{ n: number }>(`select count(*)::int as n from kn_channels where entity_id = $1 and status = 'active'`, [e]);
  if (retired?.n === 0) ok("removing a domain retires its channels");
  else fail("removal retires channels", JSON.stringify(retired));

  if ((await row<{ v: boolean }>(`select public.migration_0104_applied() as v`))?.v === true) ok("migration_0104_applied()");
  else fail("migration_0104_applied()", "missing");
  await db.exec("rollback");

  // Sessions can call none of it.
  for (const call of [
    `select * from public.kn_note_document('https://x.example/', 200, null, null, 'h', '{}')`,
    `select public.kn_record_channel(gen_random_uuid(), 'email', null, 'sales@x.example', 'q', null)`,
    `select public.kn_add_identifier(gen_random_uuid(), 'gb_vat', 'GB123456789', 'q', null)`,
    `select * from public.kn_document_state('https://x.example/')`,
  ]) {
    await db.exec("begin");
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
    await expectRejectTx(db, `a session cannot call ${call.split("(")[0]!.replace(/select (\* from )?public\./, "")}`, call);
    await db.exec("rollback");
  }
}
