/** Disagreements, competitors, claims, recomputation, onboarding, visitor research and views (0016–0027). */
import { db, ok, fail, expectRejectTx, expectAccept, ORG_A } from "./harness.ts";

{
  await db.exec("begin");
  await db.exec(`set local role authenticated`).catch(() => {});
  await db.exec(`set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111'`);

  const real = await db.query<{ record_override: string | null }>(
    `select public.record_override($1, 'opportunity_priority', 'opportunity', $2, 'hot', 'ignore', 'wrong market') as record_override`,
    [ORG_A, "0bbbbbbb-0000-0000-0000-00000000000a"],
  );
  if (real.rows[0]?.record_override) ok("a real disagreement is recorded");
  else fail("a real disagreement is recorded", JSON.stringify(real.rows[0]));

  // Re-saving a form is not a correction, and counting it as one pollutes the
  // only clean training signal the product gets.
  const noop = await db.query<{ record_override: string | null }>(
    `select public.record_override($1, 'opportunity_priority', 'opportunity', $2, 'hot', 'hot') as record_override`,
    [ORG_A, "0bbbbbbb-0000-0000-0000-00000000000a"],
  );
  if (noop.rows[0]?.record_override === null) ok("and setting a value to itself is not");
  else fail("and setting a value to itself is not", JSON.stringify(noop.rows[0]));

  await db.exec("rollback");
}

