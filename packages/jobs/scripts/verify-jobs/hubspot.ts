/** sync_hubspot, end to end. */
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { syncHubspot } from "../../src/handlers/sync-hubspot.ts";
import { expect, expectEqual, fakeClient, ORG_A } from "./harness.ts";
import { encryptSecret } from "./fixtures.ts";

/* ── sync_hubspot, end to end ───────────────────────────────────────────────
   The push path, with a fake HubSpot and a fake database. What is worth
   holding down here is not "does fetch work" — `@huntloop/crm` tests that —
   but the three decisions this handler owns and that would keep *looking*
   correct if they broke: a second sync must update the deal it already
   created rather than making another one, HubSpot's stage must come back as
   evidence rather than as a status overwrite, and an undecryptable
   credential must stop permanently instead of retrying a key that will not
   change by itself. */

/* `MAILBOX_ENCRYPTION_KEY` is already set by `fixtures.ts`, which runs first —
   one key covers every stored credential, which is the decision recorded in
   `packages/db/src/crypto.ts`. These tests inherit it rather than setting a
   second one, so if that decision is ever reversed they fail here too. */
function hubspotWorld(
  options: { existingDealId?: string | null; dealGone?: boolean; dealSearchHit?: string; suppressed?: boolean } = {},
) {
  const existing = options.existingDealId ?? null;

  const { client, calls } = fakeClient({
    "select:hubspot_connections": {
      data: { access_token: encryptSecret("pat-na1-test"), hub_id: "4242", is_enabled: true },
      error: null,
    },
    "select:organizations": { data: { slug: "acme-co" }, error: null },
    "select:opportunities": {
      data: {
        id: "opp1",
        company_id: "co1",
        primary_person_id: "pp1",
        why_now: "Posted three AE roles this week.",
        status: "qualified",
      },
      error: null,
    },
    "select:companies": {
      data: { id: "co1", name: "Acme", canonical_domain: "acme.com", industry: "SaaS", employee_count: 180 },
      error: null,
    },
    "select:opportunity_scores": { data: { score: 78, icp_fit: 82, trigger_freshness: 96, decision_maker_accessibility: 71, problem_severity: null }, error: null },
    "select:company_triggers": { data: { event_date: "2026-12-14T09:30:00Z" }, error: null },
    "select:people": { data: { id: "pp1", first_name: "Dana", last_name: "Reed", title: "VP Sales" }, error: null },
    "select:contact_points": { data: [{ value: "dana@acme.com" }], error: null },
    ...(options.suppressed
      ? { "rpc:can_contact": { data: [{ allowed: false, reason: "suppressed", detail: {} }], error: null } }
      : {}),
    "select:external_ids": {
      data: existing ? [{ provider_id: existing }] : [],
      error: null,
    },
  });
  setAdminClientForTests(client);

  const http: Array<{ method: string; url: string; body?: string }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const u = String(url);
    http.push({ method, url: u, body: typeof init?.body === "string" ? init.body : undefined });

    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

    if (u.includes("/properties/deals")) return json({ message: "exists" }, 409);
    if (options.dealGone && method === "PATCH" && u.includes("/objects/")) return json({ message: "not found" }, 404);
    if (options.dealSearchHit && u.includes("/objects/deals/search")) return json({ results: [{ id: options.dealSearchHit }] });
    if (u.includes("/search")) return json({ results: [] });
    if (u.includes("/pipelines/deals")) {
      return json({ results: [{ stages: [{ id: "presentationscheduled", label: "Demo scheduled" }] }] });
    }
    if (u.includes("/crm/v4/")) return new Response(null, { status: 204 });
    if (method === "GET" && u.includes("/objects/deals/")) {
      return json({ properties: { dealstage: "presentationscheduled" } });
    }
    if (u.includes("/objects/companies")) return json({ id: "hs-co-1" });
    if (u.includes("/objects/contacts")) return json({ id: "hs-ct-1" });
    if (u.includes("/objects/deals")) return json({ id: "hs-deal-1" });
    return json({});
  }) as typeof fetch;

  return {
    calls,
    http,
    restore: () => {
      globalThis.fetch = original;
      setAdminClientForTests(null);
    },
    ctx: {
      scope: new OrgScope(ORG_A, client),
      payload: { opportunityId: "opp1" },
      job: { id: "job-1", org_id: ORG_A, job_name: "sync_hubspot" } as never,
      now: new Date(),
    },
  };
}

