/** The Exchange, from the firewall to quotas (0059–0069). */
import { db, ok, fail, expectRejectTx, expectAccept } from "./harness.ts";

/* These subjects test the Exchange as it behaves switched on. 0100 keeps it
   off by default, and switch-gates-0100.ts tests the switch itself. Left on
   for the later subjects that use the Exchange too. */
await db.query(`update public.exchange_policy set enabled = true`);

console.log("\n0059 — the Exchange firewall: declared data is never enriched or sequenced");
{
  const ORG = "59595959-0059-0059-0059-000000000059";
  const CO = "59595959-0059-0059-0059-0000000000c1";
  const BUYER = "59595959-0059-0059-0059-0000000000b1";
  const COLD = "59595959-0059-0059-0059-0000000000b2";
  const OPP_X = "59595959-0059-0059-0059-0000000000d1";
  const CAMP = "59595959-0059-0059-0059-0000000000e1";
  await db.exec("begin");
  await db.query(`insert into organizations (id, name, slug) values ($1, 'FW Co', 'fw-0059')`, [ORG]);
  await db.query(`insert into companies (id, org_id, canonical_domain, name) values ($1, $2, 'buyer.test', 'Buyer')`, [CO, ORG]);
  await db.query(
    `insert into people (id, org_id, company_id, first_name, origin) values
       ($1, $3, $4, 'Bea', 'exchange'), ($2, $3, $4, 'Cole', 'engine')`,
    [BUYER, COLD, ORG, CO],
  );
  await db.query(
    `insert into opportunities (id, org_id, company_id, priority_reason, origin) values ($1, $2, $3, 'Stated need.', 'exchange')`,
    [OPP_X, ORG, CO],
  );
  await db.query(`insert into campaigns (id, org_id, name, status) values ($1, $2, 'C', 'active')`, [CAMP, ORG]);

  await expectRejectTx(db, "an invalid origin is refused", `update people set origin = 'scraped' where id = $1`, [COLD]);
  await expectRejectTx(db, "an Exchange person cannot be laundered back to 'engine'", `update people set origin = 'engine' where id = $1`, [BUYER]);
  await expectRejectTx(db, "an Exchange opportunity cannot be laundered either", `update opportunities set origin = 'engine' where id = $1`, [OPP_X]);
  await expectRejectTx(
    db,
    "an Exchange opportunity cannot be enrolled in a sequence",
    `insert into enrollments (org_id, campaign_id, opportunity_id, status) values ($1, $2, $3, 'active')`,
    [ORG, CAMP, OPP_X],
  );
  await expectRejectTx(
    db,
    "no enrichment record can be written for an Exchange person",
    `insert into enrichment_records (org_id, entity_type, entity_id, provider, field, value) values ($1, 'person', $2, 'apollo', 'email', '"x"'::jsonb)`,
    [ORG, BUYER],
  );
  await expectRejectTx(
    db,
    "no provider-sourced contact point can be written for an Exchange person",
    `insert into contact_points (org_id, person_id, kind, value, provider) values ($1, $2, 'email', 'bea@buyer.test', 'hunter')`,
    [ORG, BUYER],
  );

  await db.exec("savepoint fw_accept");
  try {
    await db.query(
      `insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', 'bea@buyer.test')`,
      [ORG, BUYER],
    );
    ok("a contact detail the buyer gave (no provider) is accepted");
  } catch (e) {
    fail("a contact detail the buyer gave is accepted", e);
  }
  try {
    await db.query(
      `insert into enrichment_records (org_id, entity_type, entity_id, provider, field, value) values ($1, 'person', $2, 'apollo', 'email', '"x"'::jsonb)`,
      [ORG, COLD],
    );
    ok("an engine person is still enriched as before");
  } catch (e) {
    fail("an engine person is still enriched as before", e);
  }
  await db.exec("release savepoint fw_accept");

  const probe = await db.query<{ v: boolean }>(`select public.migration_0059_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0059_applied() exists for db:doctor");
  else fail("migration_0059_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0060/0061 — Exchange core: universal, global, buyer data stays the buyer's");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // buyer workspace
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // provider workspace
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const NEED = "60606060-0060-0060-0060-0000000000a1";
  const PROV_B = "60606060-0060-0060-0060-0000000000b1";
  const OFFER_B = "60606060-0060-0060-0060-0000000000c1";
  const NEED_B = "60606060-0060-0060-0060-0000000000a2";

  // The seed (0061).
  const tree = await db.query<{ parents: number; leaves: number; on: number; gpus: boolean }>(`
    select count(*) filter (where parent_id is null)::int as parents,
           count(*) filter (where parent_id is not null)::int as leaves,
           count(*) filter (where matching_enabled)::int as on,
           bool_or(regulated) filter (where slug = 'gpus-accelerators') as gpus
      from exchange_categories`);
  const t = tree.rows[0]!;
  if (t.parents === 15 && t.leaves >= 50) ok(`the starting taxonomy is broad: ${t.parents} parents, ${t.leaves} leaves`);
  else fail("the starting taxonomy is broad", JSON.stringify(t));
  if (t.on === 0) ok("every category starts with matching off, until it has supply");
  else fail("every category starts with matching off", JSON.stringify(t));
  if (t.gpus === true) ok("export-controlled compute starts as regulated");
  else fail("export-controlled compute starts as regulated", JSON.stringify(t));
  const orphans = await db.query(`select slug from exchange_categories c where c.parent_id is null and c.attributes = '[]'::jsonb`);
  if (orphans.rows.length === 0) ok("every parent category defines the attributes its leaves inherit");
  else fail("every parent category defines attributes", JSON.stringify(orphans.rows));

  await db.exec("begin");
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;

  // Engine context (no session): the rows a buyer and a provider would create.
  await db.query(
    `insert into exchange_needs (id, org_id, category_id, summary, quantity, unit, currency, budget_max, country, visibility)
     values ($1, $2, $3, '200 NVIDIA H200 NVL PCIe cards', 200, 'units', 'EUR', 6000000, 'DE', 2)`,
    [NEED, A, leaf],
  );
  await db.query(
    `insert into exchange_provider_profiles (id, org_id, name, domain, country, claimed_at)
     values ($1, $2, 'Northwind Compute', 'northwind.co', 'DE', now())`,
    [PROV_B, B],
  );
  await db.query(
    `insert into exchange_offerings (id, provider_id, org_id, category_id, title, currency, price_from, serves_countries, status)
     values ($1, $2, $3, $4, 'H200 NVL, authorised partner', 'EUR', 25000, '{DE,FR}', 'active')`,
    [OFFER_B, PROV_B, A, leaf],
  );
  const follows = await db.query<{ org_id: string }>(`select org_id from exchange_offerings where id = $1`, [OFFER_B]);
  if (follows.rows[0]?.org_id === B) ok("an offering's org_id follows its provider, whatever was sent");
  else fail("an offering's org_id follows its provider", JSON.stringify(follows.rows));

  await db.query(`insert into exchange_matches (need_id, offering_id, score) values ($1, $2, 72)`, [NEED, OFFER_B]);
  await db.query(`insert into exchange_needs (id, org_id, summary) values ($1, $2, 'Our own need')`, [NEED_B, B]);
  await expectRejectTx(
    db,
    "a workspace is never matched to its own offering",
    `insert into exchange_matches (need_id, offering_id) values ($1, $2)`,
    [NEED_B, OFFER_B],
  );
  await expectRejectTx(db, "an amount with no currency is refused", `insert into exchange_needs (org_id, summary, budget_max) values ($1, 'x', 10)`, [A]);
  await expectRejectTx(db, "a currency that is not ISO 4217 is refused", `insert into exchange_needs (org_id, summary, currency) values ($1, 'x', 'usd')`, [A]);
  await expectRejectTx(
    db,
    "an availability claim without its date is refused",
    `insert into exchange_offerings (provider_id, title, availability) values ($1, 'x', 'in_stock')`,
    [PROV_B],
  );
  await db.query(`insert into exchange_needs (org_id, summary) values ($1, 'Something I cannot categorise yet')`, [A]);
  ok("a need with no category is saved and counted (describe what you need)");

  await db.exec("set local role authenticated");

  // The provider's view.
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  const theirNeeds = await db.query(`select id from exchange_needs where org_id = $1`, [A]);
  if (theirNeeds.rows.length === 0) ok("a provider cannot read a buyer's needs (firewall)");
  else fail("a provider cannot read a buyer's needs", JSON.stringify(theirNeeds.rows));
  const theirMatches = await db.query(`select id from exchange_matches where org_id = $1`, [A]);
  if (theirMatches.rows.length === 0) ok("nor the buyer's matches");
  else fail("nor the buyer's matches", JSON.stringify(theirMatches.rows));
  const cats = await db.query<{ n: number }>(`select count(*)::int as n from exchange_categories`);
  if (cats.rows[0]!.n > 0) ok("every signed-in session can read the categories");
  else fail("every signed-in session can read the categories", "0 rows");
  await expectRejectTx(db, "a provider cannot verify its own profile", `update exchange_provider_profiles set verified_at = now() where id = $1`, [PROV_B]);
  await expectRejectTx(db, "a session cannot write categories", `insert into exchange_categories (slug, name) values ('mine', 'Mine')`);

  // The buyer's view.
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  const mine = await db.query(`select id from exchange_needs where id = $1`, [NEED]);
  if (mine.rows.length === 1) ok("the buyer reads their own need");
  else fail("the buyer reads their own need", JSON.stringify(mine.rows));
  const offers = await db.query(`select id from exchange_offerings where id = $1`, [OFFER_B]);
  if (offers.rows.length === 1) ok("an active offering is visible to buyers");
  else fail("an active offering is visible to buyers", JSON.stringify(offers.rows));
  const matchId = (await db.query<{ id: string }>(`select id from exchange_matches where need_id = $1`, [NEED])).rows[0]?.id;
  await db.query(`select public.exchange_set_match_state($1, 'shortlisted')`, [matchId]);
  const state = await db.query<{ buyer_state: string }>(`select buyer_state from exchange_matches where id = $1`, [matchId]);
  if (state.rows[0]?.buyer_state === "shortlisted") ok("the buyer can shortlist a match");
  else fail("the buyer can shortlist a match", JSON.stringify(state.rows));
  const direct = await db.query(`update exchange_matches set score = 100 where need_id = $1 returning id`, [NEED]);
  if (direct.rows.length === 0) ok("the buyer cannot change a match's score (no session writes matches)");
  else fail("the buyer cannot change a match's score", JSON.stringify(direct.rows));
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  await expectRejectTx(db, "another workspace cannot shortlist the buyer's match", `select public.exchange_set_match_state($1, 'dismissed')`, [matchId]);
  await expectRejectTx(
    db,
    "an intake session cannot point at another workspace's need",
    `insert into exchange_intake_sessions (org_id, direction, need_id) values ($1, 'buy', $2)`,
    [B, NEED],
  );
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  await expectRejectTx(db, "a session cannot write a match", `insert into exchange_matches (need_id, offering_id) values ($1, $2)`, [NEED, OFFER_B]);
  await db.query(`insert into exchange_intake_sessions (org_id, direction) values ($1, 'buy')`, [A]);
  ok("the buyer can start an intake session");

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  const intake = await db.query(`select id from exchange_intake_sessions`);
  if (intake.rows.length === 0) ok("nobody else can read someone's intake session");
  else fail("nobody else can read someone's intake session", JSON.stringify(intake.rows));

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [VIEWER_A]);
  await expectRejectTx(db, "a viewer cannot post a need", `insert into exchange_needs (org_id, summary) values ($1, 'x')`, [A]);

  await db.exec("reset role");
  for (const n of ["0060", "0061"]) {
    const probe = await db.query<{ v: boolean }>(`select public.migration_${n}_applied() as v`);
    if (probe.rows[0]?.v === true) ok(`migration_${n}_applied() exists for db:doctor`);
    else fail(`migration_${n}_applied() exists`, JSON.stringify(probe.rows));
  }
  await db.exec("rollback");
}

console.log("\n0062 — Exchange: anonymous cards, reveal log, evidence, recall, retention");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // buyer workspace
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // provider workspace
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const NEED = "62626262-0062-0062-0062-0000000000a1";
  const PROV_B = "62626262-0062-0062-0062-0000000000b1";
  const OFFER_B = "62626262-0062-0062-0062-0000000000c1";
  const OFFER_B2 = "62626262-0062-0062-0062-0000000000c2";

  const band = await db.query<{ q: string; b: string; r: string; s: string; n: string | null }>(`
    select public.exchange_magnitude_band(200) as q, public.exchange_budget_band(6000000, 'EUR') as b,
           public.exchange_region('DE') as r, public.exchange_magnitude_band(5) as s,
           public.exchange_budget_band(10, null) as n`);
  const bb = band.rows[0]!;
  if (bb.q === "100–1K" && bb.b === "EUR 1M–10M" && bb.r === "Europe" && bb.s === "1–10" && bb.n === null) {
    ok("a card shows bands, not amounts: 200 → 100–1K, EUR 6,000,000 → EUR 1M–10M, DE → Europe");
  } else fail("bands", JSON.stringify(bb));

  await db.exec("begin");
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  await db.query(
    `insert into exchange_needs (id, org_id, category_id, summary, quantity, currency, budget_max, country, visibility, requirement)
     values ($1, $2, $3, 'Acme GmbH needs 200 H200 cards, call Jan on +49 170 000', 200, 'EUR', 6000000, 'DE', 2,
             '{"must_haves": {"value": "authorised partner", "kind": "fact", "source": "answer"}}')`,
    [NEED, A, leaf],
  );
  await db.query(
    `insert into exchange_provider_profiles (id, org_id, name, country, claimed_at) values ($1, $2, 'Northwind Compute', 'DE', now())`,
    [PROV_B, B],
  );
  await db.query(
    `insert into exchange_offerings (id, provider_id, category_id, title, description, status, updated_at)
     values ($1, $3, $4, 'Refurbished A100 servers', 'Older cards', 'active', now()),
            ($2, $3, $4, 'H200 NVL cards, authorised partner', 'New H200 stock', 'active', now() - interval '1 day')`,
    [OFFER_B, OFFER_B2, PROV_B, leaf],
  );
  await db.query(`insert into exchange_matches (need_id, offering_id, score) values ($1, $2, 80)`, [NEED, OFFER_B2]);

  const recall = await db.query<{ id: string }>(`select * from public.exchange_recall_offerings($1, 10) as id`, [NEED]);
  if (recall.rows[0]?.id === OFFER_B2) ok("recall ranks the offering that shares the need's words first, over a newer one");
  else fail("recall ranks by shared words", JSON.stringify(recall.rows));

  await expectRejectTx(db, "an intent band outside hot/warm/cool is refused", `update exchange_needs set intent_band = 'urgent' where id = $1`, [NEED]);
  await expectRejectTx(
    db,
    "a fact with no source is refused as evidence",
    `insert into exchange_offering_evidence (offering_id, claim, kind) values ($1, 'Authorised partner', 'fact')`,
    [OFFER_B2],
  );

  await db.exec("set local role authenticated");

  // Supplier side.
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  await db.query(
    `insert into exchange_offering_evidence (offering_id, org_id, claim, kind, source_url)
     values ($1, $2, 'Listed as an NVIDIA partner', 'fact', 'https://example.test/partners')`,
    [OFFER_B2, A],
  );
  const ev = await db.query<{ org_id: string }>(`select org_id from exchange_offering_evidence where offering_id = $1`, [OFFER_B2]);
  if (ev.rows[0]?.org_id === B) ok("evidence belongs to the offering's workspace, whatever was sent");
  else fail("evidence follows the offering", JSON.stringify(ev.rows));

  const cards = await db.query<{
    need_id: string;
    summary: string | null;
    must_haves: string | null;
    place: string;
    quantity_band: string;
    budget_band: string;
  }>(`select * from public.exchange_matched_cards($1)`, [B]);
  const c = cards.rows[0];
  if (cards.rows.length === 1 && c?.quantity_band === "100–1K" && c.budget_band === "EUR 1M–10M") {
    ok("a matched supplier sees a level-2 request as a card of bands");
  } else fail("a level-2 card", JSON.stringify(cards.rows));
  if (c && c.summary === null && c.must_haves === null) ok("and none of the buyer's own words below level 3 (names and numbers hide in text)");
  else fail("no free text at level 2", JSON.stringify(c));
  if (c?.place === "Worldwide") ok("with fewer than k requests in DE or Europe, the place widens to Worldwide");
  else fail("place widens below k", JSON.stringify(c));
  const ownLog = await db.query(`select id from exchange_reveal_log`);
  if (ownLog.rows.length === 0) ok("the supplier cannot read the buyer's reveal log");
  else fail("the supplier cannot read the reveal log", JSON.stringify(ownLog.rows));
  await expectRejectTx(db, "a session cannot write the reveal log", `insert into exchange_reveal_log (need_id, org_id, level) values ($1, $2, 2)`, [NEED, A]);
  await expectRejectTx(db, "a workspace cannot read another's cards", `select * from public.exchange_matched_cards($1)`, [A]);

  // Buyer side.
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  const log = await db.query<{ viewer_name: string; level: number }>(`select viewer_name, level from exchange_reveal_log where need_id = $1`, [NEED]);
  if (log.rows[0]?.viewer_name === "Northwind Compute" && log.rows[0].level === 2) ok("the buyer reads who saw the request, and at which level");
  else fail("the buyer reads the reveal log", JSON.stringify(log.rows));
  const seen = await db.query(`select id from exchange_offering_evidence where offering_id = $1`, [OFFER_B2]);
  if (seen.rows.length === 1) ok("a buyer can read the evidence behind an active offering");
  else fail("a buyer reads offering evidence", JSON.stringify(seen.rows));
  await expectRejectTx(
    db,
    "a buyer cannot add evidence to another workspace's offering",
    `insert into exchange_offering_evidence (offering_id, claim, kind) values ($1, 'Fake', 'inference')`,
    [OFFER_B2],
  );
  await db.query(`update exchange_needs set visibility = 3 where id = $1`, [NEED]);

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  const open = await db.query<{ summary: string | null; must_haves: string | null }>(`select * from public.exchange_matched_cards($1)`, [B]);
  if (open.rows[0]?.summary && open.rows[0].must_haves === "authorised partner") ok("at level 3 the buyer's own words are shown");
  else fail("level 3 shows free text", JSON.stringify(open.rows));
  const again = await db.query<{ n: number }>(`select count(*)::int as n from public.exchange_matched_cards($1)`, [B]);
  if (again.rows[0]?.n === 1) ok("a repeat view is counted, not duplicated");
  else fail("repeat view", JSON.stringify(again.rows));

  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  await db.query(`update exchange_needs set visibility = 1 where id = $1`, [NEED]);
  const views = await db.query<{ views: number }>(`select views from exchange_reveal_log where need_id = $1`, [NEED]);
  if (Number(views.rows[0]?.views) === 3) ok("every view is counted in the log (3)");
  else fail("views are counted", JSON.stringify(views.rows));
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  const hidden = await db.query(`select * from public.exchange_matched_cards($1)`, [B]);
  if (hidden.rows.length === 0) ok("lowering a request to level 1 hides it on the supplier's next read");
  else fail("lowering hides the card", JSON.stringify(hidden.rows));

  await db.exec("reset role");

  // k: ten open cards in the same category and country show the country.
  await db.query(`update exchange_needs set visibility = 2 where id = $1`, [NEED]);
  await db.query(
    `insert into exchange_needs (org_id, category_id, summary, country, visibility)
     select $1, $2, 'Another GPU request', 'DE', 2 from generate_series(1, 9)`,
    [A, leaf],
  );
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  const wide = await db.query<{ place: string }>(`select place from public.exchange_matched_cards($1)`, [B]);
  if (wide.rows[0]?.place === "DE") ok("with k = 10 open requests sharing it, the country is shown");
  else fail("country shown at k", JSON.stringify(wide.rows));
  await db.exec("reset role");

  // Retention.
  await db.query(`update exchange_needs set deleted_at = now() - interval '31 days' where id = $1`, [NEED]);
  await db.query(`insert into exchange_intake_sessions (org_id, user_id, direction) values ($1, $2, 'buy')`, [A, OWNER_A]);
  await db.query(`alter table exchange_intake_sessions disable trigger exchange_intake_sessions_touch`);
  await db.query(
    `insert into exchange_intake_sessions (org_id, user_id, direction, updated_at) values ($1, $2, 'buy', now() - interval '45 days')`,
    [A, OWNER_A],
  );
  await db.query(`alter table exchange_intake_sessions enable trigger exchange_intake_sessions_touch`);
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  const pruned = await db.query<{ r: { needs: number; intake_sessions: number } }>(`select public.exchange_prune() as r`);
  const gone = await db.query(`select id from exchange_needs where id = $1`, [NEED]);
  if (gone.rows.length === 0 && pruned.rows[0]!.r.needs >= 1) ok("a request removed more than 30 days ago is deleted, with its matches and log");
  else fail("retention deletes removed requests", JSON.stringify(pruned.rows));
  const left = await db.query<{ n: number }>(`select count(*)::int as n from exchange_intake_sessions`);
  if (pruned.rows[0]!.r.intake_sessions === 1 && left.rows[0]!.n === 1) ok("an abandoned questionnaire is deleted after 30 days; a fresh one is kept");
  else fail("retention prunes abandoned sessions only", JSON.stringify({ pruned: pruned.rows, left: left.rows }));

  const probe = await db.query<{ v: boolean }>(`select public.migration_0062_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0062_applied() exists for db:doctor");
  else fail("migration_0062_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0063 — Exchange introductions: only the buyer accepts; identity only after acceptance");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // buyer workspace
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // supplier workspace
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const NEED = "63636363-0063-0063-0063-0000000000a1";
  const NEED_PRIVATE = "63636363-0063-0063-0063-0000000000a2";
  const PROV = "63636363-0063-0063-0063-0000000000b1";
  const OFFER = "63636363-0063-0063-0063-0000000000c1";
  const MATCH = "63636363-0063-0063-0063-0000000000d1";
  const MATCH_PRIVATE = "63636363-0063-0063-0063-0000000000d2";

  await db.exec("begin");
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  await db.query(
    `insert into exchange_needs (id, org_id, category_id, summary, quantity, currency, budget_max, country, visibility)
     values ($1, $3, $4, 'Acme needs 200 H200 cards', 200, 'EUR', 6000000, 'DE', 2),
            ($2, $3, $4, 'A private request', 50, null, null, 'DE', 1)`,
    [NEED, NEED_PRIVATE, A, leaf],
  );
  await db.query(`insert into exchange_provider_profiles (id, org_id, name, claimed_at) values ($1, $2, 'Northwind Compute', now())`, [PROV, B]);
  await db.query(`insert into exchange_offerings (id, provider_id, category_id, title, status) values ($1, $2, $3, 'H200 NVL cards', 'active')`, [OFFER, PROV, leaf]);
  await db.query(
    `insert into exchange_matches (id, need_id, offering_id, score) values ($1, $3, $5, 80), ($2, $4, $5, 70)`,
    [MATCH, MATCH_PRIVATE, NEED, NEED_PRIVATE, OFFER],
  );

  await db.exec("set local role authenticated");
  const as = (u: string) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);

  // The supplier asks.
  await as(OWNER_B);
  const intro = (await db.query<{ id: string }>(`select public.exchange_request_intro($1, 'We hold H200 stock in Frankfurt.') as id`, [MATCH])).rows[0]!.id;
  const first = await db.query<{ state: string; direction: string }>(`select state, direction from public.exchange_intro_list($2) where id = $1`, [intro, B]);
  if (first.rows[0]?.state === "requested" && first.rows[0].direction === "provider") ok("a supplier's request waits for the buyer");
  else fail("a supplier's request waits", JSON.stringify(first.rows));
  const again = (await db.query<{ id: string }>(`select public.exchange_request_intro($1) as id`, [MATCH])).rows[0]!.id;
  if (again === intro) ok("asking twice returns the same request, not a second one");
  else fail("asking twice is idempotent", again);
  const before = (await db.query<{ d: { buyerName: string | null; need: { requirement: unknown; summary: string | null; quantityBand: string } } }>(
    `select public.exchange_intro_detail($1) as d`,
    [intro],
  )).rows[0]!.d;
  if (before.buyerName === null && before.need.requirement === null && before.need.summary === null && before.need.quantityBand === "100–1K") {
    ok("before acceptance the supplier sees bands, not the buyer's name or words");
  } else fail("nothing revealed before acceptance", JSON.stringify(before));
  await expectRejectTx(db, "the supplier cannot accept its own request", `select public.exchange_decide_intro($1, true)`, [intro]);
  const direct = await db.query(`update exchange_intros set state = 'accepted' where id = $1 returning id`, [intro]);
  if (direct.rows.length === 0) ok("no session can change an introduction's state by hand");
  else fail("no direct state change", JSON.stringify(direct.rows));
  await expectRejectTx(db, "messages wait until the buyer accepts", `select public.exchange_send_message($1, 'hello?')`, [intro]);
  await expectRejectTx(
    db,
    "a supplier cannot ask about a request the buyer keeps below level 2",
    `select public.exchange_request_intro($1)`,
    [MATCH_PRIVATE],
  );

  // The buyer decides.
  await as(VIEWER_A);
  await expectRejectTx(db, "a read-only member cannot accept", `select public.exchange_decide_intro($1, true)`, [intro]);
  await as(OWNER_A);
  const list = await db.query<{ side: string; unread: boolean; buyer_name: string }>(`select side, unread, buyer_name from public.exchange_intro_list($1)`, [A]);
  if (list.rows[0]?.side === "buyer" && list.rows[0].unread === true) ok("the buyer sees the request, marked unread");
  else fail("buyer list", JSON.stringify(list.rows));
  const decided = await db.query<{ s: string }>(`select public.exchange_decide_intro($1, true) as s`, [intro]);
  if (decided.rows[0]?.s === "accepted") ok("the buyer accepts");
  else fail("the buyer accepts", JSON.stringify(decided.rows));
  const reveal = await db.query<{ what: string }>(`select what from exchange_reveal_log where need_id = $1 and what = 'intro'`, [NEED]);
  if (reveal.rows.length === 1) ok("acceptance is written to the buyer's reveal log");
  else fail("acceptance is logged", JSON.stringify(reveal.rows));
  await db.query(`select public.exchange_share_contact($1)`, [intro]);

  // The supplier, after acceptance.
  await as(OWNER_B);
  const after = (await db.query<{ d: { buyerName: string; contact: { email: string } | null; need: { summary: string; quantity: number } } }>(
    `select public.exchange_intro_detail($1) as d`,
    [intro],
  )).rows[0]!.d;
  if (after.buyerName === "Org A" && after.need.summary && Number(after.need.quantity) === 200) ok("after acceptance the supplier sees who the buyer is and the request in full");
  else fail("revealed after acceptance", JSON.stringify(after));
  if (after.contact?.email === "owner@a.test") ok("and the contact details the buyer chose to share");
  else fail("shared contact", JSON.stringify(after.contact));
  await db.query(`select public.exchange_send_message($1, 'Can deliver in two weeks.')`, [intro]);
  const msgs = await db.query<{ sender_side: string }>(`select sender_side from exchange_messages where intro_id = $1`, [intro]);
  if (msgs.rows[0]?.sender_side === "provider") ok("both parties can message once accepted");
  else fail("messaging", JSON.stringify(msgs.rows));
  await expectRejectTx(db, "a supplier cannot share the buyer's contact details", `select public.exchange_share_contact($1)`, [intro]);
  await expectRejectTx(db, "a session cannot insert a message directly", `insert into exchange_messages (intro_id, sender_side, body) values ($1, 'buyer', 'fake')`, [intro]);

  // A third party sees nothing.
  await db.exec("reset role");
  await db.query(`insert into auth.users (id, email) values ('63636363-0063-0063-0063-0000000000e1', 'outsider@c.test')`);
  await db.exec("set local role authenticated");
  await as("63636363-0063-0063-0063-0000000000e1");
  const outsider = await db.query(`select id from exchange_intros`);
  const outsiderMsgs = await db.query(`select id from exchange_messages`);
  const outsiderDetail = await db.query<{ d: unknown }>(`select public.exchange_intro_detail($1) as d`, [intro]);
  if (outsider.rows.length === 0 && outsiderMsgs.rows.length === 0 && outsiderDetail.rows[0]?.d === null) ok("nobody outside the two workspaces can read an introduction or its messages");
  else fail("third party sees nothing", JSON.stringify({ outsider: outsider.rows, outsiderMsgs: outsiderMsgs.rows }));

  // Outcome.
  await as(OWNER_B);
  await db.query(`select public.exchange_report_outcome($1, 'won', 'Signed for 200 units')`, [intro]);
  const closed = await db.query<{ state: string }>(`select state from public.exchange_intro_list($2) where id = $1`, [intro, B]);
  if (closed.rows[0]?.state === "closed") ok("reporting an outcome closes the introduction");
  else fail("outcome closes", JSON.stringify(closed.rows));
  await expectRejectTx(db, "and messages close with it", `select public.exchange_send_message($1, 'one more')`, [intro]);
  await as(OWNER_A);
  await db.query(`select public.exchange_report_outcome($1, 'no_decision')`, [intro]);
  const both = await db.query<{ side: string; outcome: string }>(`select side, outcome from exchange_outcomes where intro_id = $1 order by side`, [intro]);
  if (both.rows.length === 2 && both.rows[0]!.outcome === "no_decision" && both.rows[1]!.outcome === "won") ok("both sides report, and a disagreement is kept");
  else fail("both outcomes kept", JSON.stringify(both.rows));

  // The buyer's own choice skips the request step.
  const own = (await db.query<{ id: string }>(`select public.exchange_request_intro($1, 'Interested') as id`, [MATCH_PRIVATE])).rows[0]!.id;
  const ownState = await db.query<{ state: string; direction: string }>(`select state, direction from exchange_intros where id = $1`, [own]);
  if (ownState.rows[0]?.state === "accepted" && ownState.rows[0].direction === "buyer") ok("a buyer who asks is introduced at once, whatever the request's level");
  else fail("buyer-initiated intro", JSON.stringify(ownState.rows));
  await db.exec("reset role");

  // Supplier weekly cap.
  await db.query(
    `insert into exchange_intros (need_id, offering_id, buyer_org_id, provider_org_id, direction, state)
     select $1, $2, $3, $4, 'provider', 'withdrawn' from generate_series(1, 20)`,
    [NEED, OFFER, A, B],
  );
  await db.query(`update exchange_needs set status = 'open' where id = $1`, [NEED]);
  await db.exec("set local role authenticated");
  await as(OWNER_B);
  await expectRejectTx(db, "a supplier is capped at 20 introduction requests a week", `select public.exchange_request_intro($1)`, [MATCH]);
  await db.exec("reset role");

  // Expiry.
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  await db.query(`delete from exchange_intros where need_id = $1 and state = 'withdrawn'`, [NEED]);
  await db.query(
    `insert into exchange_intros (need_id, offering_id, buyer_org_id, provider_org_id, direction, state, created_at)
     values ($1, $2, $3, $4, 'provider', 'requested', now() - interval '15 days')`,
    [NEED, OFFER, A, B],
  );
  await db.query(`update exchange_needs set decide_by = current_date - 20, last_confirmed_at = now() - interval '40 days' where id = $1`, [NEED_PRIVATE]);
  const expired = await db.query<{ r: { requests_stale: number; needs_expired: number } }>(`select public.exchange_expire() as r`);
  if (expired.rows[0]!.r.requests_stale === 1 && expired.rows[0]!.r.needs_expired === 1) ok("an unanswered request goes stale after 14 days; a lapsed request expires");
  else fail("expiry", JSON.stringify(expired.rows));

  const probe = await db.query<{ v: boolean }>(`select public.migration_0063_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0063_applied() exists for db:doctor");
  else fail("migration_0063_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0064 — Exchange notifications: alerts say no more than the card, and only to who asked for them");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // buyer workspace
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // supplier workspace
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const NEED = "64646464-0064-0064-0064-0000000000a1";
  const NEED_HIDDEN = "64646464-0064-0064-0064-0000000000a2";
  const NEED_OLD = "64646464-0064-0064-0064-0000000000a3";
  const PROV = "64646464-0064-0064-0064-0000000000b1";
  const OFFER = "64646464-0064-0064-0064-0000000000c1";
  const INTRO = "64646464-0064-0064-0064-0000000000e1";

  await db.exec("begin");
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  await db.query(
    `insert into exchange_needs (id, org_id, created_by, category_id, summary, quantity, currency, budget_max, country, visibility, intent_band)
     values ($1, $3, $4, $5, 'Acme GmbH needs 200 H200 cards, call Jan', 200, 'EUR', 6000000, 'DE', 2, 'hot'),
            ($2, $3, $4, $5, 'A private request', 50, null, null, 'DE', 1, 'hot')`,
    [NEED, NEED_HIDDEN, A, OWNER_A, leaf],
  );
  await db.query(`insert into exchange_provider_profiles (id, org_id, name, claimed_at) values ($1, $2, 'Northwind Compute', now())`, [PROV, B]);
  await db.query(`insert into exchange_offerings (id, provider_id, category_id, title, status) values ($1, $2, $3, 'H200 NVL cards', 'active')`, [OFFER, PROV, leaf]);
  await db.query(`insert into exchange_matches (need_id, offering_id, score) values ($1, $3, 80), ($2, $3, 75)`, [NEED, NEED_HIDDEN, OFFER]);

  const queue = async () => (await db.query<{ r: Record<string, number> }>(`select public.exchange_queue_notifications() as r`)).rows[0]!.r;
  const alertsFor = async (user: string) =>
    (await db.query<{ title: string; body: string; channel: string; need_id: string }>(
      `select title, body, channel, need_id from exchange_notifications where user_id = $1 and kind = 'match_alert'`,
      [user],
    )).rows;

  const first = await queue();
  const alerts = await alertsFor(OWNER_B);
  if (first.alerts === 1 && alerts.length === 1 && alerts[0]!.need_id === NEED) ok("a supplier is alerted to a matched request it may see, and not to a level-1 one");
  else fail("one alert, level 2 only", JSON.stringify({ first, alerts }));
  const words = JSON.stringify(alerts);
  if (alerts[0]?.title.includes("100–1K") && !words.includes("Acme") && !words.includes("Jan") && !words.includes("DE") && !words.includes("6,000,000")) {
    ok("the alert says what a card says — bands, no buyer words, no place");
  } else fail("alert wording", words);
  if (alerts[0]?.channel === "digest") ok("by default it waits for the digest, never instant");
  else fail("digest by default", JSON.stringify(alerts));
  const again = await queue();
  if (again.alerts === 0) ok("queueing again adds nothing (deduplicated)");
  else fail("dedupe", JSON.stringify(again));

  await db.query(`delete from exchange_notifications`);
  await db.query(`insert into notification_preferences (org_id, user_id, exchange_alerts) values ($1, $2, 'instant')`, [B, OWNER_B]);
  await queue();
  if ((await alertsFor(OWNER_B))[0]?.channel === "instant") ok("someone who chose instant gets a hot request at once");
  else fail("instant for hot", JSON.stringify(await alertsFor(OWNER_B)));
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  await db.query(`update exchange_needs set intent_band = 'warm' where id = $1`, [NEED]);
  await db.query(`delete from exchange_notifications`);
  await queue();
  if ((await alertsFor(OWNER_B))[0]?.channel === "digest") ok("but a request that is not hot still waits for the digest (EX-9)");
  else fail("warm waits", JSON.stringify(await alertsFor(OWNER_B)));
  await db.query(`update notification_preferences set exchange_alert_category_ids = array[gen_random_uuid()] where user_id = $1`, [OWNER_B]);
  await db.query(`delete from exchange_notifications`);
  await queue();
  if ((await alertsFor(OWNER_B)).length === 0) ok("a category the supplier did not pick sends nothing");
  else fail("category filter", JSON.stringify(await alertsFor(OWNER_B)));
  await db.query(`update notification_preferences set exchange_alerts = 'off', exchange_alert_category_ids = '{}' where user_id = $1`, [OWNER_B]);
  await queue();
  if ((await alertsFor(OWNER_B)).length === 0) ok("alerts off means none at all");
  else fail("alerts off", JSON.stringify(await alertsFor(OWNER_B)));

  // Introductions and messages.
  await db.query(
    `insert into exchange_intros (id, need_id, offering_id, buyer_org_id, provider_org_id, direction, state)
     values ($1, $2, $3, $4, $5, 'provider', 'requested')`,
    [INTRO, NEED, OFFER, A, B],
  );
  await queue();
  const asked = await db.query<{ title: string; body: string; channel: string }>(`select title, body, channel from exchange_notifications where user_id = $1 and kind = 'intro_requested'`, [OWNER_A]);
  if (asked.rows[0]?.title.startsWith("Northwind Compute would like to talk") && asked.rows[0].channel === "instant") ok("the buyer hears at once who asked to talk");
  else fail("buyer told of request", JSON.stringify(asked.rows));
  const supplierSees = await db.query(`select id from exchange_notifications where user_id = $1 and title like '%Org A%'`, [OWNER_B]);
  if (supplierSees.rows.length === 0) ok("and the supplier is told nothing that names the buyer yet");
  else fail("no early name", JSON.stringify(supplierSees.rows));

  await db.query(`update exchange_intros set state = 'accepted', decided_at = now() where id = $1`, [INTRO]);
  await db.query(`insert into exchange_messages (intro_id, sender_side, body) values ($1, 'provider', 'Can deliver in two weeks.')`, [INTRO]);
  const counts = await queue();
  const accepted = await db.query<{ title: string }>(`select title from exchange_notifications where user_id = $1 and kind = 'intro_accepted'`, [OWNER_B]);
  if (accepted.rows[0]?.title.startsWith("Org A accepted")) ok("on acceptance the supplier is told, and may now see the buyer's name");
  else fail("accepted notice", JSON.stringify(accepted.rows));
  const msg = await db.query<{ title: string }>(`select title from exchange_notifications where user_id = $1 and kind = 'new_message'`, [OWNER_A]);
  if (counts.messages === 1 && msg.rows[0]?.title === "New message from Northwind Compute") ok("a new message reaches the other side");
  else fail("message notice", JSON.stringify({ counts, rows: msg.rows }));
  await db.query(`insert into exchange_messages (intro_id, sender_side, body) values ($1, 'provider', 'And a second one.')`, [INTRO]);
  if ((await queue()).messages === 0) ok("and a burst of messages is one notice an hour, not one each");
  else fail("message throttle", "more than one");

  // Re-confirm, and the owner fallback when the filer has gone.
  await db.query(
    `insert into exchange_needs (id, org_id, created_by, summary, visibility, decide_by, created_at, last_confirmed_at)
     values ($1, $2, null, 'An older request', 1, current_date + 10, now() - interval '20 days', now() - interval '20 days')`,
    [NEED_OLD, A],
  );
  await queue();
  const remind = await db.query<{ user_id: string }>(`select user_id from exchange_notifications where need_id = $1 and kind = 'reconfirm'`, [NEED_OLD]);
  if (remind.rows.length === 1 && remind.rows[0]!.user_id === OWNER_A) ok("halfway to its decide-by date, a request asks to be re-confirmed — to an owner if its filer is gone");
  else fail("reconfirm", JSON.stringify(remind.rows));

  // Who reads what.
  await db.exec("set local role authenticated");
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_B]);
  const others = await db.query(`select id from exchange_notifications where user_id <> $1`, [OWNER_B]);
  if (others.rows.length === 0) ok("each person reads only their own notifications");
  else fail("own notifications only", JSON.stringify(others.rows));
  await expectRejectTx(
    db,
    "a session cannot write a notification",
    `insert into exchange_notifications (org_id, user_id, kind, title, href, channel, dedupe_key) values ($1, $2, 'reconfirm', 'x', '/x', 'none', 'fake')`,
    [B, OWNER_B],
  );
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [OWNER_A]);
  const marked = await db.query<{ n: number }>(`select public.exchange_mark_notifications_read($1) as n`, [A]);
  if (Number(marked.rows[0]?.n) >= 2) ok("a person marks their own feed read");
  else fail("mark read", JSON.stringify(marked.rows));
  await expectRejectTx(db, "a session cannot queue notifications", `select public.exchange_queue_notifications()`);
  await db.exec("reset role");

  const probe = await db.query<{ v: boolean }>(`select public.migration_0064_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0064_applied() exists for db:doctor");
  else fail("migration_0064_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0065 — Exchange trust and safety: reports, suspensions, spam limits, market demand");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // buyer workspace
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // supplier workspace
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const NEED = "65656565-0065-0065-0065-0000000000a1";
  const NEED_PRIVATE = "65656565-0065-0065-0065-0000000000a2";
  const PROV = "65656565-0065-0065-0065-0000000000b1";
  const OFFER = "65656565-0065-0065-0065-0000000000c1";
  const INTRO = "65656565-0065-0065-0065-0000000000e1";

  await db.exec("begin");
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  await db.query(
    `insert into exchange_needs (id, org_id, created_by, category_id, summary, quantity, country, visibility, intent_band)
     values ($1, $3, $4, $5, 'Acme needs 200 cards', 200, 'DE', 2, 'hot'), ($2, $3, $4, $5, 'A private one', 5, 'DE', 1, null)`,
    [NEED, NEED_PRIVATE, A, OWNER_A, leaf],
  );
  await db.query(`insert into exchange_provider_profiles (id, org_id, name, claimed_at) values ($1, $2, 'Northwind Compute', now())`, [PROV, B]);
  await db.query(`insert into exchange_offerings (id, provider_id, category_id, title, status) values ($1, $2, $3, 'H200 NVL cards', 'active')`, [OFFER, PROV, leaf]);
  await db.query(`insert into exchange_matches (need_id, offering_id, score) values ($1, $3, 80), ($2, $3, 70)`, [NEED, NEED_PRIVATE, OFFER]);
  await db.query(
    `insert into exchange_intros (id, need_id, offering_id, buyer_org_id, provider_org_id, direction, state, decided_at)
     values ($1, $2, $3, $4, $5, 'provider', 'accepted', now())`,
    [INTRO, NEED, OFFER, A, B],
  );
  await db.query(`insert into exchange_messages (intro_id, sender_org_id, sender_side, body) values ($1, $2, 'provider', 'Buy from our other site')`, [INTRO, B]);
  const MSG = (await db.query<{ id: string }>(`select id from exchange_messages where intro_id = $1`, [INTRO])).rows[0]!.id;

  await db.exec("set local role authenticated");
  const expectEqual = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = (u: string) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);

  // ── Reports ──
  await as(OWNER_B);
  const rep = (await db.query<{ id: string }>(`select public.exchange_report('need', $1, 'fake_buyer', 'Looks made up') as id`, [NEED])).rows[0]!.id;
  await engine();
  const row = await db.query<{ subject_org_id: string; reporter_org_id: string; state: string }>(`select subject_org_id, reporter_org_id, state from exchange_reports where id = $1`, [rep]);
  if (row.rows[0]?.subject_org_id === A && row.rows[0].reporter_org_id === B && row.rows[0].state === "open") ok("a supplier reports a request it was shown as a card, and the report names the buyer's workspace");
  else fail("report a need from a card", JSON.stringify(row.rows));
  await db.exec("set local role authenticated");
  await as(OWNER_B);
  const again = (await db.query<{ id: string }>(`select public.exchange_report('need', $1, 'spam') as id`, [NEED])).rows[0]!.id;
  if (again === rep) ok("reporting the same thing twice is one open report");
  else fail("one open report per subject", again);
  await expectRejectTx(db, "a request the buyer keeps below level 2 cannot be reported — it was never shown", `select public.exchange_report('need', $1, 'spam')`, [NEED_PRIVATE]);
  await expectRejectTx(db, "a supplier cannot report its own offering", `select public.exchange_report('offering', $1, 'spam')`, [OFFER]);
  await expectRejectTx(db, "an unknown reason is refused", `select public.exchange_report('message', $1, 'dislike')`, [MSG]);
  await expectRejectTx(db, "a session cannot write a report directly", `insert into exchange_reports (reporter_org_id, subject_type, subject_id, reason) values ($1, 'need', $2, 'spam')`, [B, NEED]);
  const mine = await db.query(`select * from public.exchange_my_reports($1)`, [B]);
  const raw = await db.query(`select * from exchange_reports`);
  if (raw.rows.length === 0) ok("no session reads the reports table, which names the workspace behind an anonymous request");
  else fail("reports table unreadable", JSON.stringify(raw.rows));
  if (mine.rows.length === 1 && !JSON.stringify(mine.rows).includes(A)) ok("the reporter reads their own reports, without who they are about");
  else fail("reporter reads own", JSON.stringify(mine.rows));

  await as(OWNER_A);
  const theirs = await db.query(`select id from public.exchange_my_reports($1)`, [A]);
  if (theirs.rows.length === 0) ok("the reported party cannot read reports about them");
  else fail("reported party reads nothing", JSON.stringify(theirs.rows));
  const msgReport = (await db.query<{ id: string }>(`select public.exchange_report('message', $1, 'spam', 'Pushes me off-platform') as id`, [MSG])).rows[0]!.id;
  await engine();
  const msgRow = await db.query<{ subject_org_id: string }>(`select subject_org_id from exchange_reports where id = $1`, [msgReport]);
  await db.exec("set local role authenticated");
  await as(OWNER_A);
  if (msgRow.rows[0]?.subject_org_id === B) ok("a buyer reports a supplier's message, and the report is about the sender");
  else fail("report a message", JSON.stringify(msgRow.rows));
  const offerReport = (await db.query<{ id: string }>(`select public.exchange_report('offering', $1, 'misrepresentation') as id`, [OFFER])).rows[0]!.id;
  if (offerReport) ok("a buyer reports an offering it was matched with");
  else fail("report offering", "none");
  await expectRejectTx(db, "a session cannot read the operator's queue", `select * from public.exchange_report_queue()`);
  await expectRejectTx(db, "or decide a report", `select public.exchange_resolve_report($1, 'dismiss')`, [rep]);

  // ── Operator ──
  await engine();
  const queue = await db.query<{ report_id: string; subject_org: string; open_reports_on_org: string }>(`select report_id, subject_org, open_reports_on_org from public.exchange_report_queue()`);
  if (queue.rows.length === 3 && Number(queue.rows[0]!.open_reports_on_org) >= 1) ok("the operator's queue lists open reports, the most-reported workspace first");
  else fail("queue", JSON.stringify(queue.rows));
  await expectRejectTx(db, "an unknown action is refused", `select public.exchange_resolve_report($1, 'ban')`, [msgReport]);
  const removed = await db.query<{ s: string }>(`select public.exchange_resolve_report($1, 'remove', 'Off-platform solicitation') as s`, [msgReport]);
  const gone = await db.query(`select id from exchange_messages where id = $1`, [MSG]);
  if (removed.rows[0]?.s === "actioned" && gone.rows.length === 0) ok("removing a reported message deletes it and closes the report");
  else fail("remove message", JSON.stringify({ removed: removed.rows, gone: gone.rows }));
  await expectRejectTx(db, "a decided report cannot be decided again", `select public.exchange_resolve_report($1, 'dismiss')`, [msgReport]);
  await db.query(`select public.exchange_resolve_report($1, 'dismiss', 'Looks genuine')`, [offerReport]);
  const audit = await db.query<{ action: string }>(`select action from audit_logs where target_id = $1`, [msgReport]);
  if (audit.rows.some((a) => a.action === "exchange.moderated") && audit.rows.some((a) => a.action === "exchange.report_actioned")) ok("every decision is in the audit log of both workspaces");
  else fail("audit", JSON.stringify(audit.rows));

  // ── Suspension ──
  const suspended = await db.query<{ s: string }>(`select public.exchange_resolve_report($1, 'suspend', 'Repeated fake requests') as s`, [rep]);
  if (suspended.rows[0]?.s === "actioned" && (await db.query<{ v: boolean }>(`select public.exchange_suspended($1) as v`, [A])).rows[0]!.v) ok("suspending puts the reported workspace out of the Exchange");
  else fail("suspend", JSON.stringify(suspended.rows));
  await db.exec("set local role authenticated");
  await as(OWNER_B);
  const cards = await db.query(`select * from public.exchange_matched_cards($1)`, [B]);
  if (cards.rows.length === 0) ok("a suspended buyer's requests are no longer shown to suppliers");
  else fail("suspended buyer hidden", JSON.stringify(cards.rows));
  await engine();
  const recall = await db.query<{ id: string }>(`select * from public.exchange_recall_offerings($1, 10) as id`, [NEED]);
  if (recall.rows.length === 1) ok("a buyer's suspension does not remove suppliers from its own matching");
  else fail("recall unaffected", JSON.stringify(recall.rows));
  await db.query(`insert into exchange_suspensions (org_id, reason) values ($1, 'test')`, [B]);
  const recallB = await db.query(`select * from public.exchange_recall_offerings($1, 10)`, [NEED]);
  if (recallB.rows.length === 0) ok("a suspended supplier's offerings are not candidates");
  else fail("suspended supplier excluded", JSON.stringify(recallB.rows));
  await expectRejectTx(
    db,
    "no new introduction from or to a suspended workspace",
    `insert into exchange_intros (need_id, offering_id, buyer_org_id, provider_org_id, direction) values ($1, $2, $3, $4, 'provider')`,
    [NEED_PRIVATE, OFFER, A, B],
  );
  await expectRejectTx(db, "nor a message in an existing introduction", `insert into exchange_messages (intro_id, sender_side, body) values ($1, 'provider', 'hello')`, [INTRO]);
  const notice = await db.query(
    `insert into exchange_notifications (org_id, user_id, kind, title, href, channel, dedupe_key) values ($1, $2, 'reconfirm', 'x', '/x', 'none', 'k65') returning id`,
    [B, OWNER_B],
  );
  if (notice.rows.length === 0) ok("no notification is queued for a suspended workspace");
  else fail("notice skipped", JSON.stringify(notice.rows));
  await db.exec("set local role authenticated");
  await as(OWNER_A);
  const noFile = await db.query<{ s: string | null }>(`select public.exchange_my_suspension($1) as s`, [A]);
  if (noFile.rows[0]?.s === "Repeated fake requests") ok("a suspended workspace can read why it is suspended");
  else fail("my suspension", JSON.stringify(noFile.rows));
  await engine();
  await db.query(`update exchange_suspensions set lifted_at = now() where org_id = $1`, [B]);
  if ((await db.query<{ b: boolean }>(`select public.exchange_lift_suspension($1) as b`, [A])).rows[0]!.b) ok("lifting a suspension restores the workspace; nothing it had was deleted");
  else fail("lift", "false");
  await db.exec("set local role authenticated");
  await as(OWNER_B);
  if ((await db.query(`select * from public.exchange_matched_cards($1)`, [B])).rows.length === 1) ok("and its request is shown to suppliers again");
  else fail("restored", "no card");
  await engine();

  // ── Spam limits ──
  await engine();
  await db.query(`update auth.users set email_confirmed_at = null where id = $1`, [OWNER_A]);
  await db.exec("set local role authenticated");
  await as(OWNER_A);
  await expectRejectTx(db, "a request needs a confirmed email address", `insert into exchange_needs (org_id, summary) values ($1, 'From an unconfirmed address')`, [A]);
  await engine();
  await db.query(`update auth.users set email_confirmed_at = now() where id = $1`, [OWNER_A]);
  await db.query(`delete from exchange_needs where created_at > now() - interval '1 minute' and id not in ($1, $2)`, [NEED, NEED_PRIVATE]);
  await db.exec("set local role authenticated");
  await as(OWNER_A);
  for (let i = 0; i < 8; i++) await db.query(`insert into exchange_needs (org_id, summary) values ($1, $2)`, [A, `Request ${i}`]);
  await expectRejectTx(db, "a workspace may file at most 10 requests a day", `insert into exchange_needs (org_id, summary) values ($1, 'The eleventh')`, [A]);
  await engine();
  await db.query(`insert into exchange_needs (org_id, summary) values ($1, 'The engine is not limited')`, [A]);
  ok("the engine itself is not rate-limited");

  // ── Market demand ──
  await db.query(`delete from exchange_needs where id not in ($1, $2)`, [NEED, NEED_PRIVATE]);
  await db.query(`update exchange_needs set visibility = 0 where id in ($1, $2)`, [NEED, NEED_PRIVATE]);
  const seed = (n: number, country: string) =>
    db.query(
      `insert into exchange_needs (org_id, created_by, category_id, summary, country, visibility, intent_band)
       select $1, $2, $3, 'Demand', $4, 1, 'warm' from generate_series(1, $5)`,
      [A, OWNER_A, leaf, country, n],
    );
  const demand = async (user: string, org: string) => {
    await db.exec("set local role authenticated");
    await as(user);
    const r = await db.query<{ region: string; open_requests: string }>(`select region, open_requests from public.exchange_market_demand($1) order by region`, [org]);
    await engine();
    return r.rows.map((x) => `${x.region}:${x.open_requests}`);
  };
  await seed(9, "DE");
  expectEqual("nine requests in a region are not enough to show", await demand(OWNER_B, B), []);
  await seed(1, "FR");
  expectEqual("ten share Europe, so Europe is shown, as a count of ten", await demand(OWNER_B, B), ["Europe:10"]);
  await db.query(`delete from exchange_needs where category_id = $1 and summary = 'Demand'`, [leaf]);
  await seed(6, "DE");
  await seed(5, "US");
  expectEqual("two thin regions that together reach ten fold into Worldwide", await demand(OWNER_B, B), ["Worldwide:11"]);
  await db.query(`delete from exchange_needs where category_id = $1 and summary = 'Demand'`, [leaf]);
  await seed(10, "DE");
  await db.query(`update auth.users set email_confirmed_at = null where id = $1`, [OWNER_A]);
  expectEqual("requests from an unconfirmed address are not counted", await demand(OWNER_B, B), []);
  await db.query(`update auth.users set email_confirmed_at = now() where id = $1`, [OWNER_A]);
  expectEqual("a confirmed buyer's are", await demand(OWNER_B, B), ["Europe:10"]);
  await db.query(`insert into exchange_suspensions (org_id, reason) values ($1, 'test')`, [A]);
  expectEqual("a suspended buyer's are not", await demand(OWNER_B, B), []);
  await db.query(`update exchange_suspensions set lifted_at = now() where org_id = $1`, [A]);
  expectEqual("a workspace never sees its own requests in the totals", await demand(OWNER_A, A), []);
  await db.query(`update exchange_provider_profiles set deleted_at = now() where id = $1`, [PROV]);
  expectEqual("and a workspace with no supplier profile sees no market data at all", await demand(OWNER_B, B), []);
  await db.exec("set local role authenticated");
  await as(OWNER_A);
  await expectRejectTx(db, "a workspace cannot ask for another's demand view", `select * from public.exchange_market_demand($1)`, [B]);
  await engine();

  const probe = await db.query<{ v: boolean }>(`select public.migration_0065_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0065_applied() exists for db:doctor");
  else fail("migration_0065_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0066 — Exchange audit fixes: company firewall, introduction privacy, derived intent, paused offerings");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // buyer workspace
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // supplier workspace
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const CO = "66666666-0066-0066-0066-0000000000c1";
  const CO_PLAIN = "66666666-0066-0066-0066-0000000000c2";
  const NEED = "66666666-0066-0066-0066-0000000000a1";
  const PROV = "66666666-0066-0066-0066-0000000000b1";
  const OFFER = "66666666-0066-0066-0066-0000000000d1";
  const MATCH = "66666666-0066-0066-0066-0000000000e1";
  const eq = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);

  await db.exec("begin");
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  await engine();

  // ── The company side of the firewall ──
  await db.query(
    `insert into companies (id, org_id, canonical_domain, name) values ($1, $3, 'buyer-66.test', 'Buyer'), ($2, $3, 'plain-66.test', 'Plain')`,
    [CO, CO_PLAIN, B],
  );
  await db.query(`insert into opportunities (org_id, company_id, priority_reason, origin) values ($1, $2, 'Stated need.', 'exchange')`, [B, CO]);
  const origin = await db.query<{ origin: string }>(`select origin from companies where id = $1`, [CO]);
  eq("an Exchange opportunity makes its company Exchange", origin.rows[0]?.origin, "exchange");
  await expectRejectTx(db, "which is permanent", `update companies set origin = 'engine' where id = $1`, [CO]);
  for (const column of ["last_enriched_at", "last_researched_at", "last_signal_checked_at", "research_asked_at"]) {
    await expectRejectTx(db, `an Exchange company's ${column} cannot be written`, `update companies set ${column} = now() where id = $1`, [CO]);
    await expectAccept(db, `an ordinary company's ${column} still is`, `update companies set ${column} = now() where id = $1`, [CO_PLAIN]);
  }
  await expectAccept(db, "a person can still edit an Exchange company", `update companies set name = 'Buyer GmbH' where id = $1`, [CO]);
  const record = `insert into enrichment_records (org_id, entity_type, entity_id, provider, field, value) values ($1, 'company', $2, 'apollo', 'industry', '"x"'::jsonb)`;
  await expectRejectTx(db, "no enrichment record is written for an Exchange company", record, [B, CO]);
  await expectAccept(db, "one is for an ordinary company", record, [B, CO_PLAIN]);
  const queue = async (job: string, company: string) =>
    (await db.query(`insert into job_executions (org_id, job_name, payload, status) values ($1, $2, $3, 'queued') returning id`, [B, job, JSON.stringify({ companyId: company })])).rows.length;
  for (const job of ["enrich_company", "research_company", "fetch_company_signals", "profile_company"]) {
    eq(`${job} cannot be queued for an Exchange company`, await queue(job, CO), 0);
    eq(`${job} still is for an ordinary one`, await queue(job, CO_PLAIN), 1);
  }
  const born = await db.query<{ id: string }>(`insert into companies (org_id, canonical_domain, name, origin) values ($1, 'born-66.test', 'Born', 'exchange') returning id`, [B]);
  const bornJobs = await db.query<{ job_name: string }>(`select job_name from job_executions where payload ->> 'companyId' = $1`, [born.rows[0]!.id]);
  eq("a company created from an introduction is never profiled, even at birth", bornJobs.rows, []);

  // ── Sequences on the company's other opportunities ──
  const enroll = async (tag: string) => {
    const co = (await db.query<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id`, [B, `${tag}-66.test`, tag])).rows[0]!.id;
    const icp = (await db.query<{ id: string }>(`insert into icps (org_id, name) values ($1, $2) returning id`, [B, `ICP ${tag}`])).rows[0]!.id;
    const opp = (await db.query<{ id: string }>(`insert into opportunities (org_id, company_id, icp_id, priority_reason) values ($1, $2, $3, 'Engine.') returning id`, [B, co, icp])).rows[0]!.id;
    const camp = (await db.query<{ id: string }>(`insert into campaigns (org_id, name, status) values ($1, $2, 'active') returning id`, [B, tag])).rows[0]!.id;
    const enr = (await db.query<{ id: string }>(`insert into enrollments (org_id, campaign_id, opportunity_id, status, next_action_at) values ($1, $2, $3, 'active', now()) returning id`, [B, camp, opp])).rows[0]!.id;
    const msg = (await db.query<{ id: string }>(`insert into messages (org_id, enrollment_id, direction, body_text, to_email, scheduled_at) values ($1, $2, 'outbound', 'Hi', 'a@x.test', now()) returning id`, [B, enr])).rows[0]!.id;
    return { co, opp, camp, enr, msg };
  };
  const state = async (e: { enr: string; msg: string }) => {
    const r = await db.query<{ status: string; due: boolean; queued: boolean; error: string | null }>(
      `select e.status, e.next_action_at is not null as due, m.scheduled_at is not null as queued, m.error from enrollments e, messages m where e.id = $1 and m.id = $2`,
      [e.enr, e.msg],
    );
    const x = r.rows[0]!;
    return [x.status, x.due, x.queued, Boolean(x.error?.includes("Exchange"))];
  };
  const seq = await enroll("seq");
  const other = await enroll("other");
  const reply = (await db.query<{ id: string }>(`insert into messages (org_id, opportunity_id, direction, body_text, to_email, scheduled_at) values ($1, $2, 'outbound', 'A reply', 'a@x.test', now()) returning id`, [B, seq.opp])).rows[0]!.id;
  await db.query(`insert into opportunities (org_id, company_id, priority_reason, origin) values ($1, $2, 'Stated need.', 'exchange')`, [B, seq.co]);
  eq("an introduction stops the sequence on the company's ICP opportunity and withdraws its queued email", await state(seq), ["stopped", false, false, true]);
  eq("a reply a person wrote is left alone", (await db.query(`select 1 from messages where id = $1 and scheduled_at is not null and error is null`, [reply])).rows.length, 1);
  eq("another company's sequence goes on", await state(other), ["active", true, true, false]);
  await expectRejectTx(db, "the stopped sequence cannot be resumed", `update enrollments set status = 'active' where id = $1`, [seq.enr]);
  await expectAccept(db, "its other fields still can change", `update enrollments set current_step = 1 where id = $1`, [seq.enr]);
  const camp2 = (await db.query<{ id: string }>(`insert into campaigns (org_id, name, status) values ($1, 'second', 'active') returning id`, [B])).rows[0]!.id;
  await expectRejectTx(db, "nor a new one started on the ICP opportunity", `insert into enrollments (org_id, campaign_id, opportunity_id, status) values ($1, $2, $3, 'active')`, [B, camp2, seq.opp]);
  await expectAccept(db, "another company still can be enrolled", `insert into enrollments (org_id, campaign_id, opportunity_id, status) values ($1, $2, $3, 'active')`, [B, camp2, other.opp]);
  await db.query(`update enrollments set status = 'parked', parked_reason = 'x' where id = $1`, [other.enr]);
  await db.query(`update opportunities set company_id = $2 where id = $1`, [other.opp, seq.co]);
  eq("merging a company into an introduced one stops its sequences too, waiting ones included", (await state(other))[0], "stopped");

  // ── Derived intent ──
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  const parent = (await db.query<{ id: string }>(`select parent_id as id from exchange_categories where id = $1`, [leaf])).rows[0]!.id;
  await db.query(`update exchange_categories set attributes = '[]' where id = $1`, [leaf]);
  await db.query(
    `update exchange_categories set attributes = '[{"key":"item","label":"Item","required":true},{"key":"qty","label":"Quantity","required":true},{"key":"x","label":"Extra"}]' where id = $1`,
    [parent],
  );
  await db.query(`delete from exchange_needs where org_id = $1 and created_at > now() - interval '1 day'`, [A]);
  await as(OWNER_A);
  const full = `'{"item":{"value":"H200","kind":"fact"},"qty":{"value":"200","kind":"fact"}}'::jsonb`;
  await expectRejectTx(db, "a session cannot file a request already marked hot", `insert into exchange_needs (org_id, summary, intent_band) values ($1, 'Hot, honest', 'hot')`, [A]);
  await db.query(
    `insert into exchange_needs (id, org_id, category_id, summary, requirement, budget_max, currency, timeline, visibility, created_at, last_confirmed_at)
     values ($1, $2, $3, '200 H200 cards', ${full}, 100, 'EUR', 'this_month', 2, now() - interval '9 days', now() + interval '1 year')`,
    [NEED, A, leaf],
  );
  const filed = await db.query<{ intent_band: string; intent_dimensions: unknown; dated: boolean }>(
    `select intent_band, intent_dimensions, created_at > now() - interval '1 minute' and last_confirmed_at <= now() as dated from exchange_needs where id = $1`,
    [NEED],
  );
  eq("everything answered, a budget and a near timeline is hot", filed.rows[0]?.intent_band, "hot");
  eq("with its dimensions, the required fields read from the parent category", filed.rows[0]?.intent_dimensions, { budget: 100, timeline: 100, specificity: 100 });
  eq("a request cannot be backdated past the daily limit or pre-confirmed", filed.rows[0]?.dated, true);
  await expectRejectTx(db, "nor its band rewritten", `update exchange_needs set intent_band = 'warm' where id = $1`, [NEED]);
  await expectRejectTx(db, "nor its dimensions", `update exchange_needs set intent_dimensions = '{"budget":1}' where id = $1`, [NEED]);
  await expectRejectTx(db, "nor its confirmation date", `update exchange_needs set last_confirmed_at = now() + interval '1 day' where id = $1`, [NEED]);
  await db.query(`update exchange_needs set timeline = 'exploring', budget_max = null, requirement = '{}' where id = $1`, [NEED]);
  const cooled = await db.query<{ intent_band: string; intent_dimensions: unknown }>(`select intent_band, intent_dimensions from exchange_needs where id = $1`, [NEED]);
  eq("changing the answers re-scores the request", [cooled.rows[0]?.intent_band, cooled.rows[0]?.intent_dimensions], ["cool", { budget: null, timeline: 10, specificity: 0 }]);
  await db.query(`update exchange_needs set category_id = null where id = $1`, [NEED]);
  const thin = await db.query<{ intent_band: string | null }>(`select intent_band from exchange_needs where id = $1`, [NEED]);
  eq("with fewer than two measured the band is unknown, not cool", thin.rows[0]?.intent_band, null);
  await db.query(`update exchange_needs set category_id = $2 where id = $1`, [NEED, leaf]);
  const confirmed = await db.query<{ v: boolean }>(`select public.exchange_confirm_need($1) as v`, [NEED]);
  eq("Still needed dates the confirmation through its function", confirmed.rows[0]?.v, true);
  await expectRejectTx(db, "which does not leave the door open behind it", `update exchange_needs set last_confirmed_at = now() + interval '1 day' where id = $1`, [NEED]);
  await as(OWNER_B);
  await expectRejectTx(db, "another workspace cannot confirm it", `select public.exchange_confirm_need($1)`, [NEED]);

  // ── Paused offerings ──
  await engine();
  await db.query(`insert into exchange_provider_profiles (id, org_id, name, claimed_at) values ($1, $2, 'Northwind Compute', now())`, [PROV, B]);
  await db.query(`insert into exchange_offerings (id, provider_id, category_id, title, status) values ($1, $2, $3, 'H200 NVL cards', 'active')`, [OFFER, PROV, leaf]);
  await db.query(`insert into exchange_matches (id, need_id, offering_id, score) values ($1, $2, $3, 80)`, [MATCH, NEED, OFFER]);
  await as(OWNER_B);
  eq("an active offering's card is shown", (await db.query(`select * from public.exchange_matched_cards($1)`, [B])).rows.length, 1);
  await engine();
  await db.query(`update exchange_offerings set status = 'paused' where id = $1`, [OFFER]);
  await as(OWNER_B);
  eq("a paused offering's is not", (await db.query(`select * from public.exchange_matched_cards($1)`, [B])).rows.length, 0);
  await expectRejectTx(db, "nor can the supplier ask with it", `select public.exchange_request_intro($1)`, [MATCH]);
  await as(OWNER_A);
  await expectRejectTx(db, "or the buyer ask about it", `select public.exchange_request_intro($1)`, [MATCH]);
  await engine();
  await db.query(`update exchange_offerings set status = 'active' where id = $1`, [OFFER]);

  // ── Introductions: the supplier never reads the table ──
  await as(OWNER_B);
  const intro = (await db.query<{ id: string }>(`select public.exchange_request_intro($1) as id`, [MATCH])).rows[0]!.id;
  const seen = async () => {
    await as(OWNER_B);
    const raw = await db.query(`select * from exchange_intros`);
    const list = await db.query(`select * from public.exchange_intro_list($1)`, [B]);
    const detail = await db.query(`select public.exchange_intro_detail($1) as d`, [intro]);
    return { raw: raw.rows.length, list: list.rows.length, text: JSON.stringify([list.rows, detail.rows]) };
  };
  const hidden = (t: string) => ![A, NEED, OWNER_A, "Org A", "200 H200 cards"].some((x) => t.includes(x));
  const pending = await seen();
  eq("the supplier reads no row of the introductions table", pending.raw, 0);
  if (pending.list === 1 && hidden(pending.text)) ok("and its own read functions hold neither buyer, request nor decider before acceptance");
  else fail("nothing identifying before acceptance", pending.text);
  await engine();
  await db.query(`update exchange_intros set created_at = now() - interval '15 days' where id = $1`, [intro]);
  await db.query(`select public.exchange_expire()`);
  const stale = await seen();
  if (hidden(stale.text) && stale.text.includes('"stale"')) ok("a request nobody answered goes stale without revealing the buyer");
  else fail("stale reveals nothing", stale.text);
  await expectRejectTx(db, "nor can an outcome be reported on it", `select public.exchange_report_outcome($1, 'won')`, [intro]);
  await engine();
  await db.query(`update exchange_intros set state = 'closed' where id = $1`, [intro]);
  const closed = await seen();
  if (hidden(closed.text)) ok("nor does one the operator closed before it was answered");
  else fail("closed reveals nothing", closed.text);
  await engine();
  await db.query(`update exchange_intros set state = 'requested', created_at = now() where id = $1`, [intro]);
  await as(OWNER_A);
  eq("the buyer reads its own introduction", (await db.query(`select id from exchange_intros`)).rows.length, 1);
  await db.query(`select public.exchange_decide_intro($1, true)`, [intro]);
  await db.query(`select public.exchange_send_message($1, 'Hello')`, [intro]);
  const open = await seen();
  if (open.text.includes("Org A") && open.text.includes(NEED)) ok("after acceptance the supplier sees who the buyer is");
  else fail("revealed after acceptance", open.text);
  eq("still not from the table", open.raw, 0);
  eq("and reads the messages", (await db.query(`select id from exchange_messages where intro_id = $1`, [intro])).rows.length, 1);
  await engine();
  await db.query(`update exchange_intros set state = 'stale' where id = $1`, [intro]);
  if ((await seen()).text.includes("Org A")) ok("an accepted introduction that goes quiet keeps what was revealed");
  else fail("accepted then stale", "hidden");

  // ── Engine-only functions ──
  for (const call of ["exchange_prune()", "exchange_expire()"]) {
    await db.exec("reset role");
    await expectRejectTx(db, `a session cannot run ${call}`, `select public.${call}`);
  }
  await engine();
  const exposed = await db.query<{ function_name: string }>(`select * from public.engine_only_exposed()`);
  if (Array.isArray(exposed.rows)) ok("engine_only_exposed() reports for db:doctor");
  const probe = await db.query<{ v: boolean }>(`select public.migration_0066_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0066_applied() exists for db:doctor");
  else fail("migration_0066_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0067 — seats, HubSpot status, Exchange attention and metrics");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const VIEWER_A = "22222222-2222-2222-2222-222222222222";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const JOINER = "67676767-0067-0067-0067-000000000001";
  const eq = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  await db.exec("begin");
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  await engine();

  // ── Seats ──
  await db.query(`insert into auth.users (id, email) values ($1, 'joiner@a.test')`, [JOINER]);
  const members = Number((await db.query<{ n: number }>(`select count(*)::int as n from memberships where org_id = $1 and deleted_at is null`, [A])).rows[0]!.n);
  const setSeats = async (n: number) => {
    await engine();
    await db.query(`update plans set limits = limits || jsonb_build_object('seats', $1::int) where id in (select plan_id from organizations where id = $2)`, [n, A]);
  };
  await setSeats(members);
  await as(OWNER_A);
  const full = await db.query<{ used: string; quota: string; allowed: boolean }>(`select * from public.org_seats($1)`, [A]);
  eq("seats are the people in the workspace, not a monthly counter", [full.rows[0]!.allowed, Number(full.rows[0]!.quota)], [false, members]);
  const join = `insert into memberships (org_id, user_id, role) values ($1, $2, 'member') on conflict (org_id, user_id) do update set deleted_at = null`;
  await expectRejectTx(db, "nobody is admitted past the limit", join, [A, JOINER]);
  await expectAccept(db, "somebody already in is not counted twice", join, [A, VIEWER_A]);
  await as(OWNER_B);
  eq("another workspace's seats are not readable", (await db.query(`select * from public.org_seats($1)`, [A])).rows.length, 0);
  await setSeats(members + 1);
  await as(OWNER_A);
  await expectAccept(db, "with a free seat they are admitted", join, [A, JOINER]);

  // ── HubSpot ──
  await engine();
  await db.query(`insert into hubspot_connections (org_id, access_token, hub_id) values ($1, 'sealed', '42') on conflict (org_id) do update set hub_id = '42'`, [A]);
  await as(VIEWER_A);
  const hub = await db.query<Record<string, unknown>>(`select * from public.hubspot_status($1)`, [A]);
  eq("a member who is not an admin sees that HubSpot is connected", hub.rows[0]?.hub_id, "42");
  eq("and never the token", Object.keys(hub.rows[0] ?? {}).includes("access_token"), false);
  await as(OWNER_B);
  eq("another workspace's connection is not readable", (await db.query(`select * from public.hubspot_status($1)`, [A])).rows.length, 0);

  // ── Attention (DN-82) ──
  await engine();
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  const need = (await db.query<{ id: string }>(`insert into exchange_needs (org_id, created_by, category_id, summary, visibility) values ($1, $2, $3, '200 cards', 2) returning id`, [A, OWNER_A, leaf])).rows[0]!.id;
  const prov = (await db.query<{ id: string }>(`insert into exchange_provider_profiles (org_id, name, claimed_at) values ($1, 'Northwind Compute', now()) returning id`, [B])).rows[0]!.id;
  const offer = (await db.query<{ id: string }>(`insert into exchange_offerings (provider_id, category_id, title, status) values ($1, $2, 'H200 cards', 'active') returning id`, [prov, leaf])).rows[0]!.id;
  const intro = (await db.query<{ id: string }>(`insert into exchange_intros (need_id, offering_id, buyer_org_id, provider_org_id, direction, state) values ($1, $2, $3, $4, 'provider', 'requested') returning id`, [need, offer, A, B])).rows[0]!.id;
  const waits = async (u: string, org: string) => {
    await as(u);
    return (await db.query<{ kind: string; title: string; subject: string }>(`select kind, title, subject from public.exchange_attention($1)`, [org])).rows;
  };
  eq("a supplier's request waits on the buyer", await waits(OWNER_A, A), [{ kind: "exchange-intro", title: "Northwind Compute", subject: "200 cards" }]);
  eq("and on nobody else", await waits(OWNER_B, B), []);
  await as(OWNER_B);
  await expectRejectTx(db, "nor can one workspace ask about another", `select * from public.exchange_attention($1)`, [A]);
  await engine();
  await db.query(`update exchange_intros set state = 'accepted', decided_at = now() where id = $1`, [intro]);
  await db.query(`insert into exchange_messages (intro_id, sender_org_id, sender_side, body, created_at) values ($1, $2, 'buyer', 'Hello', now())`, [intro, A]);
  eq("an unread message waits on the other side", (await waits(OWNER_B, B)).map((r) => [r.kind, r.subject]), [["exchange-message", "H200 cards"]]);
  eq("not on its sender", await waits(OWNER_A, A), []);
  await as(OWNER_B);
  await db.query(`select public.exchange_mark_intro_read($1)`, [intro]);
  eq("and stops waiting once read", await waits(OWNER_B, B), []);

  // ── Metrics ──
  await as(OWNER_A);
  await expectRejectTx(db, "metrics span workspaces, so no session reads them", `select * from public.exchange_metrics(30)`);
  await engine();
  await db.query(`delete from exchange_needs where id <> $1`, [need]);
  await db.query(`delete from exchange_intake_sessions`);
  await db.query(`insert into exchange_matches (need_id, offering_id, score) values ($1, $2, 80)`, [need, offer]);
  await db.query(
    `insert into exchange_intake_sessions (org_id, user_id, direction, status, turns, requirement) values
       ($1, $2, 'buy', 'completed', 4, '{"qty":{"value":"2","source":"answer"},"brand":{"value":null,"source":"skipped"}}'),
       ($1, $2, 'buy', 'abandoned', 1, '{"qty":{"value":null,"source":"skipped"}}')`,
    [A, OWNER_A],
  );
  const m = new Map((await db.query<{ metric: string; value: string | null }>(`select metric, value from public.exchange_metrics(30)`)).rows.map((r) => [r.metric, r.value === null ? null : Number(r.value)]));
  eq("match coverage and acceptance are shares", [m.get("match_coverage"), m.get("intro_acceptance"), m.get("accepted_intros_per_request")], [1, 1, 1]);
  eq("questionnaire completion, turns and skips per question", [m.get("intake_completion"), m.get("intake_turns"), m.get("skipped:qty"), m.get("skipped:brand")], [0.5, 4, 0.5, 1]);
  eq("an outcome nobody reported counts against the rate", m.get("outcome_rate"), 0);
  eq("with no model runs the failure rate is unknown, not zero", m.get("ai_failure_rate"), null);

  const probe = await db.query<{ v: boolean }>(`select public.migration_0067_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0067_applied() exists for db:doctor");
  else fail("migration_0067_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0068 — workspace purpose, alerts with no band, what to match next, demand totals");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const eq = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  await db.exec("begin");
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  const purpose = async (org: string) => (await db.query<{ purpose: string }>(`select purpose from organizations where id = $1`, [org])).rows[0]!.purpose;
  await engine();
  await db.exec(`update organizations set purpose = 'seller'; delete from exchange_needs`);
  const leaf = (await db.query<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`)).rows[0]!.id;
  const file = async () => (await db.query<{ id: string }>(`insert into exchange_needs (org_id, created_by, category_id, summary, visibility) values ($1, $2, $3, 'Cards', 2) returning id`, [A, OWNER_A, leaf])).rows[0]!.id;
  const need = await file();
  eq("a seller that files a request is both", await purpose(A), "both");
  await db.query(`update organizations set purpose = 'buyer' where id in ($1, $2)`, [A, B]);
  const second = await file();
  eq("a buyer that files another stays a buyer", await purpose(A), "buyer");
  const prov = (await db.query<{ id: string }>(`insert into exchange_provider_profiles (org_id, name, claimed_at) values ($1, 'Northwind', now()) returning id`, [B])).rows[0]!.id;
  eq("a buyer that lists supply is both", await purpose(B), "both");
  await expectRejectTx(db, "and nothing else is a purpose", `update organizations set purpose = 'broker' where id = $1`, [A]);

  // ── A request with no intent band ──
  const offer = (await db.query<{ id: string }>(`insert into exchange_offerings (provider_id, category_id, title, status) values ($1, $2, 'H200', 'active') returning id`, [prov, leaf])).rows[0]!.id;
  await db.query(`update exchange_categories set matching_enabled = true where id = $1`, [leaf]);
  await db.query(`update exchange_needs set intent_band = null where id = $1`, [need]);
  await db.query(`insert into exchange_matches (need_id, offering_id, score) values ($1, $2, 70)`, [need, offer]);
  await expectAccept(db, "a matched request with no intent band does not stop every alert", `select public.exchange_queue_notifications()`, []);
  eq("its supplier is alerted, as not hot", (await db.query(`select hot from exchange_notifications where need_id = $1 and org_id = $2 and kind = 'match_alert' limit 1`, [need, B])).rows, [{ hot: false }]);

  // ── What to match next ──
  const due = async () => (await db.query<{ need_id: string; key: string }>(`select need_id, key from public.exchange_needs_due(10)`)).rows;
  await db.query(`update exchange_matches set computed_at = now() + interval '1 second' where need_id = $1`, [need]);
  const first = await due();
  eq("a request never matched is due; one matched since the last supply change is not", first.map((r) => r.need_id), [second]);
  await db.query(`insert into job_executions (org_id, job_name, idempotency_key) values ($1, 'match_needs', $2)`, [A, first[0]!.key]);
  eq("one already queued does not hold a place", await due(), []);
  await db.query(`update exchange_matches set computed_at = now() - interval '30 hours' where need_id = $1`, [need]);
  eq("a stale match is due again", (await due()).map((r) => r.need_id), [need]);
  await as(OWNER_A);
  await expectRejectTx(db, "no session reads the queue", `select * from public.exchange_needs_due(10)`);

  // ── Demand totals ──
  await engine();
  await db.query(`delete from demand_signals where org_id in ($1, $2)`, [A, B]);
  const theme = (await db.query<{ id: string }>(`insert into demand_themes (org_id, title, kind, status, origin) values ($1, 'SSO', 'request', 'open', 'user') returning id`, [A])).rows[0]!.id;
  await db.query(
    `insert into demand_signals (org_id, kind, statement, source_type, source_id, theme_id)
       select $1, 'request', 'Asked ' || i, 'note', gen_random_uuid(), case when i <= 1200 then $2::uuid end from generate_series(1, 1205) i`,
    [A, theme],
  );
  await as(OWNER_A);
  const w = new Map((await db.query<{ theme_id: string | null; signals: string }>(`select theme_id, signals from public.demand_weights($1)`, [A])).rows.map((r) => [r.theme_id, Number(r.signals)]));
  eq("totals count past the API's row cap", [w.get(theme), w.get(null)], [1200, 5]);
  await as(OWNER_B);
  eq("another workspace's are not readable", (await db.query(`select * from public.demand_weights($1)`, [A])).rows.length, 0);

  await engine();
  const probe = await db.query<{ v: boolean }>(`select public.migration_0068_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0068_applied() exists for db:doctor");
  else fail("migration_0068_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

console.log("\n0069 — Exchange quotas");
{
  const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const OWNER_A = "11111111-1111-1111-1111-111111111111";
  const OWNER_B = "33333333-3333-3333-3333-333333333333";
  const eq = (name: string, got: unknown, want: unknown) =>
    JSON.stringify(got) === JSON.stringify(want) ? ok(name) : fail(name, `got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  await db.exec("begin");
  const engine = async () => {
    await db.exec("reset role");
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  };
  const as = async (u: string) => {
    await db.exec("set local role authenticated");
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
  };
  await engine();
  await db.exec(`delete from exchange_needs`);
  const file = `insert into exchange_needs (org_id, summary, visibility) values ($1, 'Cards', 2)`;
  await as(OWNER_A);
  eq("a plan with no limit shows none", (await db.query(`select * from public.exchange_quotas($1)`, [A])).rows, []);
  await expectAccept(db, "and refuses nothing", file, [A]);
  await engine();
  await db.query(`update plans set limits = limits || '{"needs_open": 2}' where id in (select plan_id from organizations where id = $1)`, [A]);
  await db.query(`insert into usage_counters (org_id, metric, period, used, "limit") values ($1, 'needs_open', date_trunc('month', now())::date, 0, 2) on conflict do nothing`, [A]);
  await as(OWNER_A);
  await db.query(file, [A]);
  eq("used and allowed are shown", (await db.query<{ metric: string; used: string; quota: string }>(`select metric, used, quota from public.exchange_quotas($1)`, [A])).rows.map((r) => [r.metric, Number(r.used), Number(r.quota)]), [["needs_open", 2, 2]]);
  await expectRejectTx(db, "past the limit is refused", file, [A]);
  await db.query(`update exchange_needs set status = 'paused' where id = (select id from exchange_needs where org_id = $1 limit 1)`, [A]);
  await expectAccept(db, "pausing one makes room", file, [A]);
  await expectRejectTx(db, "and reopening counts", `update exchange_needs set status = 'open' where org_id = $1 and status = 'paused'`, [A]);
  await expectAccept(db, "an open request can still be edited at the limit", `update exchange_needs set summary = 'Edited' where org_id = $1 and status = 'open'`, [A]);
  await as(OWNER_B);
  eq("another workspace's are not readable", (await db.query(`select * from public.exchange_quotas($1)`, [A])).rows, []);
  await engine();
  const probe = await db.query<{ v: boolean }>(`select public.migration_0069_applied() as v`);
  if (probe.rows[0]?.v === true) ok("migration_0069_applied() exists for db:doctor");
  else fail("migration_0069_applied() exists", JSON.stringify(probe.rows));
  await db.exec("rollback");
}

