/** OUT-001: the per-company contact cap is enforced; AI-106: scores keep the model's priority (0096). */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0096 — max_contacts_per_company, enforced by can_contact");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const verdict = async (email: string) =>
    (await db.query<{ allowed: boolean; reason: string; detail: Record<string, number> }>(
      `select allowed, reason, detail from public.can_contact($1, $2)`,
      [A, email],
    )).rows[0];

  await db.exec("begin");
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  await db.query(`update organizations set max_contacts_per_company = 2, min_days_between_contacts = 0 where id = $1`, [A]);

  const company = await scalar<string>(
    `insert into companies (org_id, canonical_domain, name) values ($1, 'capped.test', 'Capped') returning id as v`, [A]);
  const opp = await scalar<string>(
    `insert into opportunities (org_id, company_id, priority_reason) values ($1, $2, 'test') returning id as v`, [A, company]);
  const thread = await scalar<string>(`insert into threads (org_id, opportunity_id) values ($1, $2) returning id as v`, [A, opp]);
  const sent = async (to: string, daysAgo = 1) =>
    db.query(
      `insert into messages (org_id, thread_id, direction, to_email, subject, body_text, sent_at, provider_message_id)
       values ($1, $2, 'outbound', $3, 's', 'b', now() - make_interval(days => $4), gen_random_uuid()::text)`,
      [A, thread, to, daysAgo],
    );

  /* A person on file at that company, with an address on another domain. */
  const person = await scalar<string>(
    `insert into people (org_id, company_id, first_name) values ($1, $2, 'Dana') returning id as v`, [A, company]);
  await db.query(`insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', 'dana@gmail.test')`, [A, person]);

  await sent("one@capped.test");
  if ((await verdict("two@capped.test"))?.allowed) ok("under the cap, a second person may be written to");
  else fail("under the cap, a second person may be written to", JSON.stringify(await verdict("two@capped.test")));

  await sent("two@capped.test");
  const third = await verdict("three@capped.test");
  if (third && !third.allowed && third.reason === "company_saturated" && third.detail.contacted30d === 2 && third.detail.cap === 2)
    ok("at the cap, a third person at the company is refused, with the count and the cap");
  else fail("at the cap, a third person is refused", JSON.stringify(third));

  const dana = await verdict("dana@gmail.test");
  if (dana && !dana.allowed && dana.reason === "company_saturated") ok("the company is found through the person's record, whatever the address's domain");
  else fail("the company is found through the person's record", JSON.stringify(dana));

  if ((await verdict("One@Capped.test"))?.allowed) ok("somebody already written to stays reachable");
  else fail("somebody already written to stays reachable", JSON.stringify(await verdict("one@capped.test")));

  if ((await verdict("someone@elsewhere.test"))?.allowed) ok("an address at no known company is not capped");
  else fail("an address at no known company is not capped", "refused");

  await db.query(`update messages set sent_at = now() - interval '31 days' where to_email = 'two@capped.test'`);
  if ((await verdict("three@capped.test"))?.allowed) ok("a contact older than 30 days no longer counts");
  else fail("a contact older than 30 days no longer counts", JSON.stringify(await verdict("three@capped.test")));

  await db.query(`insert into suppressions (org_id, kind, value, reason, source) values ($1, 'email', 'three@capped.test', 'x', 'manual')`, [A]);
  if ((await verdict("three@capped.test"))?.reason === "suppressed") ok("suppression is still checked first");
  else fail("suppression is still checked first", JSON.stringify(await verdict("three@capped.test")));

  /* AI-106: the model's own priority on a score. */
  await db.query(`insert into opportunity_scores (org_id, opportunity_id, model_version, explanation, score, model_score, model_priority, computed_reason) values ($1, $2, 'test', 'e', 60, 50, 'warm', 'new_evidence')`, [A, opp]);
  if ((await scalar<string>(`select model_priority as v from opportunity_scores where opportunity_id = $1`, [opp])) === "warm")
    ok("a score keeps the model's priority beside its number");
  else fail("a score keeps the model's priority", "missing");
  await expectRejectTx(db, "a priority outside the four is refused",
    `insert into opportunity_scores (org_id, opportunity_id, model_version, explanation, score, model_priority, computed_reason) values ('${A}', '${opp}', 'test', 'e', 1, 'urgent', 'manual')`);

  if ((await scalar<boolean>(`select public.migration_0096_applied() as v`)) === true) ok("migration_0096_applied()");
  else fail("migration_0096_applied()", "missing");
  await db.exec("rollback");
}