console.log("\nsync_hubspot — the first push creates, and records what it created");
{
  const world = hubspotWorld();
  const outcome = await syncHubspot(world.ctx);

  expect("the sync succeeds", outcome.ok === true);
  expect(
    "a deal is created",
    world.http.some((c) => c.method === "POST" && /\/objects\/deals$/.test(c.url)),
    JSON.stringify(world.http),
  );
  const dealPost = world.http.find((c) => c.method === "POST" && /\/objects\/deals$/.test(c.url));
  expectEqual(
    "the newest signal's date rides along as huntloop_evidence_date",
    (JSON.parse(dealPost?.body ?? "{}") as { properties?: Record<string, string> }).properties?.huntloop_evidence_date,
    "2026-12-14",
  );
  expectEqual(
    "the score taken apart rides along as huntloop_score_reasons, unmeasured named",
    (JSON.parse(dealPost?.body ?? "{}") as { properties?: Record<string, string> }).properties?.huntloop_score_reasons,
    "Strongest: Trigger freshness (96). Weakest: Decision-maker accessibility (71). Not measured: Problem severity, Evidence strength, Trigger strength, Buying likelihood, Product relevance.",
  );
  expect(
    "the company is associated to it",
    world.http.some((c) => c.method === "PUT" && c.url.includes("/associations/default/companies/")),
  );

  /* `OrgScope.upsert` normalises a single row into an array before it reaches
     the client — and injects `org_id` while it is there — so what a recorded
     call carries is always a list, never the object the handler passed. */
  const rowsOf = (verb: string, table: string) =>
    world.calls
      .filter((c) => c.table === table && c.verb === verb)
      .flatMap((c) => (Array.isArray(c.payload) ? c.payload : [c.payload]) as Record<string, unknown>[]);

  const linked = rowsOf("upsert", "external_ids");
  expectEqual(
    "every HubSpot id is remembered — company, contact and deal",
    linked.map((row) => row.entity_type).sort(),
    ["company", "opportunity", "person"],
  );
  expect(
    "and remembered against the right provider, so the next sync finds them",
    linked.every((row) => row.provider === "hubspot"),
  );

  const evidence = rowsOf("upsert", "evidence");
  expectEqual("HubSpot's stage is written as one evidence row", evidence.length, 1);
  expect(
    "carrying the readable label rather than the raw stage id",
    String(evidence[0]?.claim ?? "").includes("Demo scheduled"),
    String(evidence[0]?.claim),
  );
  expect(
    "and nothing wrote to opportunities — a CRM stage is recorded, not obeyed",
    !world.calls.some((c) => c.table === "opportunities" && c.verb === "update"),
  );

  world.restore();
}

console.log("\nsync_hubspot — the second push updates, and never creates a twin");
{
  const world = hubspotWorld({ existingDealId: "hs-deal-1" });
  const outcome = await syncHubspot(world.ctx);

  expect("the sync succeeds", outcome.ok === true);
  expect(
    "no second deal is created",
    !world.http.some((c) => c.method === "POST" && /\/objects\/deals$/.test(c.url)),
    JSON.stringify(world.http),
  );
  expect(
    "the existing one is patched instead",
    world.http.some((c) => c.method === "PATCH" && c.url.includes("/objects/deals/hs-deal-1")),
  );
  expect(
    "and associated again, so a first push whose association failed is repaired (CRM-001)",
    world.http.some((c) => c.method === "PUT" && c.url.includes("/objects/deals/hs-deal-1/associations/")),
  );

  world.restore();
}

console.log("\nsync_hubspot — a deal deleted in HubSpot, or another portal, is created afresh (CRM-003)");
{
  const world = hubspotWorld({ existingDealId: "hs-deal-old", dealGone: true });
  const outcome = await syncHubspot(world.ctx);

  expect("the sync succeeds", outcome.ok === true, JSON.stringify(outcome));
  expect(
    "a new deal is created",
    world.http.some((c) => c.method === "POST" && /\/objects\/deals$/.test(c.url)),
    JSON.stringify(world.http),
  );
  expect(
    "and the stale link is forgotten",
    world.calls.some((c) => c.table === "external_ids" && c.verb === "delete"),
  );

  world.restore();
}

console.log("\nsync_hubspot — a credential it cannot read stops, rather than retrying forever");
{
  const savedKey = process.env.MAILBOX_ENCRYPTION_KEY;
  const world = hubspotWorld();
  /* Rotate the key out from under the already-stored value — the real-world
     shape of this is an operator regenerating MAILBOX_ENCRYPTION_KEY, or a
     row that predates the column being encrypted at all. */
  process.env.MAILBOX_ENCRYPTION_KEY = "b".repeat(64);

  const outcome = await syncHubspot(world.ctx);

  expect("it fails", outcome.ok === false);
  expect(
    "permanently, because a rotated key does not fix itself on attempt three",
    outcome.ok === false && outcome.permanent === true,
  );
  expect("and nothing was sent to HubSpot", world.http.length === 0);
  expect(
    "the reason is written where the settings screen can show it",
    world.calls.some(
      (c) =>
        c.table === "hubspot_connections" &&
        c.verb === "update" &&
        Boolean((c.payload as { last_sync_error?: string })?.last_sync_error),
    ),
  );

  world.restore();
  if (savedKey === undefined) delete process.env.MAILBOX_ENCRYPTION_KEY;
  else process.env.MAILBOX_ENCRYPTION_KEY = savedKey;
}

