/** Web-reading plan, phase 3: the 7-day site cache (0095). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0095 — site_reads: engine-only, replaced per domain, kept a week");
{
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const pages = (urls: string[]) =>
    JSON.stringify(urls.map((url, i) => ({ url, kind: i === 0 ? "home" : "pricing", title: "T", markdown: "# Page", contentHash: `h${i}` })));

  await db.exec("begin");
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);

  await db.query(`select public.put_site_read('acme.co', now(), $1::jsonb)`, [pages(["https://acme.co/", "https://acme.co/pricing"])]);
  if ((await scalar<number>(`select count(*)::int as v from site_reads where domain = 'acme.co'`)) === 2) ok("a site read stores its pages");
  else fail("a site read stores its pages", "wrong count");

  await db.query(`select public.put_site_read('acme.co', now(), $1::jsonb)`, [pages(["https://acme.co/"])]);
  if ((await scalar<number>(`select count(*)::int as v from site_reads where domain = 'acme.co'`)) === 1) ok("a new read replaces the domain's pages");
  else fail("a new read replaces the domain's pages", "old pages kept");

  await db.query(`insert into site_reads (domain, url, kind, markdown, content_hash, read_at) values ('old.co', 'https://old.co/', 'home', 'x', 'h', now() - interval '8 days')`);
  await db.query(`select public.put_site_read('new.co', now(), $1::jsonb)`, [pages(["https://new.co/"])]);
  if ((await scalar<number>(`select count(*)::int as v from site_reads where domain = 'old.co'`)) === 0) ok("any write removes rows older than 7 days, for every domain");
  else fail("any write removes rows older than 7 days", "still there");

  await expectRejectTx(db, "a page kind outside the list is refused", `insert into site_reads (domain, url, kind, markdown, content_hash) values ('acme.co', 'https://acme.co/x', 'random', 'x', 'h')`);

  /* No session can see which domains anyone is reading, or write to the cache. */
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true)`);
  if ((await scalar<number>(`select count(*)::int as v from site_reads`)) === 0) ok("a signed-in user sees no row of site_reads");
  else fail("a signed-in user sees no row of site_reads", "rows visible");
  await expectRejectTx(db, "nor writes one", `insert into site_reads (domain, url, kind, markdown, content_hash) values ('x.co', 'https://x.co/', 'home', 'x', 'h')`);
  await expectRejectTx(db, "nor call put_site_read", `select public.put_site_read('x.co', now(), '[]'::jsonb)`);
  await db.exec("reset role");

  if ((await scalar<boolean>(`select public.migration_0095_applied() as v`)) === true) ok("migration_0095_applied()");
  else fail("migration_0095_applied()", "missing");
  await db.exec("rollback");
}