console.log("\n0021 — a competitor is a subject evidence may be about");
{
  await db.exec("begin");

  const competitor = await db.query<{ id: string }>(
    `insert into competitors (org_id, name, domain, origin, status)
     values ($1, 'Gong', 'gong.io', 'user', 'active') returning id`,
    [ORG_A],
  );
  const competitorId = competitor.rows[0]!.id;

  // `0015` built `competitor_evidence` to point at rows `0002`'s CHECK made
  // uninsertable. This is the join table becoming usable.
  const written = await db.query<{ id: string }>(
    `insert into evidence
       (org_id, subject_type, subject_id, claim, kind, confidence, reliability, source_url, field)
     values ($1, 'competitor', $2, 'Charges per seat', 'fact', 'high', 'first_party',
             'https://gong.io/pricing', 'pricing_model')
     returning id`,
    [ORG_A, competitorId],
  );
  if (written.rows[0]?.id) ok("evidence about a competitor is insertable at all");
  else fail("evidence about a competitor is insertable at all", JSON.stringify(written.rows));

  const link = await db.query<{ id: string }>(
    `insert into competitor_evidence (org_id, competitor_id, evidence_id, field)
     values ($1, $2, $3, 'pricing_model') returning id`,
    [ORG_A, competitorId, written.rows[0]!.id],
  );
  if (link.rows[0]?.id) ok("and the join table can finally reference it");
  else fail("and the join table can finally reference it", JSON.stringify(link.rows));

  // Widening an enum is where a typo gets in. The other four subjects still
  // work, and a fifth invented one still does not.
  await expectRejectTx(
    db,
    "a subject_type nobody defined is still refused",
    `insert into evidence (org_id, subject_type, subject_id, claim, kind)
     values ($1, 'compettitor', $2, 'x', 'inference')`,
    [ORG_A, competitorId],
  );

  // §7 does not relax because the subject changed. This is the constraint that
  // caught `enrich_company`, and it is the one that matters most here: a
  // competitor claim with nowhere to check it is the exact failure `0015` is
  // built around.
  await expectRejectTx(
    db,
    "and a competitor 'fact' with no source is still not a fact",
    `insert into evidence (org_id, subject_type, subject_id, claim, kind, confidence)
     values ($1, 'competitor', $2, 'They have no SOC 2', 'fact', 'high')`,
    [ORG_A, competitorId],
  );

  // `0020`'s contradiction detector groups by (subject_type, subject_id,
  // field). A competitor that is also somebody's prospect must not have its
  // pricing contradict that company's research — which is the whole reason
  // this is a fifth subject_type rather than a reuse of 'company'.
  await db.query(
    `insert into evidence
       (org_id, subject_type, subject_id, claim, kind, confidence, reliability, source_url, field)
     values ($1, 'competitor', $2, 'Charges per usage', 'fact', 'medium', 'press',
             'https://example.com/report', 'pricing_model')`,
    [ORG_A, competitorId],
  );
  await db.query(`select public.flag_contradictions($1, 'competitor', $2)`, [
    ORG_A,
    competitorId,
  ]);
  const flagged = await db.query<{ n: number }>(
    `select count(*)::int as n from evidence
     where org_id = $1 and subject_type = 'competitor' and subject_id = $2 and contradicted`,
    [ORG_A, competitorId],
  );
  if (Number(flagged.rows[0]?.n) === 2) {
    ok("two sources disagreeing about a competitor's pricing are both flagged, not silently picked");
  } else {
    fail("two sources disagreeing about a competitor's pricing are both flagged", JSON.stringify(flagged.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0022 — three outlets reporting one round is one claim, not three");
{
  await db.exec("begin");

  const SUBJECT = "0ccccccc-0000-0000-0000-00000000000e";

  // The same sentence, punctuated three ways, from three sources of differing
  // reliability. This is what a well-fed source list actually produces.
  await db.query(
    `insert into evidence
       (org_id, subject_type, subject_id, claim, kind, confidence, reliability,
        source_url, observed_at)
     values
       ($1, 'company', $2, 'Raised $12M Series B.', 'fact', 'high', 'press',
        'https://outlet-a.example/1', '2026-08-01T00:00:00Z'),
       ($1, 'company', $2, 'raised $12m series b', 'fact', 'medium', 'press',
        'https://outlet-b.example/2', '2026-08-03T00:00:00Z'),
       ($1, 'company', $2, 'Raised $12M   Series B!', 'fact', 'high', 'first_party',
        'https://acme.example/news', '2026-08-05T00:00:00Z')`,
    [ORG_A, SUBJECT],
  );

  const hashes = await db.query<{ n: number }>(
    `select count(distinct claim_hash)::int as n from evidence
     where org_id = $1 and subject_id = $2`,
    [ORG_A, SUBJECT],
  );
  if (Number(hashes.rows[0]?.n) === 1) {
    ok("case and punctuation do not make three different claims");
  } else {
    fail("case and punctuation do not make three different claims", JSON.stringify(hashes.rows[0]));
  }

  const merged = await db.query<{ merge_duplicate_evidence: number }>(
    `select public.merge_duplicate_evidence($1, 'company', $2) as merge_duplicate_evidence`,
    [ORG_A, SUBJECT],
  );
  if (Number(merged.rows[0]?.merge_duplicate_evidence) === 2) ok("two of the three are superseded");
  else fail("two of the three are superseded", JSON.stringify(merged.rows[0]));

  const survivor = await db.query<{ reliability: string; observed_at: string }>(
    `select reliability, observed_at from evidence
     where org_id = $1 and subject_id = $2 and deleted_at is null`,
    [ORG_A, SUBJECT],
  );
  if (survivor.rows.length === 1 && survivor.rows[0]?.reliability === "first_party") {
    ok("and the company's own statement outranks the outlets that repeated it");
  } else {
    fail("and the company's own statement outranks the outlets that repeated it", JSON.stringify(survivor.rows));
  }

  // The claim is as old as its earliest sighting. A duplicate arriving today
  // must not make a report from three days ago look like today's news.
  if (new Date(String(survivor.rows[0]?.observed_at)).toISOString().startsWith("2026-08-01")) {
    ok("and it is dated from the first sighting, not the last duplicate");
  } else {
    fail("and it is dated from the first sighting, not the last duplicate", JSON.stringify(survivor.rows[0]));
  }

  const citations = await db.query<{ n: number }>(
    `select count(*)::int as n from evidence_citations where org_id = $1`,
    [ORG_A],
  );
  if (Number(citations.rows[0]?.n) === 3) {
    ok("all three citations survive — corroboration is the whole point of merging");
  } else {
    fail("all three citations survive", JSON.stringify(citations.rows[0]));
  }

  // Anything already pointing at a merged row keeps resolving, and says what
  // replaced it. Deleting the loser would break a trigger's evidence link.
  const pointers = await db.query<{ n: number }>(
    `select count(*)::int as n from evidence
     where org_id = $1 and subject_id = $2 and deleted_at is not null and superseded_by is null`,
    [ORG_A, SUBJECT],
  );
  if (Number(pointers.rows[0]?.n) === 0) ok("no superseded row is left without a pointer to its successor");
  else fail("no superseded row is left without a pointer to its successor", JSON.stringify(pointers.rows[0]));

  // The failure that would be invisible: merging two claims that are not the
  // same claim. Normalisation is textual on purpose, and stops well short of
  // deciding that two differently-worded sentences mean one thing.
  await db.query(
    `insert into evidence (org_id, subject_type, subject_id, claim, kind, confidence, reliability, source_url)
     values ($1, 'company', $2, 'Raised $12M Series C.', 'fact', 'high', 'press',
             'https://outlet-c.example/3')`,
    [ORG_A, SUBJECT],
  );
  const second = await db.query<{ merge_duplicate_evidence: number }>(
    `select public.merge_duplicate_evidence($1, 'company', $2) as merge_duplicate_evidence`,
    [ORG_A, SUBJECT],
  );
  if (Number(second.rows[0]?.merge_duplicate_evidence) === 0) {
    ok("a different round is a different claim and is left alone");
  } else {
    fail("a different round is a different claim and is left alone", JSON.stringify(second.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0023 — one live recomputation, resumable, and stoppable");
{
  await db.exec("begin");

  const first = await db.query<{ id: string }>(
    `insert into score_recompute_requests (org_id, reason) values ($1, 'rule_change') returning id`,
    [ORG_A],
  );
  const requestId = first.rows[0]!.id;

  /* The property the partial index exists for. Two overlapping passes would
     hold different cursors and report different counts for the same work, and
     a customer looking at two half-finished recomputations cannot tell which
     number is true. */
  await expectRejectTx(
    db,
    "a second recomputation for the same profile is refused while one is live",
    `insert into score_recompute_requests (org_id, reason) values ($1, 'icp_change')`,
    [ORG_A],
  );

  await expectAccept(
    db,
    "but another org's is unaffected",
    `insert into score_recompute_requests (org_id, reason) values ($1, 'rule_change')`,
    ["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"],
  );

  const running = await db.query<{ id: string; cursor: string | null }>(
    `select id, cursor from public.claim_due_recomputes(5) where org_id = $1`,
    [ORG_A],
  );
  if (running.rows.length === 1 && running.rows[0]?.cursor === null) {
    ok("claiming marks it running and hands back no cursor on the first pass");
  } else {
    fail("claiming marks it running and hands back no cursor", JSON.stringify(running.rows));
  }

  const reclaim = await db.query(`select * from public.claim_due_recomputes(5)`);
  if (reclaim.rows.length === 0) ok("and a running request is not claimed twice");
  else fail("a running request is not claimed twice", JSON.stringify(reclaim.rows));

  await db.query(
    `select public.advance_recompute($1, 'co_199', 200, 200, false)`,
    [requestId],
  );
  await db.query(
    `select public.advance_recompute($1, 'co_399', 200, 150, false)`,
    [requestId],
  );
  const progress = await db.query<{ cursor: string; companies_seen: number; scores_enqueued: number }>(
    `select cursor, companies_seen, scores_enqueued from score_recompute_requests where id = $1`,
    [requestId],
  );
  if (
    progress.rows[0]?.cursor === "co_399" &&
    Number(progress.rows[0]?.companies_seen) === 400 &&
    Number(progress.rows[0]?.scores_enqueued) === 350
  ) {
    ok("progress accumulates across batches and the cursor moves forward");
  } else {
    fail("progress accumulates across batches", JSON.stringify(progress.rows[0]));
  }

  /* A job already in flight cannot be interrupted, so "stop" has to reach it
     as an answer to something it was going to ask anyway. */
  await db.query(
    `update score_recompute_requests set status = 'cancelled' where id = $1`,
    [requestId],
  );
  const afterCancel = await db.query<{ advance_recompute: string }>(
    `select public.advance_recompute($1, 'co_599', 200, 200, false) as advance_recompute`,
    [requestId],
  );
  if (afterCancel.rows[0]?.advance_recompute === "cancelled") {
    ok("a cancelled request tells the next batch to stop, rather than being un-cancelled by it");
  } else {
    fail("a cancelled request tells the next batch to stop", JSON.stringify(afterCancel.rows[0]));
  }

  // Cancelling frees the slot, so the customer can start a corrected one.
  await expectAccept(
    db,
    "and cancelling releases the one-live-recomputation slot",
    `insert into score_recompute_requests (org_id, reason) values ($1, 'manual')`,
    [ORG_A],
  );

  await db.exec("rollback");
}

console.log("\n0024 — onboarding progress belongs to the workspace, role to the person");
{
  await db.exec("begin");

  /* The backfill is the assertion that matters most here, because it runs
     once against real customer data and cannot be re-run if it is wrong. Org A
     has no active ICP in the fixtures, so it must have been left mid-flow;
     an org that HAS one must have been marked done. Marching an established
     workspace back through company research is the failure being guarded. */
  const backfilled = await db.query<{ onboarding_step: string }>(
    `select onboarding_step from organizations where id = $1`,
    [ORG_A],
  );
  if (backfilled.rows[0]?.onboarding_step === "you") {
    ok("an org with no active ICP is left at the start of the flow");
  } else {
    fail("an org with no active ICP is left at the start", JSON.stringify(backfilled.rows[0]));
  }

  await db.query(
    `insert into icps (org_id, name, criteria, is_active)
     values ($1, 'Backfill probe', '{"segments":["x"]}'::jsonb, true)`,
    [ORG_A],
  );
  // Re-run the backfill predicate exactly as the migration wrote it.
  await db.query(
    `update organizations o set onboarding_step = 'done',
            onboarding_completed_at = now()
      where o.id = $1 and o.onboarding_completed_at is null
        and exists (select 1 from icps i
                     where i.org_id = o.id and i.is_active and i.deleted_at is null)`,
    [ORG_A],
  );
  const afterIcp = await db.query<{ onboarding_step: string }>(
    `select onboarding_step from organizations where id = $1`,
    [ORG_A],
  );
  if (afterIcp.rows[0]?.onboarding_step === "done") {
    ok("and an org that already has one is never walked through setup again");
  } else {
    fail("an org with an active ICP is marked done", JSON.stringify(afterIcp.rows[0]));
  }

  await expectRejectTx(
    db,
    "a step nobody defined is refused",
    `update organizations set onboarding_step = 'pick-a-plan' where id = $1`,
    [ORG_A],
  );

  await expectRejectTx(
    db,
    "a goal outside the five loop stages is refused",
    `update organizations set goals = array['world-domination'] where id = $1`,
    [ORG_A],
  );

  /* The cap is a product rule with a real consequence: the answer's only job
     is to RANK the dashboard, and five selections express no ranking. */
  await expectRejectTx(
    db,
    "and selecting more than two goals is refused, because that is not a ranking",
    `update organizations set goals = array['discover','qualify','enrich'] where id = $1`,
    [ORG_A],
  );

  await expectAccept(
    db,
    "two goals are fine",
    `update organizations set goals = array['discover','reach_out'] where id = $1`,
    [ORG_A],
  );

  await expectRejectTx(
    db,
    "a role outside the set the dashboard has layouts for is refused",
    `update profiles set role = 'chief vibes officer' where id = $1`,
    ["11111111-1111-1111-1111-111111111111"],
  );

  // advance_onboarding is the narrow write path. The tenant boundary inside it
  // is the only thing standing between a signed-in stranger and someone else's
  // workspace, because SECURITY DEFINER bypasses RLS.
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "33333333-3333-3333-3333-333333333333",
  ]);
  await expectRejectTx(
    db,
    "a member of another org cannot advance this one's onboarding",
    `select public.advance_onboarding($1, 'icp')`,
    [ORG_A],
  );

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111",
  ]);
  const advanced = await db.query<{ advance_onboarding: string }>(
    `select public.advance_onboarding($1, 'sources') as advance_onboarding`,
    [ORG_A],
  );
  if (advanced.rows[0]?.advance_onboarding === "sources") {
    ok("but a member of this one can");
  } else {
    fail("a member can advance their own onboarding", JSON.stringify(advanced.rows[0]));
  }

  /* Completion is a fact about the past. A user who revisits their ICP a month
     later has not un-onboarded, so the timestamp is set once and never moved. */
  await db.query(`select public.advance_onboarding($1, 'done')`, [ORG_A]);
  const first = await db.query<{ onboarding_completed_at: string }>(
    `select onboarding_completed_at from organizations where id = $1`,
    [ORG_A],
  );
  await db.query(`select public.advance_onboarding($1, 'icp')`, [ORG_A]);
  await db.query(`select public.advance_onboarding($1, 'done')`, [ORG_A]);
  const second = await db.query<{ onboarding_completed_at: string }>(
    `select onboarding_completed_at from organizations where id = $1`,
    [ORG_A],
  );
  if (
    first.rows[0]?.onboarding_completed_at &&
    String(first.rows[0].onboarding_completed_at) ===
      String(second.rows[0]?.onboarding_completed_at)
  ) {
    ok("and finishing twice does not move the date the workspace was finished");
  } else {
    fail(
      "onboarding_completed_at is set once",
      `${String(first.rows[0]?.onboarding_completed_at)} vs ${String(second.rows[0]?.onboarding_completed_at)}`,
    );
  }

  await db.exec("rollback");
}

console.log("\n0025 — research for a visitor who has no account yet");
{
  await db.exec("begin");

  await db.query(
    `insert into public_research (canonical_domain, understanding, is_live)
     values ('acme.test', '{"companyName":"Acme"}'::jsonb, true)`,
  );

  await expectRejectTx(
    db,
    "one domain is one row — a second reading does not become a second cache entry",
    `insert into public_research (canonical_domain, understanding)
     values ('acme.test', '{}'::jsonb)`,
  );

  /* A claim that names when but not who is unattributable, which defeats the
     point of recording it. */
  await expectRejectTx(
    db,
    "a half-written claim is refused",
    `update public_research set claimed_at = now() where canonical_domain = 'acme.test'`,
  );

  /* The access control is "RLS on, no policy". Asserted structurally because
     the failure mode is somebody adding `using (true)` to make it readable,
     which turns the table into a public index of who we have researched. */
  const policies = await db.query<{ count: string }>(
    `select count(*) as count from pg_policies
      where schemaname = 'public' and tablename = 'public_research'`,
  );
  if (Number(policies.rows[0]?.count) === 0) {
    ok("no policy exists, which is what makes it unreadable through PostgREST");
  } else {
    fail("public_research has no policy", `${policies.rows[0]?.count} found`);
  }

  /* claim_research takes no domain argument on purpose: it derives one from
     the caller's own verified address. So the test that matters is that a user
     at a different domain gets nothing — not that a bad argument is rejected,
     because there is no argument to pass. */
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111", // owner@a.test
  ]);
  const wrongDomain = await db.query(`select * from public.claim_research()`);
  if (wrongDomain.rows.length === 0) {
    ok("a user cannot claim research done for a company they have no address at");
  } else {
    fail("claim is scoped to the caller's own domain", JSON.stringify(wrongDomain.rows));
  }

  await db.query(
    `insert into public_research (canonical_domain, understanding, is_live)
     values ('a.test', '{"companyName":"A"}'::jsonb, true)`,
  );
  const claimed = await db.query<{ research_domain: string }>(
    `select research_domain from public.claim_research()`,
  );
  if (claimed.rows[0]?.research_domain === "a.test") {
    ok("but they do get the research done for their own");
  } else {
    fail("a matching domain is claimed", JSON.stringify(claimed.rows));
  }

  const again = await db.query(`select * from public.claim_research()`);
  if (again.rows.length === 0) {
    ok("and it is claimed exactly once, so two tabs cannot both take it");
  } else {
    fail("a claim happens once", JSON.stringify(again.rows));
  }

  await db.query(
    `update public_research set expires_at = now() - interval '1 day'`,
  );
  const purged = await db.query<{ purge_expired_research: number }>(
    `select public.purge_expired_research() as purge_expired_research`,
  );
  if (Number(purged.rows[0]?.purge_expired_research) >= 1) {
    ok("expired research is swept, including rows that were claimed");
  } else {
    fail("expired research is purged", JSON.stringify(purged.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0026 — the research a product was built from survives the flow");
{
  await db.exec("begin");

  await expectAccept(
    db,
    "the whole understanding is storable, claim kinds and all",
    `insert into products (org_id, name, description, research, researched_at, research_is_live)
     values ($1, 'Alphio', 'Policy infrastructure.',
       '{"companyName":"Alphio","findings":[{"field":"sells","kind":"fact","sourceUrl":"https://a.test/x"}]}'::jsonb,
       now(), true)`,
    [ORG_A],
  );

  /* Weak on purpose — full validation belongs where it can produce a message
     a person can act on. What this stops is a scalar landing in a column every
     reader will treat as an object with a `findings` array. */
  await expectRejectTx(
    db,
    "a scalar where every reader expects an object is refused",
    `insert into products (org_id, name, research) values ($1, 'Bad', '"just a string"'::jsonb)`,
    [ORG_A],
  );

  await expectAccept(
    db,
    "and a product with no research at all is still a product",
    `insert into products (org_id, name) values ($1, 'No research yet')`,
    [ORG_A],
  );

  /* The §7 rule made durable. A worked example shown when no model is
     configured must not be promoted to a real reading by the next thing that
     reads the row. */
  const live = await db.query<{ research_is_live: boolean }>(
    `select research_is_live from products where org_id = $1 and name = 'No research yet'`,
    [ORG_A],
  );
  if (live.rows[0]?.research_is_live === false) {
    ok("research defaults to not-live, so an unlabelled row is never taken as real");
  } else {
    fail("research_is_live defaults false", JSON.stringify(live.rows[0]));
  }

  await db.exec("rollback");
}

console.log("\n0027 — colleagues can find their own company, and nobody else's");
{
  await db.exec("begin");

  await db.query(
    `update organizations set primary_domain = 'a.test' where id = $1`,
    [ORG_A],
  );
  await db.query(
    `update organizations set primary_domain = 'b.test' where id = $1`,
    ["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"],
  );

  /* owner@a.test is already a member of Org A, so it is not a *discovery* —
     the whole point is finding a workspace you are not in. */
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111",
  ]);
  const ownMembership = await db.query(`select * from public.discoverable_workspaces()`);
  if (ownMembership.rows.length === 0) {
    ok("a workspace you already belong to is not offered as a discovery");
  } else {
    fail("own membership excluded", JSON.stringify(ownMembership.rows));
  }

  /* A new colleague at a.test. This is the case the feature exists for: they
     would otherwise create a second workspace for a company that has one. */
  await db.query(
    `insert into auth.users (id, email) values ($1, 'colleague-0027@a.test')`,
    ["d1d10000-0000-0000-0000-000000000001"],
  );
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "d1d10000-0000-0000-0000-000000000001",
  ]);
  const found = await db.query<{ org_slug: string; member_count: string }>(
    `select org_slug, member_count from public.discoverable_workspaces()`,
  );
  if (found.rows.length === 1 && found.rows[0]?.org_slug === "org-a") {
    ok("a colleague at the same domain finds the workspace, with its member count");
  } else {
    fail("colleague discovery", JSON.stringify(found.rows));
  }
  /* Never anybody else's. Org B is at b.test and must be invisible — this is
     the assertion that separates domain discovery from a customer directory. */
  if (!found.rows.some((r) => r.org_slug === "org-b")) {
    ok("and learns nothing about a company they have no address at");
  } else {
    fail("cross-domain leak", JSON.stringify(found.rows));
  }

  /* SEC-302 (0052): Org B's owner is owner@b.test. Claiming a.test does not
     make Org B "your company's workspace" to everybody at a.test. */
  await db.query(`update organizations set primary_domain = 'a.test' where id = $1`, ["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"]);
  const claimed = await db.query<{ org_slug: string }>(`select org_slug from public.discoverable_workspaces()`);
  if (claimed.rows.length === 1 && claimed.rows[0]?.org_slug === "org-a") {
    ok("a workspace claiming a domain none of its owners or admins has an address at is not offered there (SEC-302)");
  } else {
    fail("a claimed domain is not discoverable without an owner there (SEC-302)", JSON.stringify(claimed.rows));
  }
  await db.query(`update organizations set primary_domain = 'b.test' where id = $1`, ["bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"]);

  /* Opting out has to actually work, or the column is decoration. */
  await db.query(`update organizations set is_discoverable = false where id = $1`, [ORG_A]);
  const hidden = await db.query(`select * from public.discoverable_workspaces()`);
  if (hidden.rows.length === 0) ok("a workspace that opted out is not discoverable");
  else fail("is_discoverable respected", JSON.stringify(hidden.rows));
  await db.query(`update organizations set is_discoverable = true where id = $1`, [ORG_A]);

  /* A free-mail domain must never resolve. Otherwise every Gmail user is
     handed every workspace anybody created from a Gmail address. */
  await db.query(
    `insert into auth.users (id, email) values ($1, 'freemail-0027@gmail.com')`,
    ["d1d10000-0000-0000-0000-000000000002"],
  );
  await db.query(`update organizations set primary_domain = 'gmail.com' where id = $1`, [ORG_A]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "d1d10000-0000-0000-0000-000000000002",
  ]);
  const freemail = await db.query(`select * from public.discoverable_workspaces()`);
  if (freemail.rows.length === 0) {
    ok("a free-mail address discovers nothing, whatever is stored against it");
  } else {
    fail("free-mail refused", JSON.stringify(freemail.rows));
  }
  await db.query(`update organizations set primary_domain = 'a.test' where id = $1`, [ORG_A]);

  /* Requesting to join is bounded by the same visibility. Without this it is a
     way to send an unsolicited request to any org whose uuid you can guess. */
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "d1d10000-0000-0000-0000-000000000002",
  ]);
  await expectRejectTx(
    db,
    "you cannot ask to join a workspace you could not have found",
    `select public.request_to_join($1)`,
    [ORG_A],
  );

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "d1d10000-0000-0000-0000-000000000001",
  ]);
  await expectAccept(
    db,
    "but a colleague at the domain can",
    `select public.request_to_join($1)`,
    [ORG_A],
  );

  // Asking twice is not an error — the partial index makes it a no-op.
  await expectAccept(
    db,
    "and asking twice is a no-op rather than a failure",
    `select public.request_to_join($1)`,
    [ORG_A],
  );
  const pending = await db.query<{ count: string }>(
    `select count(*) as count from join_requests where org_id = $1 and status = 'pending'`,
    [ORG_A],
  );
  if (Number(pending.rows[0]?.count) === 1) ok("one pending request, not two");
  else fail("one pending request", JSON.stringify(pending.rows[0]));

  /* Approval creates the membership in the same call. An approved request that
     did not is a screen saying yes and a user still locked out. */
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
    "11111111-1111-1111-1111-111111111111",
  ]);
  const requestId = (
    await db.query<{ id: string }>(
      `select id from join_requests where org_id = $1 and status = 'pending'`,
      [ORG_A],
    )
  ).rows[0]!.id;
  await db.query(`select public.approve_join_request($1)`, [requestId]);
  const joined = await db.query<{ count: string }>(
    `select count(*) as count from memberships where org_id = $1 and user_id = $2 and deleted_at is null`,
    [ORG_A, "d1d10000-0000-0000-0000-000000000001"],
  );
  if (Number(joined.rows[0]?.count) === 1) {
    ok("approving a request is what creates the membership");
  } else {
    fail("approval creates membership", JSON.stringify(joined.rows[0]));
  }

  await expectRejectTx(
    db,
    "and the same request cannot be approved twice",
    `select public.approve_join_request($1)`,
    [requestId],
  );

  await db.exec("rollback");
}

// A view over tenant tables without security_invoker runs as its owner and
// serves every org's rows to every user. Checked structurally, because the
// failure is silent and the setting is one word.
console.log("\nStructural — no view leaks across tenants");
{
  const r = await db.query<{ viewname: string }>(`
    select c.relname as viewname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'v'
      and not coalesce(
        (select option_value = 'true' from pg_options_to_table(c.reloptions)
         where option_name = 'security_invoker'),
        false
      )
  `);
  if (r.rows.length === 0) ok("every view is security_invoker");
  else fail("every view is security_invoker", r.rows.map((x) => x.viewname).join(", "));
}