console.log("\nsync_hubspot — an org that never connected HubSpot is a normal state, not a failure");
{
  const { client, calls } = fakeClient({
    /* No `select:hubspot_connections` entry: the fake client's default,
       `{ data: null, error: null }`, is exactly what "never connected"
       looks like from the database's side — the same state a fresh org is
       actually in, not a contrived one. */
  });
  setAdminClientForTests(client);

  const outcome = await syncHubspot({
    scope: new OrgScope(ORG_A, client),
    payload: { opportunityId: "opp1" },
    job: { id: "job-1", org_id: ORG_A, job_name: "sync_hubspot" } as never,
    now: new Date(),
  });

  expect("a missing connection succeeds by skipping", outcome.ok === true);
  expect(
    "and stops immediately — it never even reads the opportunity",
    !calls.some((c) => c.table === "opportunities"),
  );
  setAdminClientForTests(null);
}


console.log("\nsync_hubspot — a deal whose mapping was lost is adopted, not made twice (CRM-101)");
{
  /* HubSpot made the deal, then the response timed out (or the mapping
     write failed): no mapping, but the deal carries this opportunity's link. */
  const world = hubspotWorld({ dealSearchHit: "hs-deal-lost" });
  const outcome = await syncHubspot(world.ctx);

  expect("the sync succeeds", outcome.ok === true, JSON.stringify(outcome));
  expect(
    "no deal is created",
    !world.http.some((c) => c.method === "POST" && /\/objects\/deals$/.test(c.url)),
    JSON.stringify(world.http),
  );
  expect(
    "the found deal is mapped",
    world.calls.some(
      (c) =>
        c.table === "external_ids" &&
        c.verb === "upsert" &&
        (Array.isArray(c.payload) ? c.payload : [c.payload]).some(
          (r) => (r as Record<string, unknown>).entity_type === "opportunity" && (r as Record<string, unknown>).provider_id === "hs-deal-lost",
        ),
    ),
  );
  world.restore();
}

console.log("\nsync_hubspot — a suppressed person is not copied into HubSpot (CRM-106)");
{
  const world = hubspotWorld({ suppressed: true });
  const outcome = await syncHubspot(world.ctx);

  expect("the sync succeeds", outcome.ok === true, JSON.stringify(outcome));
  expect("no contact is sent", !world.http.some((c) => c.url.includes("/objects/contacts")), JSON.stringify(world.http));
  expect("the deal still is", world.http.some((c) => c.method === "POST" && /\/objects\/deals$/.test(c.url)));
  world.restore();
}

console.log("\nread_hubspot_stages — stages come back daily without a push (CRM-104)");
{
  const { readHubspotStages, scheduleCrmReadback } = await import("../../src/handlers/read-hubspot-stages.ts");
  const world = hubspotWorld({ existingDealId: "hs-deal-1" });
  const { client, calls } = fakeClient({
    "select:hubspot_connections": {
      data: { access_token: encryptSecret("pat-na1-test"), hub_id: "4242", is_enabled: true },
      error: null,
    },
    "select:external_ids": {
      data: [
        { entity_id: "opp1", provider_id: "hs-deal-1" },
        { entity_id: "opp-deleted", provider_id: "hs-deal-2" },
      ],
      error: null,
    },
    "select:opportunities": { data: [{ id: "opp1" }], error: null },
  });
  setAdminClientForTests(client);
  const outcome = await readHubspotStages({ ...world.ctx, scope: new OrgScope(ORG_A, client), payload: {} });

  expectEqual("one live deal read", outcome.ok ? (outcome.result as { read: number }).read : outcome, 1);
  expect("only GETs reach HubSpot", world.http.every((c) => c.method === "GET"), JSON.stringify(world.http));
  expect("the deleted opportunity's deal is not read", !world.http.some((c) => c.url.includes("hs-deal-2")));
  const evidence = calls.filter((c) => c.table === "evidence" && c.verb === "upsert");
  expectEqual("its stage is recorded as evidence", evidence.length, 1);
  expect("and the opportunity is not touched", !calls.some((c) => c.table === "opportunities" && c.verb === "update"));

  const sweep = fakeClient({ "select:hubspot_connections": { data: [{ org_id: ORG_A }], error: null } });
  setAdminClientForTests(sweep.client);
  const swept = await scheduleCrmReadback({ ...world.ctx, payload: {} });
  const queued = sweep.calls.filter((c) => c.table === "job_executions" && c.verb === "insert").map((c) => c.payload as Record<string, unknown>);
  expect("the sweeper succeeds", swept.ok === true, JSON.stringify(swept));
  expectEqual("and queues one read per connected org", queued.map((q) => q.job_name), ["read_hubspot_stages"]);
  world.restore();
}
