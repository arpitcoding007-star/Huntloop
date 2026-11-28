/** The discovery pipeline: in-flight sends, resolution, the breaker, company identity and merges, the ICP, failed searches and erasure (0011–0017, 0050). */
import { db, ok, fail, expectRejectTx, ORG_A, SUBJ } from "./harness.ts";

{
  await db.exec("begin");
  const M1 = "d0000000-0000-0000-0000-0000000050a1";
  const M2 = "d0000000-0000-0000-0000-0000000050a2";
  const claim = async (email: string, message: string) =>
    (await db.query<{ ok: boolean }>(`select public.claim_contact_lane($1, $2, $3) as ok`, [ORG_A, email, message]))
      .rows[0]?.ok;

  if ((await claim("Pat@Example.test", M1)) === true) ok("the first message takes the lane");
  else fail("the first message takes the lane", "refused");
  if ((await claim(" pat@example.test", M2)) === false) ok("a second message to the same address waits");
  else fail("a second message to the same address waits", "allowed");
  if ((await claim("pat@example.test", M1)) === true) ok("the holder may claim again (a retry)");
  else fail("the holder may claim again (a retry)", "refused");
  if ((await claim("sam@example.test", M2)) === true) ok("another address is its own lane");
  else fail("another address is its own lane", "refused");

  await db.query(`select public.release_contact_lane($1, $2)`, [ORG_A, M1]);
  if ((await claim("pat@example.test", M2)) === true) ok("a released lane is free at once");
  else fail("a released lane is free at once", "refused");

  await db.query(`update contact_send_lanes set claimed_at = now() - interval '11 minutes'`);
  if ((await claim("pat@example.test", M1)) === true) ok("a lane older than ten minutes is stale");
  else fail("a lane older than ten minutes is stale", "refused");

  await db.exec("rollback");
}

console.log("\n0050 — every new company is resolved and profiled (FLOW-106)");
{
  await db.exec("begin");
  const C = "c0000000-0000-0000-0000-0000000050c1";
  const queued = async () =>
    (
      await db.query<{ job_name: string }>(
        `select job_name from job_executions
          where payload->>'companyId' = $1 or payload->>'entityId' = $1
          order by job_name`,
        [C],
      )
    ).rows.map((r) => r.job_name);

  await db.query(
    `insert into companies (id, org_id, canonical_domain, name) values ($1, $2, 'added-50.test', 'Added Co')`,
    [C, ORG_A],
  );
  const added = await queued();
  if (added.join() === "profile_company,resolve_entity") ok("a company added by any path queues both");
  else fail("a company added by any path queues both", JSON.stringify(added));

  await db.query(`update companies set name = 'Renamed' where id = $1`, [C]);
  if ((await queued()).length === 2) ok("an ordinary update queues nothing more");
  else fail("an ordinary update queues nothing more", JSON.stringify(await queued()));

  await db.query(`update job_executions set status = 'succeeded' where payload->>'companyId' = $1 or payload->>'entityId' = $1`, [C]);
  await db.query(`update companies set deleted_at = now() where id = $1`, [C]);
  await db.query(`update companies set deleted_at = null where id = $1`, [C]);
  if ((await queued()).length === 4) ok("a restored company is looked at again");
  else fail("a restored company is looked at again", JSON.stringify(await queued()));

  await db.exec("rollback");
}

