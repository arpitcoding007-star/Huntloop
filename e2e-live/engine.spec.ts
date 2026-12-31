import { expect, test } from "@playwright/test";
import { APP, DOOR, VENDORS } from "./ports.mjs";

/**
 * The engine, driven the way production drives it (TEST-104, audit pass 24).
 *
 * Every other live test seeds rows with SQL and looks at screens. This one
 * calls `/api/jobs/tick`, the endpoint the scheduler calls, and follows one
 * prospect from enrolment to reply: the engine drafts, waits for approval,
 * sends once through Gmail (the simulator in vendors.mjs), keeps the sequence
 * waiting for its next step, and stops it when the reply is synced. Pass 20
 * found a wait state written as terminal twice; this is the journey that
 * would have caught it.
 */

type Person = { id: string; email: string; token: string; session: string };
type Sent = { id: string; threadId: string; mime: string };
const door = async <T>(body: Record<string, unknown>): Promise<T> => {
  const r = await fetch(DOOR, { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
  return (await r.json()) as T;
};
const sql = <T = Record<string, unknown>>(text: string, args: unknown[] = []) => door<T[]>({ op: "sql", text, args });
const one = async <T = Record<string, unknown>>(text: string, args: unknown[] = []) => (await sql<T>(text, args))[0];
const sent = async () => ((await (await fetch(`${VENDORS}/__state`)).json()) as { sent: Sent[] }).sent;
const BASE = APP;

/** One heartbeat: sweep, then run what is due. Jobs waiting on a backoff are made due first. */
async function tick(times = 2) {
  const jobs: { name?: string; ok?: boolean; detail?: string }[] = [];
  for (let i = 0; i < times; i++) {
    /* Periodic sweepers collapse to one run per period; a test needs each tick to sweep. */
    await sql(`delete from job_executions where org_id is null and status = 'succeeded'`);
    await sql(`update job_executions set run_at = now() where status = 'queued'`);
    const r = await fetch(`${BASE}/api/jobs/tick?limit=25`, { headers: { authorization: "Bearer live-cron" } });
    expect(r.status, "the tick runs").toBe(200);
    jobs.push(...(((await r.json()) as { jobs?: typeof jobs }).jobs ?? []));
  }
  return jobs;
}

const stamp = Date.now().toString(36);
const ORG = `engine-${stamp}`;
const DOMAIN = `prospect-${stamp}.test`;

test("one prospect goes from enrolment to reply through the real tick (TEST-104)", async ({ page, context }) => {
  test.setTimeout(240_000);
  const owner = await door<Person>({ op: "user", email: `engine-${stamp}@live.test` });
  await context.clearCookies();
  const chunks = owner.session.match(/.{1,3000}/g)!;
  await context.addCookies(
    chunks.map((value, i) => ({ name: chunks.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", value, domain: "127.0.0.1", path: "/" })),
  );

  const org = await one<{ id: string }>(
    `insert into organizations (name, slug, onboarding_step, onboarding_completed_at, settings)
     values ($1, $1, 'done', now(), '{"compliance": {"postalAddress": "1 Audit Street, London"}}'::jsonb) returning id`,
    [ORG],
  );
  const orgId = org!.id;
  await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'owner')`, [orgId, owner.id]);
  await sql(`update plans set limits = limits || '{"seats": 50, "ai_runs": 5000, "emails": 500}'::jsonb`);
  await sql(`delete from platform_pauses`);

  const company = await one<{ id: string }>(
    /* No country: the business-hours gate would hold the send until morning
       somewhere, which depends on when the suite runs. */
    `insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Prospect Co') returning id`,
    [orgId, DOMAIN],
  );
  const opp = await one<{ id: string }>(
    `insert into opportunities (org_id, company_id, priority, priority_reason, status) values ($1, $2, 'warm', 'engine journey', 'qualified') returning id`,
    [orgId, company!.id],
  );
  const person = await one<{ id: string }>(
    `insert into people (org_id, company_id, first_name, last_name, is_decision_maker) values ($1, $2, 'Ana', 'Ruiz', true) returning id`,
    [orgId, company!.id],
  );
  await sql(`update opportunities set primary_person_id = $2 where id = $1`, [opp!.id, person!.id]);
  await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, 'deliverable')`, [
    orgId,
    person!.id,
    `ana@${DOMAIN}`,
  ]);

  await test.step("Gmail connects through OAuth, against the simulator", async () => {
    const start = await page.request.get(`${BASE}/api/mailboxes/gmail/start?org=${ORG}`, { maxRedirects: 0 });
    const location = new URL(start.headers().location!);
    const callback = location.searchParams.get("redirect_uri")!.replace("localhost", "127.0.0.1");
    await page.goto(`${callback}?code=simulated&state=${encodeURIComponent(location.searchParams.get("state")!)}`);
    await expect.poll(async () => (await sql(`select 1 from mailboxes where org_id = $1 and provider = 'gmail'`, [orgId])).length).toBe(1);
    await sql(`update mailboxes set status = 'connected', last_sync_at = now() where org_id = $1`, [orgId]);
  });

  const campaign = await one<{ id: string }>(
    `insert into campaigns (org_id, name, status, autonomy_level, started_at) values ($1, 'Engine journey', 'active', 1, now()) returning id`,
    [orgId],
  );
  const sequence = await one<{ id: string }>(`insert into sequences (org_id, campaign_id, name) values ($1, $2, 'Main') returning id`, [orgId, campaign!.id]);
  await sql(
    `insert into sequence_steps (org_id, sequence_id, position, kind, delay_hours, template) values
       ($1, $2, 1, 'email', 0, '{"subject": "Step 1", "body": "Template body 1"}'::jsonb),
       ($1, $2, 2, 'email', 72, '{"subject": "Step 2", "body": "Template body 2"}'::jsonb)`,
    [orgId, sequence!.id],
  );
  const enrollment = await one<{ id: string }>(
    `insert into enrollments (org_id, campaign_id, opportunity_id, next_action_at) values ($1, $2, $3, now()) returning id`,
    [orgId, campaign!.id, opp!.id],
  );
  const latest = () =>
    one<{ id: string; approved_by: string | null; sent_at: string | null; wait_reason: string | null; error: string | null }>(
      `select id, approved_by, sent_at, wait_reason, error from messages where org_id = $1 and direction = 'outbound' order by created_at desc limit 1`,
      [orgId],
    );

  await test.step("the engine drafts the first email, and sends nothing before approval", async () => {
    const jobs = await tick(3);
    const draft = await latest();
    expect(draft, JSON.stringify(jobs.filter((j) => /advance|draft/.test(j.name ?? "")))).toBeTruthy();
    expect(draft!.sent_at).toBeNull();
    expect(draft!.approved_by).toBeNull();
    await tick(2);
    expect(await sent()).toHaveLength(0);
  });

  await test.step("approving sends it once, from Gmail, with an unsubscribe header", async () => {
    await page.goto(`/${ORG}/inbox`);
    await page.getByRole("button", { name: /^approve$/i }).first().click();
    /* It says who it goes to, and asks once more. */
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect.poll(async () => (await latest())!.approved_by).not.toBeNull();
    for (let i = 0; i < 4 && (await sent()).length === 0; i++) {
      /* Enrichment by the simulator fills in a country, and the business-hours
         gate then holds the send on that country's weekend or night: this
         journey would pass or fail by the time it runs. Keep the company
         without a country, as it was created. */
      await sql(`update companies set country = null where org_id = $1`, [orgId]);
      await sql(`update messages set not_before = null where org_id = $1`, [orgId]);
      await tick(2);
    }
    const out = await sent();
    expect(out, JSON.stringify(await latest())).toHaveLength(1);
    expect(out[0]!.mime).toMatch(/List-Unsubscribe/i);
    await tick(3);
    expect(await sent(), "the same email is never sent twice").toHaveLength(1);
  });

  await test.step("the sequence waits for its next step rather than ending", async () => {
    const e = await one<{ status: string; next_action_at: string | null }>(`select status, next_action_at from enrollments where id = $1`, [enrollment!.id]);
    expect(e!.status).toBe("active");
    expect(e!.next_action_at).not.toBeNull();
  });

  await test.step("a reply is synced onto its thread and stops the sequence", async () => {
    const [first] = await sent();
    await fetch(`${VENDORS}/__inbox`, {
      method: "POST",
      body: JSON.stringify({ threadId: first!.threadId, from: `Ana Ruiz <ana@${DOMAIN}>`, subject: "Re: Step 1", text: "Interested. Can we talk Tuesday?" }),
    });
    await sql(`update mailboxes set last_sync_at = now() - interval '1 day' where org_id = $1`, [orgId]);
    await expect
      .poll(
        async () => {
          await tick(1);
          return (await sql(`select 1 from messages where org_id = $1 and direction = 'inbound'`, [orgId])).length;
        },
        { timeout: 60_000, intervals: [500] },
      )
      .toBeGreaterThan(0);
    const e = await one<{ status: string }>(`select status from enrollments where id = $1`, [enrollment!.id]);
    expect(e!.status).not.toBe("active");
    await tick(2);
    expect(await sent(), "nothing more is sent after a reply").toHaveLength(1);
  });
});

test("a company HubSpot has as a customer is held before the first email, until a person resumes it", async () => {
  test.setTimeout(120_000);
  process.env.MAILBOX_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  const { encryptSecret } = await import("../packages/db/src/crypto");
  const org = (await one<{ id: string }>(`insert into organizations (name, slug, onboarding_step, onboarding_completed_at) values ($1, $1, 'done', now()) returning id`, [`standing-${stamp}`]))!.id;
  await sql(`insert into hubspot_connections (org_id, access_token, hub_id) values ($1, $2, '4242')`, [org, encryptSecret("pat-live")]);
  const company = await one<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Customer Co') returning id`, [org, `customer-${stamp}.test`]);
  const opp = await one<{ id: string }>(`insert into opportunities (org_id, company_id, priority, priority_reason, status) values ($1, $2, 'warm', 'synthetic', 'qualified') returning id`, [org, company!.id]);
  const person = await one<{ id: string }>(`insert into people (org_id, company_id, first_name, last_name, is_decision_maker) values ($1, $2, 'Cara', 'Lee', true) returning id`, [org, company!.id]);
  await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, 'deliverable')`, [org, person!.id, `cara@customer-${stamp}.test`]);
  for (const name of ["One", "Two"]) {
    const campaign = await one<{ id: string }>(`insert into campaigns (org_id, name, status, autonomy_level, started_at) values ($1, $2, 'active', 0, now()) returning id`, [org, name]);
    const sequence = await one<{ id: string }>(`insert into sequences (org_id, campaign_id, name) values ($1, $2, 'Main') returning id`, [org, campaign!.id]);
    await sql(`insert into sequence_steps (org_id, sequence_id, position, kind, template) values ($1, $2, 0, 'email', '{"mode": "template", "subject": "Hello", "body": "Hi {{first_name}}"}'::jsonb)`, [org, sequence!.id]);
    await sql(`insert into enrollments (org_id, campaign_id, opportunity_id, next_action_at) values ($1, $2, $3, now())`, [org, campaign!.id, opp!.id]);
  }
  const state = () => sql<{ status: string; parked_reason: string | null }>(`select status, parked_reason from enrollments where org_id = $1 order by created_at`, [org]);
  const drafts = () => sql(`select id from messages where org_id = $1`, [org]);

  await tick(3);
  expect((await state()).map((e) => [e.status, /already has this company as a customer/.test(e.parked_reason ?? "")])).toEqual([["parked", true], ["parked", true]]);
  expect(await drafts()).toHaveLength(0);
  expect(await sql(`select kind, source_url from evidence where org_id = $1 and field = 'hubspot_standing'`, [org])).toEqual([{ kind: "fact", source_url: "https://app.hubspot.com/contacts/4242/company/77" }]);

  /* What the Resume button writes. */
  await sql(`update enrollments set status = 'active', parked_reason = null, next_action_at = now() where org_id = $1 and campaign_id = (select id from campaigns where org_id = $1 and name = 'One')`, [org]);
  await tick(3);
  expect(await drafts(), "resumed, it is written; the other stays held").toHaveLength(1);
  expect((await state()).filter((e) => e.status === "parked")).toHaveLength(1);
});
