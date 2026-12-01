/** Learning experiments (0081): state follows the subject, counts are honest, verdicts notify, tenants stay apart. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0081 — learning experiments");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";

  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  const scalar = async <T>(sql: string, params: unknown[] = []) =>
    ((await db.query<{ v: T }>(sql, params)).rows[0]?.v ?? null) as T | null;
  const check = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

  const newRule = () =>
    scalar<string>(
      `insert into scoring_rules (org_id, name, expression, effect, weight, origin, is_active)
       values ($1, 'Boost fintech', '{"field":"company.industry","op":"equals","value":"fintech"}', 'adjust', 10, 'learned', false)
       returning id as v`,
      [A],
    );
  const newExperiment = (subjectType: string, subjectId: string, design: string, status = "pending") =>
    scalar<string>(
      `insert into learning_experiments (org_id, subject_type, subject_id, subject_snapshot, design, hypothesis,
         metric, predicted_direction, holdout_pct, status, started_at)
       values ($1, $2, $3, '{"name":"Boost fintech"}', $4, 'Fintech converts better.', 'positive', 'up', 20, $5,
         case when $5 = 'pending' then null else now() end)
       returning id as v`,
      [A, subjectType, subjectId, design, status],
    );
  const status = (id: string) => scalar<string>(`select status as v from learning_experiments where id = $1`, [id]);

  // Activation starts the experiment; deactivation closes it.
  await db.exec("begin");
  await engine();
  const rule = (await newRule())!;
  const exp = (await newExperiment("scoring_rule", rule, "segment"))!;
  check("an approved rule's experiment waits for activation", await status(exp), "pending");
  await db.query(`update scoring_rules set is_active = true where id = $1`, [rule]);
  check("activating the rule starts it", await status(exp), "running");
  check("with a start time", await scalar<boolean>(`select started_at is not null as v from learning_experiments where id = $1`, [exp]), true);
  await as(OWNER_A);
  await db.query(`update scoring_rules set is_active = false where id = $1`, [rule]);
  await engine();
  check("switching a running rule off cancels its experiment", await status(exp), "cancelled");
  check("and records who did it", await scalar<string>(`select decided_by::text as v from learning_experiments where id = $1`, [exp]), OWNER_A);
  await db.exec("rollback");

  // A rule with a verdict, switched off, is reverted rather than cancelled.
  await db.exec("begin");
  await engine();
  const judged = (await newRule())!;
  await db.query(`update scoring_rules set is_active = true where id = $1`, [judged]);
  const judgedExp = (await newExperiment("scoring_rule", judged, "segment", "inconclusive"))!;
  await db.query(`update scoring_rules set deleted_at = now() where id = $1`, [judged]);
  check("deleting a rule with a verdict reverts its experiment", await status(judgedExp), "reverted");
  await db.exec("rollback");

  // One open experiment per subject; designs fit subjects.
  await db.exec("begin");
  await engine();
  const once = (await newRule())!;
  await newExperiment("scoring_rule", once, "segment");
  await db.exec("savepoint s");
  try {
    await newExperiment("scoring_rule", once, "segment");
    fail("a second open experiment on one rule is refused", "accepted");
  } catch {
    ok("a second open experiment on one rule is refused");
  }
  await db.exec("rollback to savepoint s");
  try {
    await newExperiment("memory", once, "segment");
    fail("a memory cannot be tested with the segment design", "accepted");
  } catch {
    ok("a memory cannot be tested with the segment design");
  }
  await db.exec("rollback");

  // Counting: only matured exposures, only conversions inside the window.
  await db.exec("begin");
  await engine();
  const counted = (await newRule())!;
  await db.query(`update scoring_rules set is_active = true where id = $1`, [counted]);
  const countedExp = (await scalar<string>(`select id as v from learning_experiments where subject_id = $1`, [counted])) ?? (await newExperiment("scoring_rule", counted, "segment", "running"))!;
  const opp = async (n: number) => {
    const company = await scalar<string>(
      `insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id as v`,
      [A, `exp-${n}.test`, `Exp ${n}`],
    );
    return (await scalar<string>(`insert into opportunities (org_id, company_id, priority_reason) values ($1, $2, 'Test.') returning id as v`, [A, company]))!;
  };
  const expose = (o: string, arm: string, daysAgo: number) =>
    db.query(
      `insert into experiment_exposures (experiment_id, opportunity_id, org_id, arm, first_exposed_at)
       values ($1, $2, $3, $4, now() - make_interval(days => $5))`,
      [countedExp, o, A, arm, daysAgo],
    );
  const outcome = (o: string, kind: string, daysAgo: number) =>
    db.query(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, $3, now() - make_interval(days => $4))`, [A, o, kind, daysAgo]);
  const [c1, c2, c3, b1, b2, young] = [await opp(1), await opp(2), await opp(3), await opp(4), await opp(5), await opp(6)];
  await expose(c1, "control", 40); await outcome(c1, "meeting", 35); // converted (a meeting is a positive reply and more)
  await expose(c2, "control", 40); await outcome(c2, "reply", 35);   // a plain reply is not positive
  await expose(c3, "control", 80); await outcome(c3, "positive", 5); // outside the 30-day window
  await expose(b1, "baseline", 40); await outcome(b1, "positive", 45); // before the exposure
  await expose(b2, "baseline", 40);
  await expose(young, "control", 3); await outcome(young, "won", 1); // not matured
  const rows = (await db.query<{ arm: string; exposed: number; converted: number; pending: number }>(
    `select arm, exposed, converted, pending from experiment_counts($1) order by arm`, [countedExp])).rows;
  check("counts per arm: matured exposures, conversions inside the window, young ones pending", rows, [
    { arm: "baseline", exposed: 2, converted: 0, pending: 0 },
    { arm: "control", exposed: 3, converted: 1, pending: 1 },
  ]);
  await db.exec("rollback");

  // Verdicts notify the people who decide.
  await db.exec("begin");
  await engine();
  const noted = (await newRule())!;
  const notedExp = (await newExperiment("scoring_rule", noted, "segment", "running"))!;
  await db.query(`update learning_experiments set status = 'supported' where id = $1`, [notedExp]);
  check("a supported verdict asks the owner to decide",
    await scalar<number>(`select count(*)::int as v from notifications where kind = 'experiment_verdict' and subject_id = $1 and user_id = $2 and priority = 'action'`, [notedExp, OWNER_A]), 1);
  check("and not a viewer", await scalar<number>(`select count(*)::int as v from notifications where subject_id = $1 and user_id = $2`, [notedExp, VIEWER_A]), 0);
  check("linking to the Learn screen", await scalar<string>(`select href as v from notifications where subject_id = $1 limit 1`, [notedExp]), "/org-a/learn#experiments");
  await db.query(
    `update learning_experiments set status = 'reverted', decided_at = now(), decided_by = null,
       result = '{"verdict":"harmful"}' where id = $1`, [notedExp]);
  check("an automatic revert is announced as one",
    await scalar<number>(`select count(*)::int as v from notifications where subject_id = $1 and title like '%reverted automatically%'`, [notedExp]), 1);
  await db.exec("rollback");

  // A memory paused closes its experiment.
  await db.exec("begin");
  await engine();
  const memory = (await scalar<string>(
    `insert into memories (org_id, scope, content, source, origin, status) values ($1, 'organization', 'Keep it short.', 'derived', 'learned', 'active') returning id as v`, [A]))!;
  const memoryExp = (await newExperiment("memory", memory, "ab", "running"))!;
  await db.query(`update memories set status = 'paused' where id = $1`, [memory]);
  check("pausing a note under test cancels its experiment", await status(memoryExp), "cancelled");
  await db.exec("rollback");

  // Tenancy and roles.
  await db.exec("begin");
  await engine();
  const guarded = (await newRule())!;
  const guardedExp = (await newExperiment("scoring_rule", guarded, "segment", "running"))!;
  const someOpp = "0bbbbbbb-0000-0000-0000-00000000000a";
  await db.query(`insert into experiment_exposures (experiment_id, opportunity_id, org_id, arm) values ($1, $2, $3, 'control')`, [guardedExp, someOpp, A]);
  await as(OWNER_B);
  check("another workspace sees none of it",
    [await scalar<number>(`select count(*)::int as v from learning_experiments where id = $1`, [guardedExp]),
     await scalar<number>(`select count(*)::int as v from experiment_exposures where experiment_id = $1`, [guardedExp])], [0, 0]);
  await engine();
  await as(VIEWER_A);
  check("a viewer can read the ledger", await scalar<number>(`select count(*)::int as v from learning_experiments where id = $1`, [guardedExp]), 1);
  await db.query(`update learning_experiments set status = 'kept', decided_at = now() where id = $1`, [guardedExp]);
  await engine();
  check("but a viewer's decision changes nothing", await status(guardedExp), "running");
  await db.exec("rollback");

  await db.exec("begin");
  await engine();
  const sealed = (await newRule())!;
  const sealedExp = (await newExperiment("scoring_rule", sealed, "segment", "running"))!;
  await as(OWNER_A);
  await expectRejectTx(
    db,
    "a session cannot record exposures, even its own workspace's owner",
    `insert into experiment_exposures (experiment_id, opportunity_id, org_id, arm) values ($1, $2, $3, 'control')`,
    [sealedExp, "0bbbbbbb-0000-0000-0000-00000000000a", A],
  );
  await expectRejectTx(db, "a session cannot call the counting function", `select * from experiment_counts($1)`, [sealedExp]);
  await db.exec("rollback");
  check("migration_0081_applied answers", await scalar<boolean>(`select migration_0081_applied() as v`), true);
}