console.log("\n0011 — the breaker counts the right failures");
{
  await db.exec("begin");

  for (let i = 0; i < 4; i++) {
    await db.query(
      `select public.record_provider_call($1, 'company.search', 'apollo', 'h', 'failed', 0, 500, null, 1, 'boom')`,
      [ORG_A],
    );
  }
  const four = await db.query<{ open_until: string | null }>(
    `select open_until from provider_breakers where org_id = $1 and provider = 'apollo'`,
    [ORG_A],
  );
  if (four.rows[0]?.open_until === null) ok("four failures do not open the circuit");
  else fail("four failures do not open the circuit", JSON.stringify(four.rows[0]));

  await db.query(
    `select public.record_provider_call($1, 'company.search', 'apollo', 'h', 'failed', 0, 500, null, 1, 'boom')`,
    [ORG_A],
  );
  const five = await db.query<{ open_until: string | null }>(
    `select open_until from provider_breakers where org_id = $1 and provider = 'apollo'`,
    [ORG_A],
  );
  if (five.rows[0]?.open_until !== null) ok("the fifth does");
  else fail("the fifth does", "circuit stayed closed");

  // A success closes it immediately. A breaker that needed a timer to
  // recover would keep a healthy vendor offline after one bad minute.
  await db.query(
    `select public.record_provider_call($1, 'company.search', 'apollo', 'h', 'ok', 1)`,
    [ORG_A],
  );
  const healed = await db.query<{ open_until: string | null; consecutive_failures: number }>(
    `select open_until, consecutive_failures from provider_breakers where org_id = $1 and provider = 'apollo'`,
    [ORG_A],
  );
  if (healed.rows[0]?.open_until === null && Number(healed.rows[0]?.consecutive_failures) === 0) {
    ok("and one success closes it again");
  } else {
    fail("and one success closes it again", JSON.stringify(healed.rows[0]));
  }

  // 429 is the provider working correctly. Opening a circuit on it would take
  // the system offline for obeying a rate limit.
  await db.query(
    `select public.record_provider_call($1, 'company.search', 'apollo', 'h', 'rate_limited', 0, 429)`,
    [ORG_A],
  );
  const limited = await db.query<{ consecutive_failures: number }>(
    `select consecutive_failures from provider_breakers where org_id = $1 and provider = 'apollo'`,
    [ORG_A],
  );
  if (Number(limited.rows[0]?.consecutive_failures) === 0) {
    ok("a 429 is not a transport failure and does not count toward it");
  } else {
    fail("a 429 is not a transport failure and does not count toward it", JSON.stringify(limited.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0012 — one company, however it was found");
{
  await db.exec("begin");

  // The fixtures are inserted *after* the migrations run, so the backfill in
  // `0012` saw an empty table — which is exactly the situation of any company
  // created from now on. Writing the domain row is the application's job, in
  // `upsertCompany`, and this asserts the shape that has to hold rather than
  // a backfill that could not have covered these rows.
  const before = await db.query<{ n: number }>(
    `select count(*)::int as n from company_domains where org_id = $1`,
    [ORG_A],
  );
  if (before.rows[0]?.n === 0) {
    ok("a company created after 0012 has no domain row until something writes one");
  } else {
    fail("a company created after 0012 has no domain row until something writes one", JSON.stringify(before.rows[0]));
  }

  await db.query(
    `insert into company_domains (org_id, company_id, domain, kind, asserted_by, confidence)
     values ($1, $2, 'alphio.ai', 'primary', 'test', 'high')`,
    [ORG_A, SUBJ],
  );

  const byDomain = await db.query<{ company_id: string; matched_on: string }>(
    `select company_id, matched_on from public.resolve_company($1, 'alphio.ai')`,
    [ORG_A],
  );
  if (byDomain.rows[0]?.company_id === SUBJ && byDomain.rows[0]?.matched_on === "domain") {
    ok("an exact domain resolves to the company that owns it");
  } else {
    fail("an exact domain resolves to the company that owns it", JSON.stringify(byDomain.rows[0]));
  }

  // The whole point: a provider returning a second domain for a company we
  // already have must resolve, not duplicate.
  await db.query(
    `insert into company_domains (org_id, company_id, domain, kind, asserted_by)
     values ($1, $2, 'www-alphio.com', 'alternate', 'provider:apollo')`,
    [ORG_A, SUBJ],
  );
  const alt = await db.query<{ company_id: string }>(
    `select company_id from public.resolve_company($1, 'www-alphio.com')`,
    [ORG_A],
  );
  if (alt.rows[0]?.company_id === SUBJ) ok("and so does an alternate domain");
  else fail("and so does an alternate domain", JSON.stringify(alt.rows[0]));

  await db.query(
    `insert into external_ids (org_id, entity_type, entity_id, provider, provider_id)
     values ($1, 'company', $2, 'apollo', 'org_123')`,
    [ORG_A, SUBJ],
  );
  const byProvider = await db.query<{ company_id: string; matched_on: string }>(
    `select company_id, matched_on from public.resolve_company($1, null, 'apollo', 'org_123')`,
    [ORG_A],
  );
  if (byProvider.rows[0]?.company_id === SUBJ && byProvider.rows[0]?.matched_on === "provider_id") {
    ok("a provider id resolves when the domain is unknown");
  } else {
    fail("a provider id resolves when the domain is unknown", JSON.stringify(byProvider.rows[0]));
  }

  // A domain we have never seen resolves to nothing, rather than to the
  // nearest thing. Silence is the correct answer and a wrong match is the
  // expensive one.
  const miss = await db.query(`select * from public.resolve_company($1, 'unrelated.example')`, [ORG_A]);
  if (miss.rows.length === 0) ok("an unknown domain resolves to nothing rather than to something near it");
  else fail("an unknown domain resolves to nothing rather than to something near it", JSON.stringify(miss.rows));

  await db.exec("rollback");
}

console.log("\n0012 — a merge moves everything, and cannot cross a tenant");
{
  await db.exec("begin");

  await db.query(
    `insert into companies (id, org_id, canonical_domain, name)
     values ('c0000000-0000-0000-0000-0000000000dd', $1, 'alphio-dup.ai', 'Alphio (dup)')`,
    [ORG_A],
  );
  await db.query(
    `insert into company_domains (org_id, company_id, domain, kind)
     values ($1, 'c0000000-0000-0000-0000-0000000000dd', 'alphio-dup.ai', 'primary')`,
    [ORG_A],
  );
  await db.query(
    `insert into people (org_id, company_id, first_name, last_name)
     values ($1, 'c0000000-0000-0000-0000-0000000000dd', 'Dup', 'Person')`,
    [ORG_A],
  );

  const merge = await db.query<{ merge_companies: string }>(
    `select public.merge_companies($1, $2, 'c0000000-0000-0000-0000-0000000000dd', 'same company') as merge_companies`,
    [ORG_A, SUBJ],
  );
  if (merge.rows[0]?.merge_companies) ok("a merge returns its record id");
  else fail("a merge returns its record id", JSON.stringify(merge.rows[0]));

  const moved = await db.query<{ n: number }>(
    `select count(*)::int as n from people where org_id = $1 and company_id = $2 and first_name = 'Dup'`,
    [ORG_A, SUBJ],
  );
  if (moved.rows[0]?.n === 1) ok("the loser's people move to the winner");
  else fail("the loser's people move to the winner", JSON.stringify(moved.rows[0]));

  // The domain follows, demoted. Two primaries would break the partial index
  // and make the display name depend on row order.
  const domains = await db.query<{ kind: string }>(
    `select kind from company_domains where org_id = $1 and domain = 'alphio-dup.ai'`,
    [ORG_A],
  );
  if (domains.rows[0]?.kind === "alternate") ok("and its primary domain follows as an alternate");
  else fail("and its primary domain follows as an alternate", JSON.stringify(domains.rows[0]));

  // The loser is soft-deleted with a pointer, not removed. An old link, an
  // old job payload and an external reference all still resolve.
  const loser = await db.query<{ deleted_at: string | null; merged_into_id: string | null }>(
    `select deleted_at, merged_into_id from companies where id = 'c0000000-0000-0000-0000-0000000000dd'`,
  );
  if (loser.rows[0]?.deleted_at && loser.rows[0]?.merged_into_id === SUBJ) {
    ok("the loser survives, soft-deleted, pointing at the winner");
  } else {
    fail("the loser survives, soft-deleted, pointing at the winner", JSON.stringify(loser.rows[0]));
  }

  await db.exec("rollback");
}

// The most important test in this block. A merge that accepted a company from
// another org would move that org's people, evidence and opportunities under
// this org's row — a cross-tenant write with no RLS to stop it, because the
// function is SECURITY DEFINER and RLS does not apply to it at all.
{
  await db.exec("begin");
  await expectRejectTx(
    db,
    "a merge naming another tenant's company is refused",
    `select public.merge_companies('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'c0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-00000000000b', 'attack')`,
  );

  await expectRejectTx(
    db,
    "and a merge of a company with itself is refused",
    `select public.merge_companies('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'c0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-00000000000a', 'nonsense')`,
  );
  await db.exec("rollback");
}

console.log("\n0013 — the ICP shape cannot silently disagree with its readers");
{
  await db.exec("begin");
  await db.query(
    `insert into icps (id, org_id, name, criteria)
     values ('11111111-0000-0000-0000-0000000000ac', $1, 'Test ICP',
             '{"segments":["Fintech"],"sizes":["11-50"]}'::jsonb)`,
    [ORG_A],
  );
  ok("a profile using the v1 key names is accepted unchanged");

  // The `ICP-01` failure, made impossible: a writer that never read the
  // schema puts an unrecognised key in, every reader silently sees an empty
  // profile, and the model judges every company against nothing.
  await expectRejectTx(
    db,
    "a profile with an unrecognised criteria key is rejected rather than silently ignored",
    `insert into icps (org_id, name, criteria)
     values ($1, 'Bad ICP', '{"industires":["Fintech"]}'::jsonb)`,
    [ORG_A],
  );

  await expectRejectTx(
    db,
    "and criteria that is not an object is rejected",
    `insert into icps (org_id, name, criteria) values ($1, 'Bad ICP 2', '["fintech"]'::jsonb)`,
    [ORG_A],
  );

  const v = await db.query<{ version: number; n: number }>(
    `select version, (select count(*)::int from icp_versions where icp_id = '11111111-0000-0000-0000-0000000000ac') as n
     from icps where id = '11111111-0000-0000-0000-0000000000ac'`,
  );
  // A profile created after 0013 has no version until something bumps it —
  // the backfill only covered rows that existed. Asserted so the behaviour is
  // deliberate rather than discovered later.
  if (v.rows[0]?.n === 0) ok("a new profile has no version until one is written");
  else fail("a new profile has no version until one is written", JSON.stringify(v.rows[0]));

  await db.query(
    `select public.bump_icp_version($1, '11111111-0000-0000-0000-0000000000ac', '{"reason":"test"}'::jsonb, 60)`,
    [ORG_A],
  );
  await db.query(
    `select public.bump_icp_version($1, '11111111-0000-0000-0000-0000000000ac', '{"reason":"test 2"}'::jsonb, 65)`,
    [ORG_A],
  );
  const after = await db.query<{ version: number; quality_score: number; n: number }>(
    `select i.version, i.quality_score,
            (select count(*)::int from icp_versions where icp_id = i.id) as n
     from icps i where i.id = '11111111-0000-0000-0000-0000000000ac'`,
  );
  if (
    Number(after.rows[0]?.version) === 2 &&
    after.rows[0]?.n === 2 &&
    Number(after.rows[0]?.quality_score) === 65
  ) {
    ok("bumping twice produces two immutable snapshots and one current pointer");
  } else {
    fail("bumping twice produces two immutable snapshots and one current pointer", JSON.stringify(after.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0014 — a failed search is never an empty market");
{
  await db.exec("begin");
  await db.query(
    `insert into discovery_queries (id, org_id, name, filters, filters_hash)
     values ('d0000000-0000-0000-0000-0000000000a1', $1, 'Fintech', '{}'::jsonb, 'hash1')`,
    [ORG_A],
  );

  // A provider run must name the query that produced it. A row with neither
  // a query nor a source cannot be rendered or resumed.
  await expectRejectTx(
    db,
    "a provider run with no query is rejected",
    `insert into discovery_runs (org_id, channel) values ($1, 'provider')`,
    [ORG_A],
  );

  await db.query(
    `insert into discovery_runs (id, org_id, channel, query_id, status)
     values ('d0000000-0000-0000-0000-0000000000b1', $1, 'provider', 'd0000000-0000-0000-0000-0000000000a1', 'running')`,
    [ORG_A],
  );

  // Two live runs of one query is two identical paid searches.
  await expectRejectTx(
    db,
    "a second live run of the same query is rejected",
    `insert into discovery_runs (org_id, channel, query_id, status)
     values ($1, 'provider', 'd0000000-0000-0000-0000-0000000000a1', 'queued')`,
    [ORG_A],
  );

  await db.query(
    `insert into discovery_results (org_id, run_id, provider, provider_id, raw_domain, outcome)
     values ($1, 'd0000000-0000-0000-0000-0000000000b1', 'apollo', 'p1', 'a.test', 'new'),
            ($1, 'd0000000-0000-0000-0000-0000000000b1', 'apollo', 'p2', 'b.test', 'matched'),
            ($1, 'd0000000-0000-0000-0000-0000000000b1', 'apollo', 'p3', 'c.test', 'excluded')`,
    [ORG_A],
  );

  // The same organization on page 1 and page 3 counts once.
  await expectRejectTx(
    db,
    "the same provider id twice in one run is rejected",
    `insert into discovery_results (org_id, run_id, provider, provider_id, outcome)
     values ($1, 'd0000000-0000-0000-0000-0000000000b1', 'apollo', 'p1', 'new')`,
    [ORG_A],
  );

  await db.query(
    `select public.finish_discovery_run('d0000000-0000-0000-0000-0000000000b1', 'partial', 'credit_budget', null, 'page-3', 900)`,
  );
  const run = await db.query<{
    status: string; results_returned: number; companies_new: number;
    results_excluded: number; total_available: number; page_cursor: string;
  }>(
    `select status, results_returned, companies_new, results_excluded, total_available, page_cursor
     from discovery_runs where id = 'd0000000-0000-0000-0000-0000000000b1'`,
  );
  const r = run.rows[0];
  if (
    r?.status === "partial" &&
    Number(r.results_returned) === 3 &&
    Number(r.companies_new) === 1 &&
    Number(r.results_excluded) === 1 &&
    Number(r.total_available) === 900 &&
    r.page_cursor === "page-3"
  ) {
    ok("a budget-stopped run is `partial`, keeps its results, and stays resumable");
  } else {
    fail("a budget-stopped run is `partial`, keeps its results, and stays resumable", JSON.stringify(r));
  }

  // Counts are derived, so running the finisher twice is harmless — which is
  // what lets the handler be safely re-run.
  await db.query(
    `select public.finish_discovery_run('d0000000-0000-0000-0000-0000000000b1', 'partial', 'credit_budget')`,
  );
  const again = await db.query<{ results_returned: number }>(
    `select results_returned from discovery_runs where id = 'd0000000-0000-0000-0000-0000000000b1'`,
  );
  if (Number(again.rows[0]?.results_returned) === 3) ok("and finishing it twice changes nothing");
  else fail("and finishing it twice changes nothing", JSON.stringify(again.rows[0]));

  await db.exec("rollback");
}

console.log("\n0017 — a contact cannot be pestered, and erasure cannot un-suppress");
{
  await db.exec("begin");

  const fresh = await db.query<{ allowed: boolean; reason: string }>(
    `select allowed, reason from public.can_contact($1, 'New.Person@Example.com')`,
    [ORG_A],
  );
  if (fresh.rows[0]?.allowed === true) ok("a never-contacted address is allowed");
  else fail("a never-contacted address is allowed", JSON.stringify(fresh.rows[0]));

  await db.query(`select public.record_contact_send($1, 'New.Person@Example.com')`, [ORG_A]);

  // The address is normalized on both sides, so a differently-cased copy of
  // the same person does not get a second email today.
  const tooSoon = await db.query<{ allowed: boolean; reason: string }>(
    `select allowed, reason from public.can_contact($1, 'new.person@example.com')`,
    [ORG_A],
  );
  if (tooSoon.rows[0]?.allowed === false && tooSoon.rows[0]?.reason === "too_soon") {
    ok("and is refused immediately afterwards, case-insensitively");
  } else {
    fail("and is refused immediately afterwards, case-insensitively", JSON.stringify(tooSoon.rows[0]));
  }

  // A reply lifts the cadence cap: answering someone who wrote to you is not
  // cold outreach.
  await db.query(`select public.record_contact_reply($1, 'new.person@example.com')`, [ORG_A]);
  const replied = await db.query<{ allowed: boolean }>(
    `select allowed from public.can_contact($1, 'new.person@example.com')`,
    [ORG_A],
  );
  if (replied.rows[0]?.allowed === true) ok("a reply lifts the cadence cap");
  else fail("a reply lifts the cadence cap", JSON.stringify(replied.rows[0]));

  // The trap: erasure must not make somebody contactable again.
  await db.query(
    `insert into people (id, org_id, company_id, first_name, last_name)
     values ('e0000000-0000-0000-0000-0000000000c1', $1, $2, 'Erase', 'Me')`,
    [ORG_A, SUBJ],
  );
  await db.query(
    `insert into contact_points (org_id, person_id, kind, value)
     values ($1, 'e0000000-0000-0000-0000-0000000000c1', 'email', 'erase@example.com')`,
    [ORG_A],
  );

  await db.query(`select public.erase_contact($1, 'erase@example.com')`, [ORG_A]);

  const gone = await db.query<{ n: number }>(
    `select count(*)::int as n from contact_points where org_id = $1 and value = 'erase@example.com'`,
    [ORG_A],
  );
  if (gone.rows[0]?.n === 0) ok("erasure removes the address");
  else fail("erasure removes the address", JSON.stringify(gone.rows[0]));

  const stillBlocked = await db.query<{ allowed: boolean; reason: string }>(
    `select allowed, reason from public.can_contact($1, 'erase@example.com')`,
    [ORG_A],
  );
  if (stillBlocked.rows[0]?.allowed === false && stillBlocked.rows[0]?.reason === "suppressed") {
    ok("and the person stays suppressed afterwards — the whole point");
  } else {
    fail("and the person stays suppressed afterwards — the whole point", JSON.stringify(stillBlocked.rows[0]));
  }

  // The residue is a hash, so the suppression works without the system still
  // holding the address it was asked to forget.
  const residue = await db.query<{ value: string; is_erasure_residue: boolean }>(
    `select value, is_erasure_residue from suppressions where org_id = $1 and is_erasure_residue = true`,
    [ORG_A],
  );
  if (
    residue.rows[0]?.is_erasure_residue === true &&
    !String(residue.rows[0]?.value).includes("@")
  ) {
    ok("and what remains is a hash rather than the address");
  } else {
    fail("and what remains is a hash rather than the address", JSON.stringify(residue.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0016 — a disagreement is recorded, and agreement is not");
