/** The learning loop, finished (0082): habits as subjects, edits end a test, guardrail counts, score calibration, drift notices. */
import { db, ok, fail, expectRejectTx } from "./harness.ts";

console.log("\n0082 — guardrails, hand-written rules, drift, habits");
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
  const refused = async (name: string, sql: string, params: unknown[] = []) => {
    await db.exec("savepoint s");
    try {
      await db.query(sql, params);
      fail(name, "accepted");
    } catch {
      ok(name);
    }
    await db.exec("rollback to savepoint s");
  };
  const status = (id: string) => scalar<string>(`select status as v from learning_experiments where id = $1`, [id]);
  const habitExperiment = (key: string, status = "running") =>
    scalar<string>(
      `insert into learning_experiments (org_id, subject_type, subject_key, subject_snapshot, design, hypothesis,
         metric, predicted_direction, holdout_pct, status, started_at)
       values ($1, 'habit', $2, '{"name":"Short first emails"}', 'ab', 'Short drafts get more replies.', 'reply', 'up', 20, $3, now())
       returning id as v`,
      [A, key, status],
    );
  const habit = (user: string, key: string, origin = "learned") =>
    scalar<string>(
      `insert into memories (org_id, scope, scope_id, key, content, source, origin, status)
       values ($1, 'user', $2, $3, 'Keeps first emails short.', $5, $4, 'active') returning id as v`,
      [A, user, key, origin, origin === 'stated' ? 'user' : 'derived'],
    );

  // Habits are named by key, and fit only the A/B design.
  await db.exec("begin");
  await engine();
  const h = (await habitExperiment("style.length.short"))!;
  check("a habit can be tested by its key, with no row id", await status(h), "running");
  await refused("a second open test of the same habit is refused", `insert into learning_experiments (org_id, subject_type, subject_key, design, hypothesis, metric, predicted_direction, holdout_pct)
     values ($1, 'habit', 'style.length.short', 'ab', 'x', 'reply', 'up', 20)`, [A]);
  await refused("a habit with a row id instead of a key is refused", `insert into learning_experiments (org_id, subject_type, subject_id, design, hypothesis, metric, predicted_direction, holdout_pct)
     values ($1, 'habit', gen_random_uuid(), 'ab', 'x', 'reply', 'up', 20)`, [A]);
  await refused("a rule with no row id is refused", `insert into learning_experiments (org_id, subject_type, subject_key, design, hypothesis, metric, predicted_direction, holdout_pct)
     values ($1, 'scoring_rule', 'k', 'segment', 'x', 'positive', 'up', 20)`, [A]);
  await refused("a habit cannot use the segment design", `insert into learning_experiments (org_id, subject_type, subject_key, design, hypothesis, metric, predicted_direction, holdout_pct)
     values ($1, 'habit', 'style.other', 'segment', 'x', 'reply', 'up', 20)`, [A]);
  await db.exec("rollback");

  // Reverting a habit pauses every learned copy, and only learned copies.
  await db.exec("begin");
  await engine();
  const mine = (await habit(OWNER_A, "style.length.short"))!;
  const theirs = (await habit(VIEWER_A, "style.length.short"))!;
  const stated = (await habit(VIEWER_A, "style.length.short", "stated"))!;
  const other = (await habit(OWNER_A, "style.signoff"))!;
  const reverted = (await habitExperiment("style.length.short"))!;
  await db.query(
    `update learning_experiments set status = 'reverted', decided_at = now(), result = '{"verdict":"harmful"}' where id = $1`,
    [reverted],
  );
  const memStatus = (id: string) => scalar<string>(`select status as v from memories where id = $1`, [id]);
  check("reverting a habit pauses it for everyone it was learned for", [await memStatus(mine), await memStatus(theirs)], ["paused", "paused"]);
  check("but not a habit a person stated themselves", await memStatus(stated), "active");
  check("nor a different habit", await memStatus(other), "active");
  check(
    "the people whose habit it was are told, at their Memory screen",
    await scalar<number>(
      `select count(*)::int as v from notifications where subject_id = $1 and href = '/org-a/memory' and title like '%reverted automatically%'`,
      [reverted],
    ),
    2,
  );
  await db.exec("rollback");

  await db.exec("begin");
  await engine();
  const quiet = (await habitExperiment("style.greeting"))!;
  await db.query(`update learning_experiments set status = 'kept', decided_at = now() where id = $1`, [quiet]);
  check("a habit kept automatically tells nobody", await scalar<number>(`select count(*)::int as v from notifications where subject_id = $1`, [quiet]), 0);
  await db.exec("rollback");

  // A kept habit, read per person: counts by person, and one person's exception.
  await db.exec("begin");
  await engine();
  const pooled = (await habitExperiment("style.pooled"))!;
  const ownerCopy = (await habit(OWNER_A, "style.pooled"))!;
  const viewerCopy = (await habit(VIEWER_A, "style.pooled"))!;
  const personOpp = async (n: number) => {
    const company = await scalar<string>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id as v`, [A, `p-${n}.test`, `P ${n}`]);
    return (await scalar<string>(`insert into opportunities (org_id, company_id, priority_reason) values ($1, $2, 'Test.') returning id as v`, [A, company]))!;
  };
  const exposeAs = async (user: string, arm: string, replied: boolean, n: number) => {
    const o = await personOpp(n);
    await db.query(
      `insert into experiment_exposures (experiment_id, opportunity_id, org_id, arm, user_id, first_exposed_at) values ($1, $2, $3, $4, $5, now() - interval '40 days')`,
      [pooled, o, A, arm, user],
    );
    if (replied) await db.query(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'reply', now() - interval '35 days')`, [A, o]);
  };
  await exposeAs(OWNER_A, "treatment", true, 1);
  await exposeAs(OWNER_A, "treatment", false, 2);
  await exposeAs(OWNER_A, "control", false, 3);
  await exposeAs(VIEWER_A, "control", true, 4);
  const perPerson = (await db.query(
    `select user_id::text as user_id, arm, exposed, converted from experiment_counts_by_user($1) order by user_id, arm`, [pooled])).rows;
  check("counts by person and arm", perPerson, [
    { user_id: OWNER_A, arm: "control", exposed: 1, converted: 0 },
    { user_id: OWNER_A, arm: "treatment", exposed: 2, converted: 1 },
    { user_id: VIEWER_A, arm: "control", exposed: 1, converted: 1 },
  ]);
  check("an exception pauses that person's copy only",
    await scalar<number>(`select experiment_habit_exception($1, $2, 'For your own drafts: 0% against 40%.') as v`, [pooled, VIEWER_A]), 1);
  check("and leaves everyone else's", [await memStatus(viewerCopy), await memStatus(ownerCopy)], ["paused", "active"]);
  check(
    "telling that person why, at their Memory screen",
    (await db.query(`select user_id::text as u, href, body from notifications where subject_id = $1`, [pooled])).rows,
    [{ u: VIEWER_A, href: "/org-a/memory", body: "For your own drafts: 0% against 40%." }],
  );
  check("a second exception for the same person changes nothing", await scalar<number>(`select experiment_habit_exception($1, $2, 'again') as v`, [pooled, VIEWER_A]), 0);
  const note = (await scalar<string>(
    `insert into learning_experiments (org_id, subject_type, subject_id, design, hypothesis, metric, predicted_direction, holdout_pct, status, started_at)
     values ($1, 'memory', gen_random_uuid(), 'ab', 'x', 'reply', 'up', 20, 'running', now()) returning id as v`, [A]))!;
  check("an exception is only for habits", await scalar<number>(`select experiment_habit_exception($1, $2, 'x') as v`, [note, OWNER_A]), 0);
  await db.exec("rollback");

  // Editing a rule under test ends the test.
  await db.exec("begin");
  await engine();
  const rule = (await scalar<string>(
    `insert into scoring_rules (org_id, name, expression, effect, weight, origin, is_active)
     values ($1, 'Boost fintech', '{"field":"company.industry","op":"equals","value":"fintech"}', 'adjust', 10, 'user', true)
     returning id as v`,
    [A],
  ))!;
  const tested = (await scalar<string>(
    `insert into learning_experiments (org_id, subject_type, subject_id, design, hypothesis, metric, predicted_direction, holdout_pct, status, started_at)
     values ($1, 'scoring_rule', $2, 'segment', 'Fintech converts better.', 'positive', 'up', 20, 'running', now()) returning id as v`,
    [A, rule],
  ))!;
  check("a person can test a rule they wrote (no finding)", await scalar<boolean>(`select finding_id is null as v from learning_experiments where id = $1`, [tested]), true);
  await db.query(`update scoring_rules set name = 'Boost fintech companies' where id = $1`, [rule]);
  check("renaming a rule under test leaves the test running", await status(tested), "running");
  await as(OWNER_A);
  await db.query(`update scoring_rules set weight = 25 where id = $1`, [rule]);
  await engine();
  check("changing its weight cancels the test", await status(tested), "cancelled");
  check(
    "saying why, and who",
    await scalar<string>(`select decision_note || '|' || decided_by::text as v from learning_experiments where id = $1`, [tested]),
    `The rule was edited while under test, so the test no longer describes it.|${OWNER_A}`,
  );
  await db.exec("rollback");

  // Guardrail counts: per contacted opportunity, inside the window.
  await db.exec("begin");
  await engine();
  const g = (await habitExperiment("style.guarded"))!;
  const opp = async (n: number) => {
    const company = await scalar<string>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id as v`, [A, `g-${n}.test`, `G ${n}`]);
    return (await scalar<string>(`insert into opportunities (org_id, company_id, priority_reason) values ($1, $2, 'Test.') returning id as v`, [A, company]))!;
  };
  const expose = (o: string, arm: string, daysAgo: number) =>
    db.query(
      `insert into experiment_exposures (experiment_id, opportunity_id, org_id, arm, first_exposed_at) values ($1, $2, $3, $4, now() - make_interval(days => $5))`,
      [g, o, A, arm, daysAgo],
    );
  const send = async (o: string, daysAgo: number, event?: string, eventDaysAgo = daysAgo) => {
    const m = await scalar<string>(
      `insert into messages (org_id, opportunity_id, direction, sent_at, provider_message_id)
       values ($1, $2, 'outbound', now() - make_interval(days => $3), gen_random_uuid()::text) returning id as v`,
      [A, o, daysAgo],
    );
    if (event) {
      await db.query(`insert into message_events (org_id, message_id, kind, occurred_at) values ($1, $2, $3, now() - make_interval(days => $4))`, [A, m, event, eventDaysAgo]);
    }
  };
  const [t1, t2, t3, t4, c1, c2, young] = [await opp(1), await opp(2), await opp(3), await opp(4), await opp(5), await opp(6), await opp(7)];
  await expose(t1, "treatment", 40); await send(t1, 38, "bounced");
  await expose(t2, "treatment", 40); await send(t2, 38, "unsubscribed"); await send(t2, 37, "complained");
  await expose(t3, "treatment", 40); await send(t3, 38);
  await expose(t4, "treatment", 40); // never contacted: not in the rate at all
  await expose(c1, "control", 40); await send(c1, 38, "delivered");
  await expose(c2, "control", 80); await send(c2, 5, "bounced"); // sent outside its window
  await expose(young, "treatment", 3); await send(young, 2, "bounced"); // not matured
  const rows = (await db.query(`select arm, contacted, incidents, bounced, unsubscribed, complained from experiment_guardrails($1) order by arm`, [g])).rows;
  check("guardrail counts: contacted units, any incident, each kind, matured and in-window only", rows, [
    { arm: "control", contacted: 1, incidents: 0, bounced: 0, unsubscribed: 0, complained: 0 },
    { arm: "treatment", contacted: 3, incidents: 2, bounced: 1, unsubscribed: 1, complained: 1 },
  ]);
  await db.exec("rollback");

  // Score calibration: each opportunity's first score, matured, converted in window.
  await db.exec("begin");
  await engine();
  const scored = async (n: number, score: number, daysAgo: number, outcome?: [string, number]) => {
    const company = await scalar<string>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id as v`, [A, `s-${n}.test`, `S ${n}`]);
    const o = (await scalar<string>(`insert into opportunities (org_id, company_id, priority_reason) values ($1, $2, 'Test.') returning id as v`, [A, company]))!;
    await db.query(
      `insert into opportunity_scores (org_id, opportunity_id, model_version, score, explanation, computed_at)
       values ($1, $2, 'fixture', $3, 'fixture', now() - make_interval(days => $4))`,
      [A, o, score, daysAgo],
    );
    if (outcome) await db.query(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, $3, now() - make_interval(days => $4))`, [A, o, outcome[0], outcome[1]]);
    return o;
  };
  const rescored = await scored(1, 80, 60, ["positive", 50]);
  await db.query(`insert into opportunity_scores (org_id, opportunity_id, model_version, score, explanation, computed_at) values ($1, $2, 'fixture', 10, 'fixture', now() - interval '45 days')`, [A, rescored]);
  await scored(2, 80, 60, ["reply", 50]); // a plain reply is not positive
  await scored(3, 30, 60);
  await scored(4, 30, 60, ["won", 10]); // outside the 30-day window
  await scored(5, 30, 10, ["positive", 5]); // not matured
  const bins = (await db.query(
    `select score, total, converted from score_calibration($1, now() - interval '120 days', now(), 30) order by score`, [A])).rows;
  check("calibration: first score only, matured only, positive replies inside the window", bins, [
    { score: 30, total: 2, converted: 0 },
    { score: 80, total: 2, converted: 1 },
  ]);
  await db.exec("rollback");

  // Drift is announced once per change of state.
  await db.exec("begin");
  await engine();
  const check1 = await scalar<string>(`insert into score_health (org_id, status, details) values ($1, 'healthy', '{}') returning id as v`, [A]);
  const drifted = await scalar<string>(
    `insert into score_health (org_id, status, checked_at, details) values ($1, 'drifted', now() + interval '1 day', '{"reason":"Worse than before."}') returning id as v`, [A]);
  await scalar<string>(`insert into score_health (org_id, status, checked_at, details) values ($1, 'drifted', now() + interval '8 days', '{}') returning id as v`, [A]);
  const told = (await db.query<{ user_id: string; href: string; priority: string }>(
    `select user_id::text, href, priority from notifications where kind = 'score_drift' order by user_id`)).rows;
  check("drift tells the owner once, not again the next week", told, [{ user_id: OWNER_A, href: "/org-a/learn#score-health", priority: "important" }]);
  check("about the check that found it", await scalar<string>(`select subject_id::text as v from notifications where kind = 'score_drift'`), drifted);
  check("a healthy check tells nobody", await scalar<number>(`select count(*)::int as v from notifications where subject_id = $1`, [check1]), 0);
  await as(OWNER_B);
  check("another workspace sees none of its checks", await scalar<number>(`select count(*)::int as v from score_health where org_id = $1`, [A]), 0);
  await engine();
  await as(VIEWER_A);
  check("a member of the workspace can read them", await scalar<number>(`select count(*)::int as v from score_health`), 3);
  await db.exec("rollback");

  await db.exec("begin");
  await engine();
  await as(OWNER_A);
  await expectRejectTx(db, "a session cannot record a score check", `insert into score_health (org_id, status) values ($1, 'healthy')`, [A]);
  await db.exec("rollback");
  await db.exec("begin");
  await engine();
  await as(OWNER_A);
  await expectRejectTx(db, "a session cannot call the calibration function", `select * from score_calibration($1, now() - interval '1 year', now(), 30)`, [A]);
  await db.exec("rollback");
  await db.exec("begin");
  await engine();
  const sealed = (await habitExperiment("style.sealed"))!;
  await as(OWNER_A);
  await expectRejectTx(db, "a session cannot call the guardrail function", `select * from experiment_guardrails($1)`, [sealed]);
  await db.exec("rollback");
  await db.exec("begin");
  await engine();
  const sealed2 = (await habitExperiment("style.sealed"))!;
  await as(OWNER_A);
  await expectRejectTx(db, "a session cannot read counts by person", `select * from experiment_counts_by_user($1)`, [sealed2]);
  await db.exec("rollback");
  await db.exec("begin");
  await engine();
  const sealed3 = (await habitExperiment("style.sealed"))!;
  await as(OWNER_A);
  await expectRejectTx(db, "a session cannot pause someone's habit through an exception", `select experiment_habit_exception($1, $2, 'x')`, [sealed3, VIEWER_A]);
  await db.exec("rollback");

  // A shifted level is announced like drift, once.
  await db.exec("begin");
  await engine();
  await db.query(`insert into score_health (org_id, status, details) values ($1, 'healthy', '{}')`, [A]);
  const shifted = await scalar<string>(
    `insert into score_health (org_id, status, checked_at, details) values ($1, 'miscalibrated', now() + interval '1 day', '{"reason":"Scores run higher without more replies."}') returning id as v`, [A]);
  check("a shifted score level tells the owner",
    (await db.query(`select user_id::text as u, title from notifications where subject_id = $1`, [shifted])).rows,
    [{ u: OWNER_A, title: "Scores have shifted as a whole, and replies have not followed. Worth a look." }]);
  await db.exec("rollback");

  check("migration_0082_applied answers", await scalar<boolean>(`select migration_0082_applied() as v`), true);
}
