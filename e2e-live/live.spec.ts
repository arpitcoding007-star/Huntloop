import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { APP, APP_PORT, DOOR } from "./ports.mjs";

type Person = { id: string; email: string; token: string; session: string };
const door = async <T>(body: Record<string, unknown>): Promise<T> => {
  const r = await fetch(DOOR, { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
  return (await r.json()) as T;
};
const sql = <T = Record<string, unknown>>(text: string, args: unknown[] = []) => door<T[]>({ op: "sql", text, args });
const refused = () => door<{ method: string; path: string; status: number; message: string }[]>({ op: "errors" });
/* A failed test restarts the worker, and the backend remembers the last one. */
const stamp = Date.now().toString(36);
const ACME = `acme-${stamp}`;
const SELLERS = `sellers-${stamp}`;
const person = (name: string) => door<Person>({ op: "user", email: `${name}-${stamp}@live.test` });
async function signIn(context: BrowserContext, p: Person) {
  await context.clearCookies();
  const name = "sb-127-auth-token";
  const chunks = p.session.match(/.{1,3000}/g)!;
  await context.addCookies(chunks.map((value, i) => ({ name: chunks.length > 1 ? `${name}.${i}` : name, value, domain: "127.0.0.1", path: "/" })));
}
const workspace = async (p: Person, slug: string, role = "owner") => {
  let [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [slug]);
  o ??= (await sql<{ id: string }>(`insert into organizations (name, slug, onboarding_step, onboarding_completed_at) values ($1, $1, 'done', now()) returning id`, [slug]))[0];
  await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, $3::org_role)`, [o!.id, p.id, role]);
  return o!.id;
};
async function clean(what: string) {
  const bad = (await refused()).map((e) => `${e.method} ${e.path.slice(0, 220)} → ${e.status} ${e.message.slice(0, 220)}`);
  expect(bad, what).toEqual([]);
}
const broken = /something went wrong|couldn.t load|could not be loaded|application error/i;

const SCREENS = ["dashboard", "analytics", "analyze", "assistant", "companies", "competitors", "contacts", "contacts/duplicates", "demand", "exchange", "exchange/new", "exchange/intros", "exchange/updates", "updates", "exchange/supplier", "exchange/market", "exchange/privacy", "exchange/notifications", "imports", "inbox", "intelligence", "learn", "memory", "needs-you", "opportunities", "ops", "outreach", "performance", "pipeline", "settings", "sources", "team"];

let owner: Person, viewer: Person, seller: Person;
test.beforeAll(async () => {
  owner = await person("owner");
  viewer = await person("viewer");
  seller = await person("seller");
  const a = await workspace(owner, ACME);
  await sql(`update plans set limits = limits || '{"seats": 50}'::jsonb`);
  await workspace(viewer, ACME, "viewer");
  await workspace(seller, SELLERS);
  await sql(`update exchange_categories set matching_enabled = true where slug = 'gpus-accelerators'`);
  await sql(`insert into companies (org_id, canonical_domain, name, industry) select $1, 'prospect' || i || '.${stamp}.test', 'Prospect ' || i, 'Software' from generate_series(1, 30) i`, [a]);
  await sql(`insert into opportunities (org_id, company_id, priority, status, priority_reason) select org_id, id, (array['hot','warm','watch'])[1 + (row_number() over ())::int % 3]::text::opportunity_priority, (array['discovered','qualified','contacted','won','lost'])[1 + (row_number() over ())::int % 5]::opportunity_status, 'synthetic' from companies where org_id = $1`, [a]);
  await refused();
});

async function links(page: Page, org: string): Promise<string[]> {
  return page.evaluate((o) => [...document.querySelectorAll("a[href]")].map((a) => new URL((a as HTMLAnchorElement).href).pathname).filter((p) => p.startsWith(`/${o}/`)), org);
}

for (const role of ["owner", "viewer"] as const) {
  test(`every screen opens for ${role}, and the database refuses nothing`, async ({ page, context }) => {
    test.setTimeout(400_000);
    await signIn(context, role === "owner" ? owner : viewer);
    const seen = new Set<string>();
    const queue = SCREENS.map((s) => `/${ACME}/${s}`);
    const problems: string[] = [];
    while (queue.length && seen.size < 90) {
      const path = queue.shift()!;
      /* One of each record page is enough. */
      const shape = path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id");
      if (seen.has(shape) || shape.endsWith("/export")) continue;
      seen.add(shape);
      const errors: string[] = [];
      const onError = (e: Error) => errors.push(e.message);
      page.on("pageerror", onError);
      const r = await page.goto(path);
      await page.waitForLoadState("networkidle").catch(() => undefined);
      page.off("pageerror", onError);
      const text = await page.locator("body").innerText();
      if ((r?.status() ?? 0) >= 500 || broken.test(text) || errors.length) problems.push(`${path}: ${r?.status()} ${errors.join("; ")} ${text.match(broken)?.[0] ?? ""}`);
      for (const bad of await refused()) problems.push(`${path}: ${bad.method} ${bad.path.slice(0, 260)} → ${bad.status} ${bad.message.slice(0, 200)}`);
      for (const l of await links(page, ACME)) queue.push(l);
    }
    console.log(`${role}: ${seen.size} screens`);
    expect(problems).toEqual([]);
  });
}

test("a page whose data can't be read says so, and Try again asks for it again", async ({ page, context }) => {
  const outage = (...tables: string[]) => door({ op: "fail", tables });
  await signIn(context, owner);
  try {
    await outage("companies");
    await page.goto(`/${ACME}/companies`);
    await expect(page.getByText("This page couldn’t load")).toBeVisible();
    await expect(page.getByText(/doesn’t mean it is empty/)).toBeVisible();
    /* The rest of the workspace is still there to go to. */
    await expect(page.getByRole("link", { name: "Companies" }).first()).toBeVisible();
    await outage();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Prospect 17", { exact: true }).first()).toBeVisible();

    /* A settings form must not open on its defaults, ready to save over what is there. */
    await outage("notification_preferences");
    await page.goto(`/${ACME}/settings/you`);
    await expect(page.getByText("This page couldn’t load")).toBeVisible();

    /* A member's own workspace is not "not found", and they are not new here. */
    await outage("organizations", "memberships");
    await page.goto(`/${ACME}/dashboard`);
    await expect(page.getByText("This page couldn’t load")).toBeVisible();
    await page.goto("/orgs");
    await expect(page).not.toHaveURL(/\/welcome/);
    await expect(page.getByText("This page couldn’t load")).toBeVisible();

    /* The frame's own extras failing costs only them. */
    await outage("projects");
    await page.goto(`/${ACME}/settings/overview`);
    await expect(page.getByRole("heading", { name: "All settings" })).toBeVisible();
  } finally {
    await outage();
    await refused();
  }
});

test("the menu is the same for everyone, and a page with nothing in it waits behind its place's name (A27-33)", async ({ page, context }) => {
  const starter = await person("starter");
  const slug = `starter-${stamp}`;
  await workspace(starter, slug);
  await signIn(context, starter);
  await page.goto(`/${slug}/companies`);
  const nav = page.locator('nav[aria-label="Primary"]');
  for (const name of ["Today", "Needs you", "Pipeline", "Opportunities", "Companies", "Performance", "What we’ve learned", "Settings"]) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();

  /* No people yet, so People is not a tab beside Companies: it is behind the name. */
  const tabs = page.getByRole("navigation", { name: "Companies pages" });
  await expect(tabs).toHaveCount(0);
  await page.getByRole("button", { name: "More companies pages" }).click();
  await expect(page.getByRole("menuitem", { name: "People" })).toBeVisible();
  await page.keyboard.press("Escape");

  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [slug]);
  const [c] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, 'first-${stamp}.test', 'First') returning id`, [o!.id]);
  await sql(`insert into people (org_id, company_id, first_name, last_name) values ($1, $2, 'Ana', 'First')`, [o!.id, c!.id]);
  await page.reload();
  await expect(tabs.getByRole("link", { name: "People" })).toBeVisible();

  /* A place's other pages are behind its name. */
  await page.goto(`/${slug}/learn`);
  await page.getByRole("button", { name: "What we’ve learned pages" }).click();
  await page.getByRole("menuitem", { name: "Competitors" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Competitors" })).toBeVisible();
  await clean("the menu");
});

test("the screens show the workspace's own rows, not the demo", async ({ page, context }) => {
  await signIn(context, owner);
  await page.goto(`/${ACME}/companies`);
  await expect(page.getByText("Prospect 17", { exact: true }).first()).toBeVisible();
  await clean("companies");
});

test("a signed-in person cannot open a workspace that is not theirs", async ({ page, context }) => {
  await signIn(context, seller);
  await page.goto(`/${ACME}/dashboard`);
  await expect(page.getByText("Prospect 1")).toHaveCount(0);
  await refused();
});

test("buyer to outcome, through the screens", async ({ page, context }) => {
  await signIn(context, seller);
  await page.goto(`/${SELLERS}/exchange/supplier`);
  await page.getByLabel(/name/i).first().fill(`Seller Compute ${stamp}`);
  /* Inside the page: the bar has its own "Create" (nav step 5). */
  await page.getByRole("main").getByRole("button", { name: /create|save/i }).first().click();
  /* The database, not the page: "Saved lists" in the sidebar matched /saved/. */
  await expect.poll(async () => (await sql(`select 1 from exchange_provider_profiles where name = 'Seller Compute ${stamp}'`)).length).toBe(1);
  const [profile] = await sql<{ id: string }>(`select id from exchange_provider_profiles where name = 'Seller Compute ${stamp}'`);
  expect(profile).toBeTruthy();
  const [cat] = await sql<{ id: string }>(`select id from exchange_categories where slug = 'gpus-accelerators'`);
  const [offering] = await sql<{ id: string }>(`insert into exchange_offerings (provider_id, category_id, title, status, serves_global) values ($1, $2, 'H100 cards', 'active', true) returning id`, [profile!.id, cat!.id]);

  await signIn(context, owner);
  await page.goto(`/${ACME}/exchange/new`);
  await page.getByLabel("What do you need?").fill(`200 H100 cards ${stamp}`);
  await page.getByRole("button", { name: "Use a plain form instead" }).click();
  await page.getByRole("button", { name: /save|submit|file/i }).last().click();
  await expect.poll(async () => (await sql(`select 1 from exchange_needs where summary = '200 H100 cards ${stamp}'`)).length).toBe(1);
  await sql(`update exchange_needs set visibility = 2, category_id = $1 where summary = '200 H100 cards ${stamp}'`, [cat!.id]);
  const [need] = await sql<{ id: string }>(`select id from exchange_needs where summary = '200 H100 cards ${stamp}'`);
  await sql(`insert into exchange_matches (need_id, offering_id, score) values ($1, $2, 80)`, [need!.id, offering!.id]);

  await signIn(context, seller);
  await page.goto(`/${SELLERS}/exchange/supplier`);
  await page.getByRole("button", { name: /introduction/i }).first().click();
  await page.getByRole("button", { name: "Send request" }).click();
  await expect.poll(async () => (await sql(`select 1 from exchange_intros`)).length).toBe(1);
  const [intro] = await sql<{ id: string }>(`select id from exchange_intros`);

  await signIn(context, owner);
  await page.goto(`/${ACME}/needs-you`);
  await expect(page.getByText(`Seller Compute ${stamp}`).first()).toBeVisible();
  await page.goto(`/${ACME}/exchange/intros/${intro!.id}`);
  await page.getByRole("button", { name: /accept/i }).first().click();
  await expect.poll(async () => (await sql<{ state: string }>(`select state from exchange_intros`))[0]!.state).toBe("accepted");
  await page.reload();
  await page.getByRole("textbox").first().fill("Please send a quote.");
  await page.getByRole("button", { name: /send/i }).first().click();
  await expect.poll(async () => (await sql(`select 1 from exchange_messages`)).length).toBe(1);

  await signIn(context, seller);
  await page.goto(`/${SELLERS}/exchange/intros/${intro!.id}`);
  await expect(page.getByText("Please send a quote.").first()).toBeVisible();
  await clean("the journey");
});

test("onboarding makes a buyer's workspace, which opens on its requests", async ({ page, context }) => {
  const fresh = await person("fresh");
  await signIn(context, fresh);
  await page.goto("/welcome?job=buy");
  await page.getByLabel("Your name").fill("Fay Fresh");
  /* 0102: a job title, any title; department, seniority and Home's layout
     are read from it in code and shown for correction. */
  await page.getByRole("combobox", { name: "Your job title" }).fill("Head of Procurement");
  /* The derived fields appear once the title is settled (the field is left). */
  await page.getByRole("combobox", { name: "Your job title" }).press("Tab");
  await expect(page.getByLabel("Department")).toHaveValue("procurement");
  await expect(page.getByLabel("Seniority")).toHaveValue("head");
  await expect(page.getByLabel("Home leads with")).toHaveValue("procurement");
  await page.getByRole("button", { name: /continue|next/i }).first().click();
  /* Two screens (b83bec3): `?job=buy` already chose the job, so About you
     makes the workspace and opens it on its requests, with no start screen. */
  await page.waitForURL("**/exchange/new");
  expect((await sql<{ purpose: string }>(`select o.purpose from organizations o join memberships m on m.org_id = o.id where m.user_id = $1`, [fresh.id]))[0]!.purpose).toBe("buyer");
  expect((await sql<{ job_title: string; department: string; seniority: string; role: string }>(`select job_title, department, seniority, role from profiles where id = $1`, [fresh.id]))[0]).toEqual({ job_title: "Head of Procurement", department: "procurement", seniority: "head", role: "procurement" });
  await page.goto("/orgs");
  await clean("onboarding");
});

test("the questionnaire asks, stops at its cap, and records what it spent", async ({ page, context }) => {
  await signIn(context, owner);
  await page.goto(`/${ACME}/exchange/new`);
  /* P1-3: the request is placed in a category by a parser, which says "none
     fits" rather than guessing, so the request names one. */
  await page.getByLabel("What do you need?").fill("We need laptops for 40 new staff");
  await page.getByRole("button", { name: "Continue" }).click();
  for (let i = 0; i < 12; i++) {
    const answer = page.getByLabel("Your answer");
    const card = page.getByRole("heading", { name: "Check your request" });
    await expect(answer.or(card).first()).toBeVisible();
    if (await card.isVisible()) break;
    await answer.fill("I am not sure yet");
    await answer.press("Enter");
    await expect(answer.and(page.locator("input[value='']")).or(card).first()).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Check your request" })).toBeVisible();
  const runs = await sql<{ task: string; status: string; n: number }>(`select task, status, count(*)::int as n from ai_runs where org_id = (select id from organizations where slug = $1) and task like 'intake%' group by 1, 2 order by 1`, [ACME]);
  expect(runs.every((r) => r.status === "succeeded")).toBe(true);
  expect(runs.find((r) => r.task === "intake_turn")!.n).toBeLessThanOrEqual(9);
  await clean("the questionnaire");
});

test("both chats store the question with its answer", async ({ page, context }) => {
  await signIn(context, owner);
  await sql(`insert into icps (org_id, name, is_active, criteria) select id, 'Profile', true, '{"segments":["Software"]}' from organizations where slug = $1`, [ACME]);
  await sql(`insert into evidence (org_id, subject_type, subject_id, claim, kind, confidence, source_url) select o.org_id, 'opportunity', o.id, 'Raised a round', 'fact', 'high', 'https://news.test/a' from opportunities o join organizations g on g.id = o.org_id where g.slug = $1`, [ACME]);
  const [opp] = await sql<{ id: string }>(`select o.id from opportunities o join organizations g on g.id = o.org_id where g.slug = $1 limit 1`, [ACME]);
  const roles = async (where: string) => (await sql<{ role: string }>(`select m.role::text as role from conversation_messages m join conversations c on c.id = m.conversation_id join organizations g on g.id = c.org_id where g.slug = $1 and ${where} order by 1`, [ACME])).map((r) => r.role);
  await page.goto(`/${ACME}/opportunities/${opp!.id}`);
  await page.getByLabel(/^Ask about/).fill("What do we know?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect.poll(() => roles("c.opportunity_id is not null")).toEqual(["assistant", "user"]);
  await clean("the opportunity agent");
  await page.goto(`/${ACME}/assistant?c=new`);
  await page.getByLabel("Your question").fill("What should I do today?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect.poll(() => roles("c.opportunity_id is null")).toEqual(["assistant", "user"]);
  await clean("Ask Huntloop");
});

test("the palette finds records in this workspace only", async ({ page, context }) => {
  await signIn(context, owner);
  const [c] = await sql<{ id: string }>(`select c.id from companies c join organizations o on o.id = c.org_id where o.slug = $1 and c.name = 'Prospect 17'`, [ACME]);
  await sql(`insert into people (org_id, company_id, first_name, last_name, title) select org_id, id, 'Zelda', 'Quark', 'CFO' from companies where id = $1`, [c!.id]);
  const find = async (text: string) => {
    await page.goto(`/${ACME}/dashboard`);
    await page.waitForLoadState("networkidle");
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search pages and records" }).fill(text);
  };
  await find("Prospect 17");
  await expect(page.getByRole("option", { name: /Prospect 17.*Opportunity/ })).toBeVisible();
  await find("quark");
  await page.getByRole("option", { name: /Zelda Quark, CFO/ }).click();
  await page.waitForURL(`**/companies/${c!.id}**`);
  /* No record matches: once the search settles (aria-busy false), the only
     option is the "Opportunities at …" action (UX-15), never a record. */
  const onlyTheAction = async (text: string) => {
    const list = page.getByRole("listbox", { name: "Pages and records" });
    await expect(list).toHaveAttribute("aria-busy", "false");
    await expect(list.getByRole("option")).toHaveText([`Opportunities at “${text}”Action`]);
  };
  await find("100%");
  await onlyTheAction("100%");
  await signIn(context, seller);
  await page.goto(`/${SELLERS}/dashboard`);
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search pages and records" }).fill("Quark");
  await onlyTheAction("Quark");
  await clean("search");
});

test("a person edits their name and turns assignment email off", async ({ page, context }) => {
  await signIn(context, viewer);
  await page.goto(`/${ACME}/settings/you`);
  await page.getByLabel("Your name").fill("Vic Viewer");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  expect((await sql<{ full_name: string }>(`select full_name from profiles where id = $1`, [viewer.id]))[0]!.full_name).toBe("Vic Viewer");
  /* The email settings moved from Settings → General to Settings → You (nav step 8). */
  await page.getByRole("switch", { name: /Work assigned to you/ }).uncheck();
  await page.locator("#email-notifications").getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await sql<{ a: boolean }>(`select assignment_emails as a from notification_preferences where user_id = $1`, [viewer.id]))[0]?.a).toBe(false);
  await clean("profile");
});

test("a person adds a picture, sees it in the account menu, and removes it (V-18)", async ({ page, context }) => {
  await signIn(context, viewer);
  await page.goto(`/${ACME}/settings/you`);
  /* A 1×1 PNG: the page must turn it into a 256px JPEG before it is sent. */
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  /* A file chosen before the page hydrates reaches no onChange handler, and
     CI is slow enough to get there first: choose again until the page has it. */
  await expect(async () => {
    await page.getByLabel(/Choose a picture/).setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("button", { name: "Save picture" })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: "Save picture" }).click();
  await expect(page.getByText("Picture saved.")).toBeVisible();
  const stored = (await sql<{ a: string | null }>(`select avatar_url as a from profiles where id = $1`, [viewer.id]))[0]!.a;
  expect(stored?.startsWith("data:image/jpeg;base64,")).toBe(true);
  await page.reload();
  await expect(page.getByRole("button", { name: /Account menu/ }).locator("img")).toHaveAttribute("src", stored!);
  await page.getByRole("button", { name: "Remove picture" }).click();
  await expect(page.getByText("Picture removed.")).toBeVisible();
  expect((await sql<{ a: string | null }>(`select avatar_url as a from profiles where id = $1`, [viewer.id]))[0]!.a).toBeNull();
  await clean("picture");
});

test("the person approving a draft sees what the send gate and the banned list would say (ML-4)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [m] = await sql<{ id: string }>(
    `insert into messages (org_id, direction, to_email, subject, body_text, ai_generated)
       values ($1, 'outbound', 'dana@prospect-${stamp}.test', 'Hi {{first_name}}', 'Happy to touch base. The write-up: https://bit.ly/abc', false)
     returning id`,
    [o!.id],
  );
  await page.goto(`/${ACME}/inbox#draft-${m!.id}`);
  const card = page.getByRole("main");
  await expect(card.getByText("Check before you approve")).toBeVisible();
  await expect(card).toContainText("placeholder that was never filled in");
  await expect(card).toContainText("bit.ly");
  await expect(card).toContainText("“touch base”");
  /* Advice, not a refusal: Approve is still there for the person accountable. */
  await expect(card.getByRole("button", { name: "Approve", exact: true })).toBeEnabled();
  await sql(`update messages set deleted_at = now() where id = $1`, [m!.id]);
  await clean("approver checks");
});

test("each sent step shows what its sends led to, credited to the last step before the answer (ML-16)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [c] = await sql<{ id: string }>(`insert into campaigns (org_id, name, status, autonomy_level) values ($1, 'Steps ${stamp}', 'active', 0) returning id`, [o!.id]);
  const [s] = await sql<{ id: string }>(`insert into sequences (org_id, campaign_id, name) values ($1, $2, 'Main') returning id`, [o!.id, c!.id]);
  const [s1] = await sql<{ id: string }>(`insert into sequence_steps (org_id, sequence_id, position, kind, template) values ($1, $2, 0, 'email', '{"subject":"First ${stamp}","body":"x"}') returning id`, [o!.id, s!.id]);
  const [s2] = await sql<{ id: string }>(`insert into sequence_steps (org_id, sequence_id, position, kind, template) values ($1, $2, 1, 'email', '{"subject":"Second ${stamp}","body":"y"}') returning id`, [o!.id, s!.id]);
  const opps = await sql<{ id: string }>(`select id from opportunities where org_id = $1 order by id limit 3`, [o!.id]);
  for (const [i, opp] of opps.entries()) {
    const [e] = await sql<{ id: string }>(`insert into enrollments (org_id, campaign_id, opportunity_id) values ($1, $2, $3) returning id`, [o!.id, c!.id, opp.id]);
    const [t] = await sql<{ id: string }>(`insert into threads (org_id, opportunity_id) values ($1, $2) returning id`, [o!.id, opp.id]);
    const send = (step: string, day: number) =>
      sql(`insert into messages (org_id, enrollment_id, step_id, thread_id, direction, sent_at, provider_message_id) values ($1, $2, $3, $4, 'outbound', now() - ($5 || ' days')::interval, gen_random_uuid()::text)`, [o!.id, e!.id, step, t!.id, String(day)]);
    await send(s1!.id, 10);
    if (i < 2) await send(s2!.id, 6);
    /* The first enrollment answers warmly after step 2 and books a meeting; the third answers step 1 by being away. */
    if (i === 0) {
      const [m] = await sql<{ id: string }>(`insert into messages (org_id, thread_id, direction, sent_at, provider_message_id) values ($1, $2, 'inbound', now() - interval '5 days', gen_random_uuid()::text) returning id`, [o!.id, t!.id]);
      await sql(`insert into message_events (org_id, message_id, kind, payload) values ($1, $2, 'replied', '{"label":"positive"}')`, [o!.id, m!.id]);
      await sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'meeting', now() - interval '4 days')`, [o!.id, opp.id]);
    }
    if (i === 2) {
      const [m] = await sql<{ id: string }>(`insert into messages (org_id, thread_id, direction, sent_at, provider_message_id) values ($1, $2, 'inbound', now() - interval '9 days', gen_random_uuid()::text) returning id`, [o!.id, t!.id]);
      await sql(`insert into message_events (org_id, message_id, kind, payload) values ($1, $2, 'replied', '{"label":"out_of_office"}')`, [o!.id, m!.id]);
    }
  }
  await page.goto(`/${ACME}/outreach`);
  const lines = page.getByTestId("step-results");
  await expect(lines.filter({ hasText: "3 sent" })).toHaveText(/3 sent · 0 replied · 0 positive · 0 meetings · too few sends for a rate/);
  await expect(lines.filter({ hasText: "2 sent" })).toHaveText(/2 sent · 1 replied · 1 positive · 1 meeting · too few sends for a rate/);
  await sql(`update campaigns set deleted_at = now() where id = $1`, [c!.id]);
  await clean("step results");
});

test("each mailbox shows its last 30 days against the bounce and spam lines (ML-11)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const email = `health-${stamp}@acme.example`;
  const [mb] = await sql<{ id: string }>(`insert into mailboxes (org_id, provider, email) values ($1, 'gmail', $2) returning id`, [o!.id, email]);
  const send = (days: number) =>
    sql<{ id: string }>(
      `insert into messages (org_id, mailbox_id, direction, sent_at, provider_message_id) values ($1, $2, 'outbound', now() - ($3 || ' days')::interval, gen_random_uuid()::text) returning id`,
      [o!.id, mb!.id, String(days)],
    );
  /* Twenty sends in the window and one before it, which must not count. */
  const ids: string[] = [];
  for (let i = 0; i < 20; i++) ids.push((await send(2 + (i % 20)))[0]!.id);
  await send(40);
  /* One one-click opt-out on a send, and one bounce notice that came back as mail. */
  await sql(`insert into message_events (org_id, message_id, kind) values ($1, $2, 'unsubscribed')`, [o!.id, ids[0]]);
  const [bounce] = await sql<{ id: string }>(
    `insert into messages (org_id, mailbox_id, direction, sent_at, provider_message_id) values ($1, $2, 'inbound', now() - interval '1 day', gen_random_uuid()::text) returning id`,
    [o!.id, mb!.id],
  );
  await sql(`insert into message_events (org_id, message_id, kind, payload) values ($1, $2, 'bounced', '{"label":"bounce"}')`, [o!.id, bounce!.id]);

  await page.goto(`/${ACME}/outreach`);
  const line = page.getByRole("listitem").filter({ hasText: email }).getByTestId("mailbox-health");
  await expect(line).toContainText("Last 30 days: 20 sent · 5.0% bounced · 5.0% opted out · 0.0% negative replies");
  await expect(line).toContainText("Bounces at 2% or more");
  /* Complaints are never reported to a personal mailbox: no figure, rather than 0%. */
  await expect(line).not.toContainText("reported as spam");
  await sql(`update mailboxes set deleted_at = now() where id = $1`, [mb!.id]);
  await clean("mailbox health");
});

test("an opportunity shows which of its profile's personas have someone with a usable address (ML-36)", async ({ page, context }) => {
  const seller2 = await person("personas");
  const slug = `pers-${stamp}`;
  const org = await workspace(seller2, slug);
  await signIn(context, seller2);
  const [icp] = await sql<{ id: string }>(`insert into icps (org_id, name, is_active, criteria) values ($1, 'Profile', true, '{}') returning id`, [org]);
  const persona = async (name: string) => (await sql<{ id: string }>(`insert into personas (org_id, icp_id, name) values ($1, $2, $3) returning id`, [org, icp!.id, name]))[0]!.id;
  const cto = await persona("CTO");
  const sec = await persona("Security lead");
  await persona("Finance");
  const [c] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Persona Co') returning id`, [org, `pers.${stamp}.test`]);
  const [opp] = await sql<{ id: string }>(`insert into opportunities (org_id, company_id, icp_id, priority, priority_reason) values ($1, $2, $3, 'hot', 'synthetic') returning id`, [org, c!.id, icp!.id]);
  const human = async (first: string, personaId: string, email: string, status: string) => {
    const [p] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name, persona_id) values ($1, $2, $3, $4) returning id`, [org, c!.id, first, personaId]);
    await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, $4)`, [org, p!.id, email, status]);
  };
  await human("Dana", cto, `dana@pers.${stamp}.test`, "deliverable");
  await human("Kim", sec, `kim@pers.${stamp}.test`, "risky");

  await page.goto(`/${slug}/opportunities/${opp!.id}`);
  const coverage = page.getByTestId("persona-coverage");
  await expect(coverage).toContainText("Buying group: 1 of 3 with a verified address");
  await expect(coverage.locator('li[data-state="verified"]')).toContainText("CTO: verified address (Dana)");
  await expect(coverage.locator('li[data-state="reached"]')).toContainText("Security lead: found, no usable address (Kim)");
  await expect(coverage.locator('li[data-state="none"]')).toContainText("Finance: nobody found yet");
  await clean("persona coverage");
});

test("a person saves a filter as a view, finds it after a reload, applies and deletes it (ML-25)", async ({ page, context }) => {
  const viewer2 = await person("views");
  const slug = `views-${stamp}`;
  const org = await workspace(viewer2, slug);
  await signIn(context, viewer2);
  for (const [name, priority] of [["Hot Views Co", "hot"], ["Warm Views Co", "warm"]] as const) {
    const [c] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, $3) returning id`, [org, `${priority}.views.${stamp}.test`, name]);
    await sql(`insert into opportunities (org_id, company_id, priority, priority_reason) values ($1, $2, $3, 'synthetic')`, [org, c!.id, priority]);
  }

  await page.goto(`/${slug}/opportunities?view=table&priority=hot`);
  await expect(page.getByText("Warm Views Co")).toHaveCount(0);
  const views = page.getByTestId("saved-views");
  await views.getByRole("button", { name: "Save this view" }).click();
  await views.getByLabel("Name for this view").fill("Hot only");
  await views.getByRole("button", { name: "Save", exact: true }).click();
  await expect(views.getByRole("button", { name: "Hot only", exact: true })).toBeVisible();

  await page.goto(`/${slug}/opportunities?view=table&priority=all`);
  await expect(page.getByText("Warm Views Co").first()).toBeVisible();
  await page.getByTestId("saved-views").getByRole("button", { name: "Hot only", exact: true }).click();
  await expect(page.getByText("Warm Views Co")).toHaveCount(0);
  await expect(page.getByText("Hot Views Co").first()).toBeVisible();

  await page.getByRole("button", { name: "Delete the view Hot only" }).click();
  await expect(page.getByTestId("saved-views").getByText("No saved views")).toBeVisible();
  expect((await sql<{ n: number }>(`select count(*)::int as n from saved_views where org_id = $1`, [org]))[0]!.n).toBe(0);
  await clean("saved views");
});

test("three corrections the same way on one industry suggest a rule, proposed inactive (ML-23)", async ({ page, context }) => {
  const scorer = await person("corrections");
  const slug = `corr-${stamp}`;
  const org = await workspace(scorer, slug);
  await signIn(context, scorer);
  const opps = await sql<{ id: string }>(
    `with c as (insert into companies (org_id, canonical_domain, name, industry)
                select $1, 'corr' || i || '.${stamp}.test', 'Corr ' || i, case when i <= 3 then 'Fintech' else 'Retail' end from generate_series(1, 5) i returning id, industry)
     insert into opportunities (org_id, company_id, priority, priority_reason) select $1, id, 'hot', 'synthetic' from c order by industry returning id`,
    [org],
  );
  /* Three Fintech companies marked down, one Retail down and one Retail up: only Fintech is a pattern. */
  const correct = (id: string, human: string) =>
    sql(`insert into human_overrides (org_id, actor_id, subject, entity_type, entity_id, system_value, human_value) values ($1, $2, 'opportunity_priority', 'opportunity', $3, 'hot', $4)`, [org, scorer.id, id, human]);
  const fintech = await sql<{ id: string }>(`select o.id from opportunities o join companies c on c.id = o.company_id where o.org_id = $1 and c.industry = 'Fintech'`, [org]);
  const retail = await sql<{ id: string }>(`select o.id from opportunities o join companies c on c.id = o.company_id where o.org_id = $1 and c.industry = 'Retail'`, [org]);
  expect(opps).toHaveLength(5);
  for (const o of fintech) await correct(o.id, "watch");
  await correct(retail[0]!.id, "watch");
  await sql(`update human_overrides set system_value = 'watch' where entity_id = $1`, [retail[1]!.id]);
  await correct(retail[1]!.id, "hot");

  await page.goto(`/${slug}/settings/scoring`);
  const suggestions = page.getByTestId("rule-suggestions");
  await expect(suggestions.getByText("Lower Fintech companies")).toBeVisible();
  await expect(suggestions).toContainText("You moved 3 Fintech companies below the priority the scoring gave them.");
  await expect(suggestions).not.toContainText("Retail");
  await suggestions.getByRole("button", { name: "Propose this rule" }).click();
  await expect(page.getByText(/Proposed, not active/)).toBeVisible();
  const [rule] = await sql<{ is_active: boolean; origin: string; weight: number; expression: { value: string } }>(
    `select is_active, origin, weight::int as weight, expression from scoring_rules where org_id = $1`,
    [org],
  );
  expect(rule).toMatchObject({ is_active: false, origin: "learned", weight: -15, expression: { value: "Fintech" } });
  /* Saved, so it is no longer suggested. */
  await page.reload();
  await expect(page.getByTestId("rule-suggestions")).toHaveCount(0);
  await clean("rule suggestions");
});

test("Settings → ICP shows won and lost per criterion, and the wins from outside the profile, hand-added ones too (ML-20, ML-44)", async ({ page, context }) => {
  const planner = await person("icp-outcomes");
  const slug = `icpout-${stamp}`;
  const org = await workspace(planner, slug);
  await signIn(context, planner);
  const [icp] = await sql<{ id: string }>(
    `insert into icps (org_id, name, is_active, criteria) values ($1, 'Fintech EU', true, '{"industries":["Fintech"],"regions":["Germany"]}') returning id`,
    [org],
  );
  const [other] = await sql<{ id: string }>(
    `insert into icps (org_id, name, is_active, criteria) values ($1, 'Retail US', false, '{"industries":["Retail"]}') returning id`,
    [org],
  );
  const deal = async (name: string, industry: string, region: string, status: string, icpId: string | null = icp!.id) => {
    const [c] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name, industry, region) values ($1, $2, $2, $3, $4) returning id`, [org, `${name}.${stamp}.test`, industry, region]);
    await sql(`insert into opportunities (org_id, company_id, icp_id, priority, status, priority_reason) values ($1, $2, $3, 'warm', $4::opportunity_status, 'synthetic')`, [org, c!.id, icpId, status]);
  };
  await deal("a", "Fintech", "Germany", "won");
  await deal("b", "Fintech", "France", "lost");
  await deal("c", "Retail", "Spain", "won");
  await deal("d", "Retail", "Germany", "contacted"); // open: not counted
  await deal("e", "Health", "Italy", "won", null); // added by hand, no profile: counted (ML-44)
  await deal("f", "Retail", "Ohio", "won", other!.id); // found for another profile: not counted

  await page.goto(`/${slug}/settings/icp`);
  const table = page.getByTestId("criterion-outcomes");
  /* Cells read won, lost, rate: "11–" is 1 won, 1 lost, no rate under ten deals. */
  await expect(table.getByRole("row", { name: /Industry · Fintech/ })).toContainText("11–");
  await expect(table.getByRole("row", { name: /Region · Germany/ })).toContainText("10–");
  await expect(table.getByRole("row", { name: /Outside the profile/ })).toContainText("20–");
  await expect(page.getByText("4 won or lost deals found for Fintech EU or added without a profile.", { exact: false })).toBeVisible();
  await expect(page.getByText("2 of 3 wins matched none of this profile's criteria.", { exact: false })).toBeVisible();
  await clean("criterion outcomes");
});

test("Performance splits the period's contacted companies by each score dimension's band (ML-22b)", async ({ page, context }) => {
  /* A workspace of its own, so these touches do not move another test's figures. */
  const analyst = await person("dims");
  const slug = `dims-${stamp}`;
  const org = await workspace(analyst, slug);
  await signIn(context, analyst);
  await sql(`insert into companies (org_id, canonical_domain, name) select $1, 'dims' || i || '.${stamp}.test', 'Dims ' || i from generate_series(1, 12) i`, [org]);
  const opps = await sql<{ id: string }>(
    `insert into opportunities (org_id, company_id, priority, status, priority_reason)
     select org_id, id, 'warm', 'contacted', 'synthetic' from companies where org_id = $1 order by name returning id`,
    [org],
  );
  /* Ten with a strong trigger (four replied, one won), two with a weak one. */
  for (const [i, o] of opps.entries()) {
    await sql(
      `insert into opportunity_scores (org_id, opportunity_id, model_version, score, explanation, trigger_strength) values ($1, $2, 'v1', 60, 'Synthetic.', $3)`,
      [org, o.id, i < 10 ? 80 : 10],
    );
    const act = (direction: string, kind: string, days: number) =>
      sql(
        `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, origin, occurred_at, summary)
         values ($1, $2, $3, 'email', $4, $5, 'backfill', now() - ($6 || ' days')::interval, 'Synthetic touch')`,
        [org, o.id, kind, direction, direction === "outbound" ? "user" : "contact", String(days)],
      );
    await act("outbound", "email_sent", 9);
    if (i < 4) await act("inbound", "email_received", 8);
  }
  await sql(`insert into outcomes (org_id, opportunity_id, kind) values ($1, $2, 'won')`, [org, opps[0]!.id]);

  await page.goto(`/${slug}/performance?period=30d&scope=everyone`);
  const cells = (dimension: string) => page.getByTestId("dimension-outcomes").locator(`tr[data-row="${dimension}"] td`);
  const [strong, weak] = [cells("trigger_strength").nth(0), cells("trigger_strength").nth(2)];
  await expect(strong).toContainText("40%");
  await expect(strong).toContainText("4 of 10 replied · 1 won");
  /* Two companies are too few for a rate: the count, and no percentage. */
  await expect(weak).toContainText("0 of 2");
  await expect(weak).not.toContainText("%");
  const unknown = cells("icp_fit").nth(3);
  await expect(unknown).toContainText("33%");
  await expect(unknown).toContainText("4 of 12 replied · 1 won");
  await clean("dimension outcomes");
});

test("a competitor lists the deals won where it was present, not only those lost to it (ML-27b)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [k] = await sql<{ id: string }>(`insert into competitors (org_id, name, status) values ($1, $2, 'active') returning id`, [o!.id, `Rival ${stamp}`]);
  const won = await sql<{ id: string; company_id: string; name: string }>(
    `select o.id, o.company_id, c.name from opportunities o join companies c on c.id = o.company_id where o.org_id = $1 and o.status = 'won' order by o.created_at limit 2`,
    [o!.id],
  );
  const [open] = await sql<{ company_id: string }>(`select company_id from opportunities where org_id = $1 and status = 'qualified' limit 1`, [o!.id]);
  const signal = async (companyId: string, relationship: string, withEvidence: boolean) => {
    const [e] = withEvidence
      ? await sql<{ id: string }>(`insert into evidence (org_id, subject_type, subject_id, claim, kind, confidence) values ($1, 'company', $2, 'Uses the rival.', 'inference', 'low') returning id`, [o!.id, companyId])
      : [null];
    await sql(`insert into company_competitor_signals (org_id, company_id, competitor_id, relationship, evidence_id) values ($1, $2, $3, $4, $5)`, [o!.id, companyId, k!.id, relationship, e?.id ?? null]);
  };
  /* Won with evidence (twice over, two relationships): counts once. Won without evidence, and an open deal: do not count. */
  await signal(won[0]!.company_id, "uses", true);
  await signal(won[0]!.company_id, "evaluating", true);
  await signal(won[1]!.company_id, "uses", false);
  await signal(open!.company_id, "uses", true);

  await page.goto(`/${ACME}/competitors/${k!.id}`);
  const wins = page.getByTestId("competitor-wins").getByRole("listitem");
  await expect(wins).toHaveCount(1);
  await expect(wins.first()).toHaveText(won[0]!.name);
  await page.goto(`/${ACME}/competitors`);
  await expect(page.getByText(`Rival ${stamp}`).locator("xpath=ancestor::li[1]")).toContainText("1 won where they were present");
  await sql(`update competitors set deleted_at = now() where id = $1`, [k!.id]);
  await clean("competitor wins");
});

test("a competitor removed elsewhere is not removed, dismissed or logged again (ML-56)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const name = `Gone rival ${stamp}`;
  const [k] = await sql<{ id: string }>(`insert into competitors (org_id, name, status) values ($1, $2, 'active') returning id`, [o!.id, name]);
  await page.goto(`/${ACME}/competitors/${k!.id}`);
  await expect(page.getByRole("button", { name: `Remove ${name}` })).toBeVisible();
  /* Removed in another tab while this page is open. */
  const [{ at }] = (await sql<{ at: string }>(`update competitors set deleted_at = now() - interval '1 hour' where id = $1 returning deleted_at::text as at`, [k!.id])) as [{ at: string }];

  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("That competitor is no longer on your list.")).toBeVisible();
  await page.getByRole("button", { name: `Remove ${name}` }).click();
  await page.getByRole("button", { name: "Remove for good" }).click();
  await expect(page.getByText("That competitor was already removed.")).toBeVisible();

  const [row] = await sql<{ at: string; status: string }>(`select deleted_at::text as at, status from competitors where id = $1`, [k!.id]);
  expect(row).toEqual({ at, status: "active" });
  const logged = await sql(`select 1 from audit_logs where org_id = $1 and target_id = $2 and action = 'competitor.removed'`, [o!.id, k!.id]);
  expect(logged).toHaveLength(0);
  await clean("competitor removed elsewhere");
});

test("a theme merged elsewhere is not revived by a status change on a stale page (ML-57)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const theme = async (title: string) =>
    (await sql<{ id: string }>(`insert into demand_themes (org_id, title, kind, status, origin) values ($1, $2, 'request', 'open', 'user') returning id`, [o!.id, title]))[0]!.id;
  const a = await theme(`Folded ${stamp}`);
  const b = await theme(`Kept ${stamp}`);
  try {
    await page.goto(`/${ACME}/demand`);
    const status = page.getByRole("combobox", { name: `Status of Folded ${stamp}` });
    await expect(status).toBeVisible();
    /* Merged in another tab while this page is open. */
    await sql(`update demand_themes set status = 'merged', merged_into = $2 where id = $1`, [a, b]);

    await status.selectOption("shipped");
    await expect(page.getByText(/That theme no longer exists, or was merged into another/)).toBeVisible();
    const [row] = await sql<{ status: string; merged_into: string }>(`select status, merged_into from demand_themes where id = $1`, [a]);
    expect(row).toEqual({ status: "merged", merged_into: b });
  } finally {
    await sql(`delete from demand_themes where id = any($1)`, [[a, b]]);
  }
  await clean("stale theme status");
});

test("removing a member hands their open work back to the team (ML-59)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const leaver = await person("leaver");
  const [m] = await sql<{ id: string }>(`insert into memberships (org_id, user_id, role) values ($1, $2, 'member') returning id`, [o!.id, leaver.id]);
  const [open, won] = await sql<{ id: string; owner_id: string | null; status: string }>(
    `select id, owner_id, status from opportunities where org_id = $1 and deleted_at is null and status not in ('won','lost','archived') order by created_at limit 2`,
    [o!.id],
  );
  await sql(`update opportunities set owner_id = $1 where id = $2`, [leaver.id, open!.id]);
  await sql(`update opportunities set owner_id = $1, status = 'won' where id = $2`, [leaver.id, won!.id]);
  const [t] = await sql<{ id: string }>(`insert into threads (org_id, assignee_id, status) values ($1, $2, 'open') returning id`, [o!.id, leaver.id]);
  try {
    await page.goto(`/${ACME}/team`);
    const remove = page.getByRole("button", { name: new RegExp(`^Remove leaver-${stamp}`) });
    await remove.click();
    await page.getByRole("button", { name: new RegExp(`^Remove leaver-${stamp}.*\\?$`) }).click();
    await expect(page.getByText("Member removed. 1 open opportunity and 1 open conversation they owned are now unassigned.")).toBeVisible();

    const owners = await sql<{ id: string; owner_id: string | null }>(`select id, owner_id from opportunities where id = any($1)`, [[open!.id, won!.id]]);
    expect(Object.fromEntries(owners.map((r) => [r.id, r.owner_id]))).toEqual({ [open!.id]: null, [won!.id]: leaver.id });
    const [thread] = await sql<{ assignee_id: string | null }>(`select assignee_id from threads where id = $1`, [t!.id]);
    expect(thread!.assignee_id).toBeNull();
    const [log] = await sql<{ deals: string; threads: string }>(
      `select meta->>'unassigned_opportunities' as deals, meta->>'unassigned_threads' as threads from audit_logs where target_id = $1 and action = 'member.removed'`,
      [m!.id],
    );
    expect(log).toEqual({ deals: "1", threads: "1" });
  } finally {
    await sql(`update opportunities set owner_id = $1, status = $2 where id = $3`, [open!.owner_id, open!.status, open!.id]);
    await sql(`update opportunities set owner_id = $1, status = $2 where id = $3`, [won!.owner_id, won!.status, won!.id]);
    await sql(`update threads set deleted_at = now() where id = $1`, [t!.id]);
    await sql(`update memberships set deleted_at = coalesce(deleted_at, now()) where id = $1`, [m!.id]);
  }
  await clean("member removal");
});

test("Sources says what each source and saved search led to (ML-21)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const name = `Yield feed ${stamp}`;
  const [src] = await sql<{ id: string }>(`insert into sources (org_id, kind, name, url, is_enabled) values ($1, 'news', $2, 'https://yield.example/feed', true) returning id`, [o!.id, name]);
  /* Three hot opportunities' companies, written about in the window (one twice), and one before it, which must not count.
     Only opportunities no earlier test recorded an outcome on, in a fixed order: rows created together tie on created_at. */
  const hot = await sql<{ id: string; company_id: string }>(`select id, company_id from opportunities o where org_id = $1 and priority = 'hot' and not exists (select 1 from outcomes x where x.opportunity_id = o.id) order by created_at, id limit 4`, [o!.id]);
  const evidence = (companyId: string, days: number) =>
    sql(
      `insert into evidence (org_id, subject_type, subject_id, claim, kind, confidence, source_id, created_at)
       values ($1, 'company', $2, 'Synthetic yield.', 'inference', 'low', $3, now() - ($4 || ' days')::interval)`,
      [o!.id, companyId, src!.id, String(days)],
    );
  for (const h of hot.slice(0, 3)) await evidence(h.company_id, 5);
  await evidence(hot[0]!.company_id, 6);
  await evidence(hot[3]!.company_id, 120);
  await sql(`insert into outcomes (org_id, opportunity_id, kind) values ($1, $2, 'meeting')`, [o!.id, hot[0]!.id]);
  /* A saved search whose one run found one of those companies. */
  const [q] = await sql<{ id: string }>(`insert into discovery_queries (org_id, name, filters_hash) values ($1, $2, md5($2)) returning id`, [o!.id, `Search ${stamp}`]);
  const [run] = await sql<{ id: string }>(`insert into discovery_runs (org_id, channel, query_id, status) values ($1, 'provider', $2, 'succeeded') returning id`, [o!.id, q!.id]);
  await sql(`insert into discovery_results (org_id, run_id, query_id, company_id, outcome) values ($1, $2, $3, $4, 'new')`, [o!.id, run!.id, q!.id, hot[0]!.company_id]);

  await page.goto(`/${ACME}/sources`);
  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row.getByTestId("source-yield")).toHaveText("Led to 3 companies · 3 qualified · 1 meeting · 0 won");
  await expect(page.getByTestId("search-yield").getByRole("listitem").filter({ hasText: `Search ${stamp}` })).toContainText("1 company · 1 qualified · 1 meeting");
  await sql(`delete from outcomes where opportunity_id = $1 and kind = 'meeting'`, [hot[0]!.id]);
  await sql(`update sources set deleted_at = now() where id = $1`, [src!.id]);
  await sql(`update discovery_queries set deleted_at = now() where id = $1`, [q!.id]);
  await clean("source yield");
});

test("the pipeline shows only the current project's opportunities (ML-52)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [opp] = await sql<{ id: string; project_id: string | null; name: string }>(
    `select o.id, o.project_id, c.name from opportunities o join companies c on c.id = o.company_id where o.org_id = $1 and o.deleted_at is null order by o.created_at limit 1`,
    [o!.id],
  );
  const [side] = await sql<{ id: string }>(`insert into projects (org_id, name) values ($1, $2) returning id`, [o!.id, `Side ${stamp}`]);
  await sql(`update opportunities set project_id = $1 where id = $2`, [side!.id, opp!.id]);
  await context.addCookies([{ name: `hl-project-${o!.id}`, value: side!.id, domain: "127.0.0.1", path: "/" }]);
  try {
    await page.goto(`/${ACME}/pipeline`);
    await expect(page.locator("[data-lane] article")).toHaveCount(1);
    const [other] = await sql<{ name: string }>(
      `select c.name from opportunities o join companies c on c.id = o.company_id where o.org_id = $1 and o.deleted_at is null and o.id <> $2 and c.name <> $3 limit 1`,
      [o!.id, opp!.id, opp!.name],
    );
    await page.goto(`/${ACME}/team/assignments`);
    await expect(page.getByRole("main").getByText(opp!.name).first()).toBeVisible();
    await expect(page.getByRole("main").getByText(other!.name, { exact: true })).toHaveCount(0);
  } finally {
    await sql(`update opportunities set project_id = $1 where id = $2`, [opp!.project_id, opp!.id]);
    await sql(`delete from projects where id = $1`, [side!.id]);
    await context.clearCookies({ name: `hl-project-${o!.id}` });
  }
});

test("withdrawn mail offers no Try again, and a retry of it is refused (ML-54)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [c] = await sql<{ id: string }>(`insert into campaigns (org_id, name, status, autonomy_level) values ($1, $2, 'active', 0) returning id`, [o!.id, `Retry ${stamp}`]);
  const [opp] = await sql<{ id: string }>(`select id from opportunities where org_id = $1 and deleted_at is null and status not in ('won','lost','archived') order by created_at limit 1`, [o!.id]);
  const [stopped] = await sql<{ id: string }>(`insert into enrollments (org_id, campaign_id, opportunity_id, status) values ($1, $2, $3, 'stopped') returning id`, [o!.id, c!.id, opp!.id]);
  const [t] = await sql<{ id: string }>(`insert into threads (org_id, opportunity_id, subject, last_message_at) values ($1, $2, $3, now()) returning id`, [o!.id, opp!.id, `Retry ${stamp}`]);
  const queued = (enrollment: string | null, subject: string, error: string) =>
    sql<{ id: string }>(
      `insert into messages (org_id, enrollment_id, thread_id, direction, to_email, subject, body_text, scheduled_at, error)
         values ($1, $2, $3, 'outbound', 'dana@retry-${stamp}.test', $4, $4, now(), $5) returning id`,
      [o!.id, enrollment, t!.id, subject, error],
    );
  const [gone] = await queued(stopped!.id, `Withdrawn ${stamp}`, "Not sent: the sequence was stopped.");
  const [failed] = await queued(null, `Failed ${stamp}`, "The mailbox refused the send.");
  try {
    await page.goto(`/${ACME}/inbox#thread-${t!.id}`);
    const row = (subject: string) => page.getByRole("listitem").filter({ has: page.getByText(subject, { exact: true }) });
    await expect(row(`Failed ${stamp}`).getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(row(`Withdrawn ${stamp}`).getByText("Not sent: the sequence was stopped.")).toBeVisible();
    await expect(row(`Withdrawn ${stamp}`).getByRole("button", { name: "Try again" })).toHaveCount(0);

    /* The action itself refuses, not just the button: a stale page could still call it. */
    await row(`Failed ${stamp}`).getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText(/It is checked and sent on the next run/)).toBeVisible();
    await sql(`update enrollments set status = 'active' where id = $1`, [stopped!.id]);
    await page.reload();
    await sql(`update enrollments set status = 'stopped' where id = $1`, [stopped!.id]);
    await row(`Withdrawn ${stamp}`).getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("It would not be sent: Its sequence was stopped.")).toBeVisible();
    const [after] = await sql<{ error: string | null }>(`select error from messages where id = $1`, [gone!.id]);
    expect(after!.error).toBe("Not sent: the sequence was stopped.");
  } finally {
    await sql(`update messages set deleted_at = now() where id = any($1)`, [[gone!.id, failed!.id]]);
    await sql(`update threads set deleted_at = now() where id = $1`, [t!.id]);
    await sql(`update enrollments set deleted_at = now() where id = $1`, [stopped!.id]);
    await sql(`update campaigns set deleted_at = now() where id = $1`, [c!.id]);
  }
  await clean("withdrawn retry");
});

test("removing a campaign ends its enrollments and withdraws its queued mail (ML-53)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const name = `Removed ${stamp}`;
  const [c] = await sql<{ id: string }>(`insert into campaigns (org_id, name, status, autonomy_level) values ($1, $2, 'active', 0) returning id`, [o!.id, name]);
  const [opp] = await sql<{ id: string }>(`select id from opportunities where org_id = $1 and deleted_at is null order by created_at limit 1`, [o!.id]);
  /* Waiting a week for its next step, so the engine would not reach it soon. */
  const [e] = await sql<{ id: string }>(
    `insert into enrollments (org_id, campaign_id, opportunity_id, status, next_action_at) values ($1, $2, $3, 'active', now() + interval '7 days') returning id`,
    [o!.id, c!.id, opp!.id],
  );
  const [t] = await sql<{ id: string }>(`insert into threads (org_id, opportunity_id) values ($1, $2) returning id`, [o!.id, opp!.id]);
  const [m] = await sql<{ id: string }>(`insert into messages (org_id, enrollment_id, thread_id, direction) values ($1, $2, $3, 'outbound') returning id`, [o!.id, e!.id, t!.id]);
  try {
    await page.goto(`/${ACME}/outreach`);
    const card = page.getByRole("heading", { name, exact: true }).locator("xpath=ancestor::*[.//button[normalize-space()='Edit']][1]");
    await card.getByRole("button", { name: "Edit" }).click();
    const archive = page.getByRole("button", { name: `Archive ${name}` });
    await archive.click();
    await page.getByRole("button", { name: "Archive it" }).click();
    await expect(page.getByText("Campaign archived and removed from the list.")).toBeVisible();

    await expect.poll(async () => (await sql<{ status: string }>(`select status from enrollments where id = $1`, [e!.id]))[0]!.status).toBe("stopped");
    const [msg] = await sql<{ error: string | null }>(`select error from messages where id = $1`, [m!.id]);
    expect(msg!.error).toBe("Not sent: the campaign was removed.");
    const [log] = await sql<{ name: string; stopped: string }>(
      `select meta->>'name' as name, meta->>'enrollmentsStopped' as stopped from audit_logs where org_id = $1 and target_id = $2 and action = 'campaign.removed'`,
      [o!.id, c!.id],
    );
    expect(log).toEqual({ name, stopped: "1" });
  } finally {
    await sql(`update messages set deleted_at = now() where id = $1`, [m!.id]);
    await sql(`update enrollments set deleted_at = now() where id = $1`, [e!.id]);
    await sql(`update campaigns set deleted_at = coalesce(deleted_at, now()) where id = $1`, [c!.id]);
  }
  await clean("campaign removal");
});

test("pausing, accepting, removing and restoring a source each reach the activity log (ML-45)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const name = `Logged feed ${stamp}`;
  const [src] = await sql<{ id: string }>(`insert into sources (org_id, kind, name, url, is_enabled) values ($1, 'news', $2, 'https://logged.example/feed', true) returning id`, [o!.id, name]);
  await page.goto(`/${ACME}/sources`);
  const row = page.getByRole("listitem").filter({ hasText: name });

  await row.getByRole("button", { name: `Pause ${name}` }).click();
  await row.getByRole("button", { name: "Accept" }).click();
  await row.getByRole("button", { name: `Remove ${name}` }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row.getByRole("button", { name: `Pause ${name}` })).toBeVisible();

  const logged = () =>
    sql<{ action: string; name: string }>(
      `select action, meta->>'name' as name from audit_logs where org_id = $1 and target_id = $2 order by created_at, action`,
      [o!.id, src!.id],
    );
  await expect.poll(async () => (await logged()).map((r) => r.action)).toEqual(["source.paused", "source.accepted", "source.removed", "source.restored"]);
  expect(new Set((await logged()).map((r) => r.name))).toEqual(new Set([name]));
  await sql(`update sources set deleted_at = now() where id = $1`, [src!.id]);
  await clean("source log");
});

test("an opportunity shows how its score moved, scoring by scoring (ML-35)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [opp] = await sql<{ id: string }>(`select id from opportunities where org_id = $1 order by created_at offset 1 limit 1`, [o!.id]);
  const scoreAt = (days: number, score: number, trigger: number | null) =>
    sql(
      `insert into opportunity_scores (org_id, opportunity_id, model_version, score, explanation, computed_at, icp_fit, trigger_strength)
       values ($1, $2, 'v1', $3, 'Synthetic.', now() - ($4 || ' days')::interval, 70, $5)`,
      [o!.id, opp!.id, score, String(days), trigger],
    );
  await scoreAt(9, 58, null);
  await scoreAt(2, 74, 80);

  await page.goto(`/${ACME}/opportunities/${opp!.id}`);
  const history = page.getByTestId("score-history");
  await expect(history.getByRole("listitem")).toHaveCount(2);
  await expect(history.getByRole("listitem").first()).toContainText("74");
  await expect(history.getByRole("listitem").first()).toContainText("+16");
  await expect(history.getByRole("listitem").first()).toContainText("Trigger strength unknown → 80");
  await expect(history.getByRole("listitem").last()).toContainText("First scored");
  await sql(`delete from opportunity_scores where opportunity_id = $1 and explanation = 'Synthetic.'`, [opp!.id]);
  await clean("score history");
});

test("an opportunity says why a contact's address is not sent to: bounced, risky (ML-15)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [opp] = await sql<{ id: string; company_id: string }>(`select id, company_id from opportunities where org_id = $1 order by created_at limit 1`, [o!.id]);
  const [bounced] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name, last_name) values ($1, $2, 'Bounce', 'Dana-${stamp}') returning id`, [o!.id, opp!.company_id]);
  const [risky] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name, last_name) values ($1, $2, 'Risky', 'Lee-${stamp}') returning id`, [o!.id, opp!.company_id]);
  /* A verified address that later bounced (case differs from the suppression), and a catch-all. */
  await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, 'deliverable')`, [o!.id, bounced!.id, `Dana-${stamp}@skip.test`]);
  await sql(`insert into suppressions (org_id, kind, value, source) values ($1, 'email', $2, 'bounce')`, [o!.id, `dana-${stamp}@skip.test`]);
  await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, 'risky')`, [o!.id, risky!.id, `lee-${stamp}@skip.test`]);

  await page.goto(`/${ACME}/opportunities/${opp!.id}`);
  const skippedFor = (name: string) => page.getByRole("listitem").filter({ hasText: name }).getByTestId("skipped-email");
  await expect(skippedFor(`Dana-${stamp}`)).toContainText("bounced");
  await expect(page.locator(`a[href="mailto:Dana-${stamp}@skip.test"]`)).toHaveCount(0);
  await expect(skippedFor(`Lee-${stamp}`)).toContainText("accepts every address");
  await sql(`update people set deleted_at = now() where id in ($1, $2)`, [bounced!.id, risky!.id]);
  await clean("skipped addresses");
});

test("Operate scores each provider on its own ledger: answers, credits, confirmed and bounced addresses (ML-14)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const prov = `scorer-${stamp}`;
  /* Twelve live calls (nine answered, one empty, two failed), cache hits and refusals beside them, and one call from before the window. */
  await sql(
    `insert into provider_calls (org_id, capability, provider, request_hash, credits, outcome)
     select $1, 'person_search', $2, md5(i::text), case when o in ('ok', 'partial') then 2 else 0 end, o
     from unnest(array['ok','ok','ok','ok','ok','ok','ok','ok','partial','empty','failed','rate_limited','cache_hit','cache_hit','refused']) with ordinality as t(o, i)`,
    [o!.id, prov],
  );
  await sql(`insert into provider_calls (org_id, capability, provider, request_hash, credits, outcome, created_at) values ($1, 'person_search', $2, 'old', 50, 'ok', now() - interval '40 days')`, [o!.id, prov]);
  /* Ten addresses: seven confirmed, one of them later bounced, three unverified. */
  const [company] = await sql<{ id: string }>(`select id from companies where org_id = $1 limit 1`, [o!.id]);
  const [p] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name) values ($1, $2, 'Scored') returning id`, [o!.id, company!.id]);
  await sql(
    `insert into contact_points (org_id, person_id, kind, value, provider, verification_status)
     select $1, $2, 'email', 'p' || i || '-${stamp}@scored.test', $3, case when i <= 7 then 'provider_verified' else 'unverified' end
     from generate_series(1, 10) i`,
    [o!.id, p!.id, prov],
  );
  await sql(`insert into suppressions (org_id, kind, value, source) values ($1, 'email', $2, 'bounce')`, [o!.id, `P1-${stamp}@scored.test`]);

  await page.goto(`/${ACME}/ops`);
  const row = page.getByTestId("provider-scorecard").locator(`[data-provider="${prov}"]`);
  await expect(row).toContainText("15 calls");
  await expect(row).toContainText("75% answered");
  await expect(row).toContainText("18 credits");
  await expect(row).toContainText("10 addresses");
  await expect(row).toContainText("60% confirmed");
  await expect(row).toContainText("10% bounced");
  await clean("provider scorecard");
});

test("an admin downloads the whole activity log as CSV; a member cannot (ML-9)", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  /* More than one page of the hosted row cap, so a single unpaged read would fall short. */
  await sql(
    `insert into audit_logs (org_id, actor_id, action, target_type, meta, created_at)
       select $1, $2, 'member.invited', 'invitation', jsonb_build_object('n', i), now() - make_interval(secs => 5000 - i)
         from generate_series(1, 1205) i`,
    [o!.id, owner.id],
  );
  /* A name somebody typed that a spreadsheet would run as a formula. */
  const prankster = await person("formula");
  await workspace(prankster, ACME, "member");
  await sql(`update profiles set full_name = '=SUM(1,1)' where id = $1`, [prankster.id]);
  await sql(`insert into audit_logs (org_id, actor_id, action, target_type) values ($1, $2, 'organization.updated', 'organization')`, [o!.id, prankster.id]);
  await page.goto(`/${ACME}/settings/activity`);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(new RegExp(`^huntloop-${ACME}-activity-\\d{4}-\\d{2}-\\d{2}\\.csv$`));
  const text = await (await import("node:fs/promises")).readFile((await file.path())!, "utf8");
  const lines = text.trim().split(/\r\n/);
  expect(lines[0]).toBe("when (UTC),who,who (user id),what,action code,target type,target id,details");
  expect(lines.length).toBeGreaterThan(1206);
  expect(text).toContain("member.invited");
  /* Oldest first: the first data row is not the newest entry. */
  expect(lines[1]).not.toContain("organization.updated");
  /* …and opens as the text it is. */
  expect(text).toContain(`"'=SUM(1,1)"`);
  expect(text).not.toMatch(/(^|,)=SUM/m);
  /* The download is itself on the record. */
  await expect.poll(async () => (await sql(`select 1 from audit_logs where org_id = $1 and action = 'data.exported' and target_type = 'activity_log'`, [o!.id])).length).toBeGreaterThan(0);

  await signIn(context, viewer);
  const refusedForViewer = await page.request.get(`/${ACME}/settings/activity/export`);
  expect(refusedForViewer.status()).toBe(403);
  await clean("activity export");
});

test("Settings shows each plan limit and warns from four fifths of it, for any member (ML-30)", async ({ page, context }) => {
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const plans = await sql<{ id: string; limits: unknown }>(`select id, limits from plans`);
  await sql(`update plans set limits = limits || '{"ai_runs": 10, "emails": 100}'::jsonb`);
  await sql(
    `insert into usage_counters (org_id, metric, period, used)
       values ($1, 'ai_runs', to_char(now() at time zone 'utc', 'YYYY-MM'), 9)
     on conflict (org_id, metric, period) do update set used = 9`,
    [o!.id],
  );
  try {
    /* A viewer: knowing a limit before it bites is not an admin's business only. */
    await signIn(context, viewer);
    await page.goto(`/${ACME}/settings`);
    const close = page.locator("#usage");
    await expect(close).toContainText("Model runsClose to the limit");
    await expect(close).toContainText("9 of 10");
    await expect(close).not.toContainText("Emails sent");
    await close.getByRole("link", { name: "See what is left this month" }).click();
    await expect(page).toHaveURL(/\/settings\/usage/);
    const card = page.locator("#usage");
    const runs = card.locator("dl > div").filter({ hasText: /^Model runs/ });
    await expect(runs).toContainText("9 of 10 this month");
    await expect(runs).toContainText("Close to the limit");
    const emails = card.locator("dl > div").filter({ hasText: /^Emails sent/ });
    await expect(emails).toContainText("of 100 this month");
    await expect(emails).not.toContainText("Close to the limit");
  } finally {
    for (const p of plans) await sql(`update plans set limits = $2::jsonb where id = $1`, [p.id, JSON.stringify(p.limits)]);
    await sql(`delete from usage_counters where org_id = $1 and metric = 'ai_runs'`, [o!.id]);
  }
  await clean("usage card");
});

test("a person turns on two-step sign-in, is asked for a code after the email link, and turns it off with one (ML-2)", async ({ page, context }) => {
  const me = await person("two-step");
  await workspace(me, ACME, "member");
  const code = (secret: string) => door<string>({ op: "totp", secret });
  /* A wrong code is the backend's 422, which `clean` would count as a refusal. */
  const onlyWrongCodes = async () => {
    const r = await refused();
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((e) => e.status === 422 && e.message.includes("mfa_verification_failed")), JSON.stringify(r)).toBe(true);
  };

  await signIn(context, me);
  await page.goto(`/${ACME}/settings/you`);
  const card = page.locator("#two-step");
  await expect(card).toContainText("Off.");
  await card.getByRole("button", { name: "Set up an authenticator app" }).click();
  const secret = (await card.getByTestId("totp-secret").innerText()).replace(/\s/g, "");
  await expect(card.getByRole("img", { name: /QR code/ })).toBeVisible();

  await card.getByLabel("Code from the app").fill("000000");
  await card.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(card.getByText(/didn’t match/).first()).toBeVisible();
  await onlyWrongCodes();
  await card.getByLabel("Code from the app").fill(await code(secret));
  await card.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(card.getByText(/Two-step sign-in is on/)).toBeVisible();
  await expect(card).toContainText("Phone");

  /* The next sign-in: the email link alone (an aal1 session) reaches no workspace page. */
  await signIn(context, me);
  await page.goto(`/${ACME}/opportunities?priority=hot`);
  await expect(page).toHaveURL(/\/login\/verify\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toBe(`/${ACME}/opportunities?priority=hot`);
  await page.getByLabel("Code").fill("111111");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#code-error")).toContainText("didn’t match");
  await onlyWrongCodes();
  await page.getByLabel("Code").fill(await code(secret));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(new RegExp(`/${ACME}/opportunities\\?priority=hot$`));

  /* Off again, which takes a current code. */
  await page.goto(`/${ACME}/settings/you`);
  await card.getByRole("button", { name: "Remove…" }).click();
  await card.getByLabel("Current code").fill(await code(secret));
  await card.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(card.getByText(/Two-step sign-in is off/)).toBeVisible();
  await signIn(context, me);
  await page.goto(`/${ACME}/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/${ACME}/dashboard$`));
  /* ML-33: both changes are in the workspace's activity log, as this person. */
  const logged = await sql<{ action: string; meta: { remaining?: number } }>(
    `select action, meta from audit_logs where actor_id = $1 and action like 'security.%' order by created_at`,
    [me.id],
  );
  expect(logged.map((l) => l.action)).toEqual(["security.two_step_enabled", "security.two_step_removed"]);
  expect(logged[1]!.meta.remaining).toBe(0);
  await clean("two-step sign-in");
});

test("a plan limit is shown, and refused in words at the limit", async ({ page, context }) => {
  await signIn(context, owner);
  await sql(`update plans set limits = limits || jsonb_build_object('needs_open', 1)`);
  await page.goto(`/${ACME}/exchange`);
  await expect(page.getByText(/of 1 open requests in use/)).toBeVisible();
  /* It fills the one place itself, rather than counting on an earlier test's request. */
  const file = async (what: string) => {
    await page.goto(`/${ACME}/exchange/new`);
    await page.getByLabel("What do you need?").fill(`${what} ${stamp}`);
    await page.getByRole("button", { name: "Use a plain form instead" }).click();
    await page.getByRole("button", { name: /save|submit|file/i }).last().click();
  };
  const open = async () => (await sql(`select 1 from exchange_needs n join organizations o on o.id = n.org_id where o.slug = $1 and n.status = 'open'`, [ACME])).length;
  if ((await open()) === 0) {
    await file("the one allowed");
    await expect.poll(open).toBe(1);
  }
  await file("one too many");
  await expect(page.getByText(/Your plan includes 1 open requests/)).toBeVisible();
  await sql(`update plans set limits = limits - 'needs_open'`);
  await refused();
});

test("the buyer domain serves /find at its home page", async ({ request }) => {
  const r = await request.get(`http://localhost:${APP_PORT}/`);
  expect(await r.text()).toContain("Stay anonymous until you choose");
  expect(await (await request.get(`${APP}/`)).text()).not.toContain("Stay anonymous until you choose");
});

test("Memory settings read the workspace's limit and the viewer's own choice, never a colleague's", async ({ page, context }) => {
  /* The loader asks for two rows (the workspace's and this person's) rather
     than every member's. The colleague's row is the stricter one, so a
     loader that read it as the viewer's would show "off" here. */
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  await sql(`delete from ai_memory_settings where org_id = $1`, [o!.id]);
  await sql(
    `insert into ai_memory_settings (org_id, user_id, policy) values
       ($1, null, '{"default":"product"}'), ($1, $2, '{"default":"conversation"}'), ($1, $3, '{"default":"off"}')`,
    [o!.id, owner.id, viewer.id],
  );
  await signIn(context, owner);
  await page.goto(`/${ACME}/memory/settings`);
  const every = page.getByRole("combobox", { name: "For every feature" });
  await expect(every.nth(0)).toHaveValue("conversation");
  await expect(every.nth(1)).toHaveValue("product");
  await sql(`delete from ai_memory_settings where org_id = $1`, [o!.id]);
  await clean("memory settings");
});

test("a person makes a list, adds someone from their page, takes them off and deletes the list (0086)", async ({ page, context }) => {
  const maker = await person("lists");
  const slug = `lists-${stamp}`;
  const org = await workspace(maker, slug);
  await signIn(context, maker);
  const [c] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'List Co') returning id`, [org, `lists.${stamp}.test`]);
  const [p] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name, last_name, title) values ($1, $2, 'Ada', 'Lovelace', 'CTO') returning id`, [org, c!.id]);

  await page.goto(`/${slug}/contacts/lists`);
  await page.getByLabel("New list").fill("Speakers");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("heading", { name: "Speakers", level: 1 })).toBeVisible();
  await expect(page.getByText("Nobody on this list yet")).toBeVisible();

  await page.goto(`/${slug}/contacts/${p!.id}`);
  await page.getByLabel("Add to list").selectOption({ label: "Speakers" });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("link", { name: "Speakers" })).toBeVisible();

  await page.goto(`/${slug}/contacts/lists`);
  await expect(page.getByText("1 person")).toBeVisible();
  await page.getByRole("link", { name: "Speakers" }).click();
  await expect(page.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
  await expect(page.getByText("CTO · List Co")).toBeVisible();

  await page.getByRole("button", { name: "Take Ada Lovelace off this list" }).click();
  await expect(page.getByText("Nobody on this list yet")).toBeVisible();
  expect((await sql<{ n: number }>(`select count(*)::int as n from list_members where org_id = $1`, [org]))[0]!.n).toBe(0);

  await page.getByRole("button", { name: "Delete list" }).click();
  await page.getByRole("button", { name: "Delete this list" }).click();
  await expect(page).toHaveURL(new RegExp(`/${slug}/contacts/lists$`));
  await expect(page.getByText("No lists yet.")).toBeVisible();
  expect((await sql<{ n: number }>(`select count(*)::int as n from lists where org_id = $1 and kind = 'static' and deleted_at is not null`, [org]))[0]!.n).toBe(1);
  await clean("people lists");
});

test("Home explains the business and lists what it sells, and a correction outlives a new reading", async ({ page, context }) => {
  const boss = await person("catalogue");
  const slug = `catalogue-${stamp}`;
  const org = await workspace(boss, slug);
  await signIn(context, boss);
  /* A reading as sign-up leaves it. The site does not exist, so nothing leaves this machine. */
  const research = {
    url: `https://catalogue-${stamp}.test/`, canonicalDomain: `catalogue-${stamp}.test`, companyName: "Catalogue Co", origin: "website",
    findings: [{ field: "sells", label: "What you sell", kind: "fact", value: "The site describes itself as rotas.", sourceUrl: `https://catalogue-${stamp}.test/`, confidence: "high" }],
  };
  const [project] = await sql<{ id: string }>(`select id from projects where org_id = $1 limit 1`, [org]);
  const main = page.getByRole("main");

  /* Just signed up: Home is open while the first reading is still running. */
  await sql(`update organizations set primary_domain = $2 where id = $1`, [org, research.canonicalDomain]);
  await sql(`insert into ai_runs (org_id, task, model, prompt_version, status) values ($1, 'research_company', 'synthetic', 'v', 'started')`, [org]);
  await page.goto(`/${slug}/dashboard`);
  await expect(main.getByText("This fills in by itself", { exact: false })).toBeVisible();
  await sql(
    `insert into products (org_id, project_id, name, website, description, value_props, research, researched_at, research_is_live) values ($1, $2, 'Catalogue Co', $3, 'The site describes itself as rotas.', '[]', $4::jsonb, now(), true)`,
    [org, project?.id ?? null, research.url, JSON.stringify(research)],
  );
  type Stored = { description: string; business: { version: number; overview: { summary: string } | null; leaseUntil: string | null; removed: string[]; products: { id: string; tries: number; edited: boolean; details: unknown }[] } };
  const stored = async () => (await sql<Stored>(`select description, research->'business' as business from products where org_id = $1`, [org]))[0]!;

  /* It lands, and Home shows it, then lists the products, without a reload. */
  await expect(main.getByText("Here's what I understood")).toBeVisible({ timeout: 25_000 });
  await expect(main.getByText("Synthetic answer").first()).toBeVisible();
  await expect(main.getByText("No products or services are named on your website.")).toBeVisible();
  expect(await stored()).toMatchObject({ description: "Synthetic answer", business: { leaseUntil: null, products: [] } });

  /* Added by a person, then corrected. */
  await page.goto(`/${slug}/assistant/knowledge`);
  await page.waitForLoadState("networkidle");
  await main.getByRole("button", { name: "Add one" }).click();
  await main.getByLabel("Name", { exact: false }).first().fill("Rota Desk");
  await main.getByLabel("What it does, in one sentence").fill("Plans shifts for clinics.");
  await main.getByLabel("Price").fill("USD 20 a month");
  await main.getByRole("button", { name: "Save", exact: true }).click();
  const row = main.getByRole("button", { name: /^Rota Desk/ });
  await expect(row).toBeVisible();
  await row.click();
  await expect(main.getByText("USD 20 a month")).toBeVisible();
  await main.getByRole("button", { name: "Correct it" }).click();
  await main.getByLabel("Who it is for").fill("Clinic managers");
  await main.getByRole("button", { name: "Save", exact: true }).click();
  await expect(main.getByText("Clinic managers")).toBeVisible();

  /* One product whose pages say nothing: tried twice, then the list is finished. */
  await sql(
    `update products set research = jsonb_set(research, '{business,products}', (research->'business'->'products') || $2::jsonb) where org_id = $1`,
    [org, JSON.stringify([{ id: "quietone", name: "Quiet One", kind: "product", category: "Rotas", oneLine: "", pages: [], details: null, tries: 0, edited: false }])],
  );
  await page.goto(`/${slug}/dashboard`);
  await expect(main.getByRole("button", { name: /^Quiet One.*not explained there/ })).toBeVisible({ timeout: 40_000 });
  expect((await stored()).business.products.find((p) => p.id === "quietone")).toMatchObject({ tries: 2, details: null });

  /* Removed stays removed, and a new reading of the site keeps the correction. */
  await page.goto(`/${slug}/assistant/knowledge`);
  await page.waitForLoadState("networkidle");
  await main.getByRole("button", { name: /^Quiet One/ }).click();
  await main.getByRole("button", { name: "Remove Quiet One" }).click();
  await main.getByRole("button", { name: /^(Remove|Remove Quiet One)$/ }).last().click();
  await expect(main.getByRole("button", { name: /^Quiet One/ })).toHaveCount(0);
  expect((await stored()).business.removed).toEqual(["quietone"]);

  /* An account from before Huntloop explained how a business works is made
     again by itself, and what people decided is still there. */
  await sql(
    `update products set research = jsonb_set(jsonb_set(research, '{business,version}', '1'), '{business,overview}', '{"summary":"An older account."}') where org_id = $1`,
    [org],
  );
  await page.goto(`/${slug}/dashboard`);
  await expect(main.getByText("Synthetic answer").first()).toBeVisible({ timeout: 40_000 });
  await expect(main.getByText("An older account.")).toHaveCount(0);
  expect((await stored()).business).toMatchObject({ version: 2, removed: ["quietone"], products: [{ name: "Rota Desk", edited: true }] });
  await clean("the product list");
});

test("the brief is saved to the project, steers its matches, and learns from how a meeting went", async ({ page, context }) => {
  const boss = await person("brief");
  const slug = `brief-${stamp}`;
  const org = await workspace(boss, slug);
  await signIn(context, boss);
  const main = page.getByRole("main");

  /* A draft from the person's own assistant fills the form; saving is theirs. */
  await page.goto(`/${slug}/assistant/knowledge`);
  await main.getByRole("button", { name: "Use a draft from my AI assistant" }).click();
  await main
    .getByLabel("Your assistant's draft")
    .fill("## What you sell\nRotas for clinics\n\n## What the other side gets\nA staffing benchmark\n\n## Proof you can point to\n- 40 clinics\n- 2 studies\n\n## What's coming up\nOpening in Portugal in March");
  await main.getByRole("button", { name: "Fill in the brief" }).click();
  await expect(main.getByLabel("What you sell")).toHaveValue("Rotas for clinics");
  expect(await sql(`select 1 from products where org_id = $1`, [org])).toHaveLength(0);
  await main.getByRole("button", { name: "Save the brief" }).click();
  await expect(main.getByText("Brief saved.", { exact: false })).toBeVisible();
  const [product] = await sql<{ description: string; proof_points: string[]; project_id: string }>(`select description, proof_points, project_id from products where org_id = $1`, [org]);
  expect(product).toMatchObject({ description: "Rotas for clinics", proof_points: ["40 clinics", "2 studies"] });
  const notes = () => sql<{ key: string; content: string; scope: string; scope_id: string }>(`select key, content, scope, scope_id from memories where org_id = $1 and key like 'brief.%' and deleted_at is null order by key`, [org]);
  expect((await notes()).map((n) => n.key)).toEqual(["brief.coming_up", "brief.other_side"]);
  for (const n of await notes()) expect(n).toMatchObject({ scope: "project", scope_id: product!.project_id });

  /* Saving again updates the same notes, and an emptied topic is forgotten. */
  await page.reload();
  /* Interactive, not only drawn: an edit made mid-hydration is React's to undo. */
  await page.waitForLoadState("networkidle");
  await expect(main.getByLabel("What the other side gets")).toHaveValue("A staffing benchmark");
  await main.getByLabel("What the other side gets").fill("");
  await expect(main.getByLabel("What the other side gets")).toHaveValue("");
  await main.getByLabel("What's coming up").fill("Opening in Portugal in April");
  await main.getByRole("button", { name: "Save the brief" }).click();
  await expect(main.getByText("Brief saved.", { exact: false })).toBeVisible();
  expect(await notes()).toMatchObject([{ key: "brief.coming_up", content: expect.stringContaining("April") }]);

  /* Matches: only companies nobody has contacted, the plans counted. */
  const opp = async (name: string, country: string, status: string) => {
    const [c] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name, industry, country) values ($1, $2, $3, 'Clinics', $4) returning id`, [org, `${name.toLowerCase()}.${stamp}.test`, name, country]);
    const [o] = await sql<{ id: string }>(`insert into opportunities (org_id, company_id, priority, priority_reason, status, project_id) values ($1, $2, 'warm', 'synthetic', $3::opportunity_status, $4) returning id`, [org, c!.id, status, product!.project_id]);
    return o!.id;
  };
  await opp("Alpha", "Spain", "qualified");
  await opp("Bravo", "Portugal", "qualified");
  const met = await opp("Charlie", "Portugal", "meeting");
  await page.goto(`/${slug}/matches`);
  await expect(main.getByRole("article")).toHaveCount(2);
  await expect(main.getByRole("article").first()).toContainText("Touches what you said is coming up: portugal.");
  await expect(main.getByText("Charlie")).toHaveCount(0);

  /* A meeting booked four days ago is asked about, once, where it belongs. */
  await sql(`insert into outcomes (org_id, opportunity_id, kind, occurred_at) values ($1, $2, 'meeting', now() - interval '4 days')`, [org, met]);
  await page.goto(`/${slug}/needs-you?filter=everyone`);
  await expect(main.getByText("The meeting should have taken place by now.", { exact: false })).toBeVisible();
  await page.goto(`/${slug}/opportunities/${met}`);
  const ask = page.locator("#meeting-review");
  await ask.getByRole("button", { name: "Yes, we met" }).click();
  await ask.getByRole("button", { name: "Partly" }).click();
  await ask.getByLabel("What was missing?").fill("No budget holder");
  await ask.getByRole("button", { name: "Save", exact: true }).click();
  await expect(ask).toHaveCount(0);
  const [answer] = await sql<{ payload: unknown; body: string }>(`select payload, body from activities where org_id = $1 and opportunity_id = $2 and payload ? 'meeting_review'`, [org, met]);
  expect(answer).toMatchObject({ payload: { meeting_review: { held: true, worth: "partly" } }, body: "No budget holder" });
  await page.goto(`/${slug}/needs-you?filter=everyone`);
  await expect(main.getByText("The meeting should have taken place by now.", { exact: false })).toHaveCount(0);

  /* Two good meetings with clinics lift the other clinics, and say so. */
  await sql(`insert into activities (org_id, opportunity_id, company_id, kind, channel, direction, actor_type, actor_id, occurred_at, summary, payload, origin) select $1, o.id, o.company_id, 'note', 'other', 'internal', 'user', $3, now(), 'Met', '{"meeting_review": {"held": true, "worth": "yes"}}', 'manual' from opportunities o, generate_series(1, 2) where o.id = $2`, [org, met, boss.id]);
  await page.goto(`/${slug}/matches`);
  await expect(main.getByText("2 of your 2 meetings in Clinics were worth it.").first()).toBeVisible();
  await main.getByRole("button", { name: "Alpha is not a match" }).click();
  await main.getByRole("button", { name: "Not a match", exact: true }).click();
  await expect(main.getByRole("article")).toHaveCount(1);
  await clean("brief, matches and meeting review");
});

test("a plain list: sorted with no AI, downloaded, and put in a campaign in the person's own words", async ({ page, context }) => {
  const boss = await person("plain");
  const slug = `plain-${stamp}`;
  const org = await workspace(boss, slug);
  await signIn(context, boss);
  const main = page.getByRole("main");
  const [icp] = await sql<{ id: string }>(`insert into icps (org_id, name, is_active, criteria, negative_criteria) values ($1, 'Seafood in Delhi', true, '{"segments": ["Seafood"], "regions": ["Delhi, India"]}', '{}') returning id`, [org]);
  const add = (name: string, industry: string, region: string, country: string) =>
    sql(`insert into companies (org_id, canonical_domain, name, industry, region, country) values ($1, $2, $3, $4, $5, $6)`, [org, `${name.toLowerCase().replace(/ /g, "")}.${stamp}.test`, name, industry, region, country]);
  await add("Blue Bay", "Seafood wholesale", "Delhi", "India");
  await add("Grand Hotel", "Hospitality", "Delhi", "India");
  await add("Tokyo Fish", "Seafood wholesale", "Tokyo", "Japan");

  /* The depth follows the profile until an admin says otherwise. */
  await page.goto(`/${slug}/sources`);
  await page.waitForLoadState("networkidle");
  const depth = page.locator("#depth");
  await expect(depth).toContainText("Huntloop suggests “The list”");
  await depth.getByLabel("The best few").check();
  await depth.getByRole("button", { name: "Save", exact: true }).click();
  await expect(depth.getByText("Saved: The best few.", { exact: false })).toBeVisible();
  const settings = async () => (await sql<{ settings: { engine?: { depth?: string } } }>(`select settings from organizations where id = $1`, [org]))[0]!.settings;
  expect((await settings()).engine?.depth).toBe("smart");

  /* The campaign: one message, in their words. A typo is caught before it can be sent. */
  const [campaign] = await sql<{ id: string }>(`insert into campaigns (org_id, name, status) values ($1, 'Fish', 'draft') returning id`, [org]);
  const [sequence] = await sql<{ id: string }>(`insert into sequences (org_id, campaign_id, name) values ($1, $2, 'First') returning id`, [org, campaign!.id]);
  await sql(`insert into sequence_steps (org_id, sequence_id, position, kind, template) values ($1, $2, 0, 'email', '{"subject": "Hello", "body": "Hi"}')`, [org, sequence!.id]);
  await page.goto(`/${slug}/outreach`);
  await page.waitForLoadState("networkidle");
  await expect(main.getByText("AI writes each one")).toBeVisible();
  await main.getByRole("button", { name: "Edit", exact: true }).last().click();
  await main.getByLabel("Who writes it").selectOption("template");
  await main.getByLabel("Body").fill("Hi {{fist_name}}");
  await main.getByRole("button", { name: "Save step" }).click();
  await expect(main.getByText("Huntloop doesn't know {{fist_name}}", { exact: false })).toBeVisible();
  await main.getByLabel("Body").fill("Hi {{first_name}}, fresh stock for {{company}}");
  await main.getByRole("button", { name: "Save step" }).click();
  await expect(main.getByText("Your words", { exact: true })).toBeVisible();
  const [step] = await sql<{ template: { mode: string } }>(`select template from sequence_steps where org_id = $1`, [org]);
  expect(step!.template.mode).toBe("template");

  /* The list: best first, the wrong country left out with a reason in the download. */
  await page.goto(`/${slug}/matches`);
  await page.waitForLoadState("networkidle");
  const list = page.locator("#list");
  await expect(list).toContainText("1 look right, 1 might, 1 don't fit");
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").first()).toContainText("Blue Bay");
  const csv = await (await page.request.get(`/${slug}/matches/export`)).text();
  expect(csv).toContain("It is in Japan, not Delhi, India.");
  await list.getByRole("checkbox", { name: /Blue Bay/ }).check();
  await expect(list).toContainText("Reading uses 2 AI runs");
  await list.getByLabel("Put them in a campaign").selectOption({ label: "Fish" });
  await list.getByRole("button", { name: "Add 1" }).click();
  await expect(list.getByText("Added 1 company to Opportunities.", { exact: false })).toBeVisible();
  const made = await sql<{ priority: string; icp_id: string; discovered_via: string; enrolled: number }>(
    `select o.priority, o.icp_id, o.discovered_via, (select count(*)::int from enrollments e where e.opportunity_id = o.id) as enrolled from opportunities o where o.org_id = $1`, [org]);
  expect(made).toEqual([{ priority: "watch", icp_id: icp!.id, discovered_via: "list", enrolled: 1 }]);
  await expect(list.getByRole("listitem")).toHaveCount(1);
  expect(await sql(`select 1 from ai_runs where org_id = $1`, [org])).toEqual([]);
  await clean("plain list");
});

test("a selection on Opportunities is queued for HubSpot in one press", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const picked = await sql<{ id: string; origin: string }>(
    `select id, origin from opportunities where org_id = $1 and deleted_at is null and status in ('discovered', 'qualified') order by created_at limit 2`,
    [o!.id],
  );
  await sql(`update opportunities set crm_sync_requested_at = null where org_id = $1`, [o!.id]);
  await sql(`insert into hubspot_connections (org_id, access_token) values ($1, 'sealed-for-test')`, [o!.id]);
  try {
    await page.goto(`/${ACME}/opportunities?view=table&priority=all`);
    for (const row of picked) await page.getByRole("checkbox", { name: `Select row ${row.id}` }).check();
    await page.getByRole("button", { name: "Push to HubSpot" }).click();
    await expect(page.getByText(/Queued 2 opportunities for HubSpot/)).toBeVisible();
    const queued = await sql<{ id: string }>(
      `select id from opportunities where org_id = $1 and crm_sync_requested_at is not null`,
      [o!.id],
    );
    expect(queued.map((r) => r.id).sort()).toEqual(picked.map((r) => r.id).sort());
    await clean("pushing a selection");
  } finally {
    await sql(`update opportunities set crm_sync_requested_at = null where org_id = $1`, [o!.id]);
    await sql(`delete from hubspot_connections where org_id = $1`, [o!.id]);
  }
});

test("without HubSpot connected, a selection offers no push", async ({ page, context }) => {
  await signIn(context, owner);
  const [o] = await sql<{ id: string }>(`select id from organizations where slug = $1`, [ACME]);
  const [row] = await sql<{ id: string }>(`select id from opportunities where org_id = $1 and deleted_at is null order by created_at limit 1`, [o!.id]);
  await page.goto(`/${ACME}/opportunities?view=table&priority=all`);
  await page.getByRole("checkbox", { name: `Select row ${row!.id}` }).check();
  await expect(page.getByRole("button", { name: "Add to campaign" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Push to HubSpot" })).toHaveCount(0);
});

test("on a phone, what More folds is one press away", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(context, owner);
  await page.goto(`/${ACME}/dashboard`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("navigation", { name: "Main sections" }).getByRole("button", { name: "More" }).click();
  const sheet = page.getByRole("dialog", { name: "More" });
  await expect(sheet.getByRole("button", { name: "New hunt" })).toHaveCount(0);
  await sheet.getByRole("button", { name: "New", exact: true }).click();
  await expect(sheet.getByRole("button", { name: "New hunt" })).toBeVisible();
  await sheet.locator("button[aria-expanded=false]").filter({ hasText: "@" }).click();
  await expect(sheet.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("a contacted deal gone still, with a new signal since, asks to be written to again", async ({ page, context }) => {
  await signIn(context, owner);
  const org = await workspace(owner, `stalled-${stamp}`);
  const [co] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Stillwater Labs') returning id`, [org, `stillwater.${stamp}.test`]);
  const [opp] = await sql<{ id: string }>(`insert into opportunities (org_id, company_id, priority, status, priority_reason) values ($1, $2, 'warm', 'contacted', 'synthetic') returning id`, [org, co!.id]);
  const [quietCo] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Quietford') returning id`, [org, `quietford.${stamp}.test`]);
  const [quietOpp] = await sql<{ id: string }>(`insert into opportunities (org_id, company_id, priority, status, priority_reason) values ($1, $2, 'warm', 'contacted', 'synthetic') returning id`, [org, quietCo!.id]);
  for (const id of [opp!.id, quietOpp!.id]) {
    await sql(
      `insert into activities (org_id, opportunity_id, kind, channel, direction, actor_type, origin, occurred_at, summary)
       values ($1, $2, 'email_sent', 'email', 'outbound', 'user', 'backfill', now() - interval '20 days', 'Synthetic touch')`,
      [org, id],
    );
  }
  // A signal after the last touch at one; at the other, only one from before it.
  await sql(`insert into company_triggers (org_id, company_id, trigger_type, event_date) values ($1, $2, 'hiring', now() - interval '3 days')`, [org, co!.id]);
  await sql(`insert into company_triggers (org_id, company_id, trigger_type, event_date) values ($1, $2, 'hiring', now() - interval '25 days')`, [org, quietCo!.id]);

  await page.goto(`/stalled-${stamp}/needs-you?filter=everyone`);
  const main = page.getByRole("main");
  await expect(main.getByText("Fresh reason").first()).toBeVisible();
  const row = (name: string) => page.locator("[data-work-row]").filter({ hasText: name });
  await expect(row("Stillwater Labs")).toContainText("Fresh reason");
  await row("Stillwater Labs").click();
  await expect(main.getByText(/No touch for 20 days, and a new signal since: hiring, 3 days ago/)).toBeVisible();
  // The other deal is only quiet: the same silence, but nothing new to say.
  await expect(row("Quietford")).not.toContainText("Fresh reason");
  await row("Quietford").click();
  await expect(main.getByText(/Last touch was by email .* business days ago/)).toBeVisible();
  await expect(main.getByText(/a new signal since/)).toHaveCount(0);
  await clean("a stalled deal with a fresh reason");
});

test("a condition step is saved with its check and shown as the gate it is", async ({ page, context }) => {
  await signIn(context, owner);
  const slug = `gate-${stamp}`;
  const org = await workspace(owner, slug);
  const [campaign] = await sql<{ id: string }>(`insert into campaigns (org_id, name, status) values ($1, 'Gate', 'draft') returning id`, [org]);
  const [sequence] = await sql<{ id: string }>(`insert into sequences (org_id, campaign_id, name) values ($1, $2, 'First') returning id`, [org, campaign!.id]);
  await sql(`insert into sequence_steps (org_id, sequence_id, position, kind, template) values ($1, $2, 0, 'email', '{"subject": "Hello", "body": "Hi"}')`, [org, sequence!.id]);
  await sql(`insert into sequence_steps (org_id, sequence_id, position, kind, delay_hours) values ($1, $2, 1, 'condition', 24)`, [org, sequence!.id]);
  await page.goto(`/${slug}/outreach`);
  await page.waitForLoadState("networkidle");
  const main = page.getByRole("main");
  // An old condition step with no check is shown as the wait it always was.
  await expect(main.getByText("wait 24 hours")).toBeVisible();
  await main.getByRole("button", { name: "Edit", exact: true }).last().click();
  await main.getByLabel("Step", { exact: true }).selectOption("condition");
  await main.getByLabel("Continue only if").selectOption("fresh_evidence");
  await main.getByLabel("Within (days)").fill("14");
  await main.getByRole("button", { name: "Save step" }).click();
  await expect(main.getByText("Continue only if the company has a signal from the last 14 days, otherwise stop; then wait 24 hours")).toBeVisible();
  const [step] = await sql<{ kind: string; conditions: unknown }>(`select kind, conditions from sequence_steps where sequence_id = $1 and position = 1`, [sequence!.id]);
  expect(step).toEqual({ kind: "condition", conditions: { check: "fresh_evidence", withinDays: 14 } });
  await clean("a condition step");
});

test("erasing a person says their copy in HubSpot is still there", async ({ page, context }) => {
  await signIn(context, owner);
  const slug = `erase-${stamp}`;
  const org = await workspace(owner, slug);
  const [co] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Erase Co') returning id`, [org, `erase.${stamp}.test`]);
  const [person] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name) values ($1, $2, 'Dee') returning id`, [org, co!.id]);
  await sql(`insert into contact_points (org_id, person_id, kind, value) values ($1, $2, 'email', 'Dee_X@erase.test')`, [org, person!.id]);
  await sql(`insert into external_ids (org_id, entity_type, entity_id, provider, provider_id) values ($1, 'person', $2, 'hubspot', '90210')`, [org, person!.id]);
  await page.goto(`/${slug}/settings/privacy`);
  await page.waitForLoadState("networkidle");
  const main = page.getByRole("main");
  await main.getByLabel("Email address").fill("dee_x@erase.test");
  await main.getByLabel("Retype the address to confirm").first().fill("dee_x@erase.test");
  await main.getByRole("button", { name: "Erase permanently" }).click();
  await expect(main.getByText(/still there: delete contact 90210 in HubSpot/)).toBeVisible();
  expect(await sql(`select 1 from contact_points where org_id = $1`, [org])).toEqual([]);
  await clean("erasure with a HubSpot copy");
});

test("one person held as two contacts: reviewed, merged, undone, and kept apart", async ({ page, context }) => {
  await signIn(context, owner);
  const slug = `twice-${stamp}`;
  const org = await workspace(owner, slug);
  const main = page.getByRole("main");
  const [co] = await sql<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Northwind Systems') returning id`, [org, `twice.${stamp}.test`]);
  const add = async (first: string, last: string, title: string | null, email: string, status: string) => {
    const [p] = await sql<{ id: string }>(`insert into people (org_id, company_id, first_name, last_name, title, source) values ($1, $2, $3, $4, $5, 'import') returning id`, [org, co!.id, first, last, title]);
    await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, $4)`, [org, p!.id, email, status]);
    return p!.id;
  };
  const kept = await add("Dana", "Okonkwo", "VP Finance", `dana@twice-${stamp}.test`, "deliverable");
  const twin = await add("dana", "okonkwo", null, `d.okonkwo@twice-${stamp}.test`, "unverified");
  await add("Lee", "Park", null, `lee@twice-${stamp}.test`, "unverified");
  const [opp] = await sql<{ id: string }>(`insert into opportunities (org_id, company_id, priority, priority_reason, status, primary_person_id) values ($1, $2, 'warm', 'synthetic', 'qualified', $3) returning id`, [org, co!.id, twin]);

  /* People says so, and labels a checked address as checked. */
  await page.goto(`/${slug}/contacts`);
  await expect(main.getByText("1 pair of contacts may be the same person.", { exact: false })).toBeVisible();
  await expect(main.getByRole("row", { name: /Dana Okonkwo/ })).toContainText("Verified email");
  await main.getByRole("link", { name: "Review duplicates" }).click();

  /* The pair, with what tells them apart. */
  await expect(main.getByRole("heading", { name: "Duplicate people" })).toBeVisible();
  await expect(main.getByText("Same name at the same company")).toBeVisible();
  const card = main.getByTestId("duplicate-side").filter({ hasText: "VP Finance" });
  await expect(card).toContainText("More complete");
  await expect(main.getByTestId("duplicate-side").filter({ hasText: "d.okonkwo@" })).toContainText("1 opportunity");
  await expect(main.getByText("Lee Park")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  if (process.env.SHOTS) {
    for (const [name, size] of [["desktop", { width: 1240, height: 900 }], ["mobile", { width: 390, height: 844 }]] as const) {
      await page.setViewportSize(size);
      for (const theme of ["light", "dark"]) {
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${process.env.SHOTS}/dup-${name}-${theme}.png` });
      }
    }
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  expect((await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

  /* Merge, and the deal and address follow. */
  await card.getByRole("button", { name: "Same person, keep this one" }).click();
  await expect(main.getByText("Merged. Addresses, history and deals are together", { exact: false })).toBeVisible();
  await expect(main.getByText("No duplicates to review")).toBeVisible();
  expect(await sql(`select primary_person_id from opportunities where id = $1`, [opp!.id])).toEqual([{ primary_person_id: kept }]);
  expect(await sql(`select count(*)::int as n from contact_points where person_id = $1`, [kept])).toEqual([{ n: 2 }]);

  /* An old link still finds them. */
  await page.goto(`/${slug}/contacts/${twin}`);
  await expect(page).toHaveURL(new RegExp(`/contacts/${kept}$`));

  /* Undo gives everything back, and the pair is not offered again. */
  await page.goto(`/${slug}/contacts/duplicates`);
  await main.getByRole("button", { name: /^Undo the merge of/ }).click();
  await expect(main.getByText("Undone. They are two contacts again", { exact: false })).toBeVisible();
  await expect(main.getByText("No duplicates to review")).toBeVisible();
  expect(await sql(`select primary_person_id from opportunities where id = $1`, [opp!.id])).toEqual([{ primary_person_id: twin }]);
  await page.goto(`/${slug}/contacts`);
  await expect(main.getByText("may be the same person", { exact: false })).toHaveCount(0);
  await clean("reviewing duplicate people");

  /* Two people from the start: said once. And a viewer can look, not decide. */
  await add("Lee", "Park", "CFO", `l.park@twice-${stamp}.test`, "unverified");
  await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'viewer')`, [org, viewer.id]);
  await signIn(context, viewer);
  await page.goto(`/${slug}/contacts/duplicates`);
  await expect(main.getByText("l.park@", { exact: false })).toBeVisible();
  await expect(main.getByRole("button", { name: "Same person, keep this one" })).toHaveCount(0);
  await signIn(context, owner);
  await page.goto(`/${slug}/contacts/duplicates`);
  await main.getByRole("button", { name: "These are two different people" }).click();
  await expect(main.getByText("Kept as two people.", { exact: false })).toBeVisible();
  expect(await sql(`select count(*)::int as n from people_kept_apart where org_id = $1`, [org])).toEqual([{ n: 2 }]);
});

test("an admin sets up Slack and a signed webhook; private addresses are refused", async ({ page, context }) => {
  await signIn(context, owner);
  const slug = `alerts-${stamp}`;
  const org = await workspace(owner, slug);
  await page.goto(`/${slug}/settings/integrations`);
  await page.waitForLoadState("networkidle");
  const main = page.getByRole("main");

  /* Slack takes only Slack's own address. */
  await main.getByLabel("Incoming webhook address").fill("https://example.com/services/x");
  await main.getByRole("button", { name: "Save Slack" }).click();
  await expect(main.getByText("Use the incoming webhook address Slack gives you", { exact: false }).first()).toBeVisible();

  /* A webhook into a private network is refused before anything is stored. */
  await main.getByLabel("Webhook address", { exact: true }).fill("https://10.0.0.5/hook");
  await main.getByRole("button", { name: "Save Webhook" }).click();
  await expect(main.getByText("points inside a private network", { exact: false }).first()).toBeVisible();
  expect(await sql(`select count(*)::int as n from outbound_endpoints where org_id = $1`, [org])).toEqual([{ n: 0 }]);

  /* A public one is saved sealed, and its secret is shown once. */
  await main.getByLabel("Webhook address", { exact: true }).fill("https://93.184.215.14/hook?token=abc");
  await main.getByRole("button", { name: "Save Webhook" }).click();
  await expect(main.getByText("Signing secret, shown once")).toBeVisible();
  await expect(main.getByText(/^whsec_/)).toBeVisible();
  const [row] = await sql<{ target_enc: string; target_host: string; secret_enc: string; events: string[] }>(
    `select target_enc, target_host, secret_enc, events from outbound_endpoints where org_id = $1 and kind = 'webhook'`, [org]);
  expect(row!.target_enc.startsWith("v1.") && !row!.target_enc.includes("abc")).toBe(true);
  expect(row!.secret_enc.startsWith("v1.")).toBe(true);
  expect([row!.target_host, row!.events]).toEqual(["93.184.215.14", ["opportunity.hot"]]);

  /* After a reload the address is not on the page, only its host. */
  await page.reload();
  await expect(main.getByText("On, posting to 93.184.215.14")).toBeVisible();
  expect(await page.content()).not.toContain("token=abc");
  await expect(main.getByText(/^whsec_/)).toHaveCount(0);

  if (process.env.SHOTS) {
    for (const [name, size] of [["desktop", { width: 1240, height: 900 }], ["mobile", { width: 390, height: 844 }]] as const) {
      await page.setViewportSize(size);
      for (const theme of ["light", "dark"]) {
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${process.env.SHOTS}/alerts-${name}-${theme}.png`, fullPage: true });
      }
    }
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  expect((await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);

  /* Switched off, then removed: the sealed address leaves the database. */
  await main.getByRole("button", { name: "Switch off" }).click();
  await expect(main.getByText("Webhook is off.")).toBeVisible();
  expect(await sql(`select is_enabled from outbound_endpoints where org_id = $1`, [org])).toEqual([{ is_enabled: false }]);
  await main.getByRole("button", { name: "Remove Webhook" }).click();
  await main.getByRole("button", { name: "Remove it" }).click();
  await expect(main.getByText("Webhook removed.")).toBeVisible();
  expect(await sql(`select count(*)::int as n from outbound_endpoints where org_id = $1`, [org])).toEqual([{ n: 0 }]);
  await clean("setting up alerts");

  /* A viewer is told why they cannot. */
  await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'viewer')`, [org, viewer.id]);
  await signIn(context, viewer);
  await page.goto(`/${slug}/settings/integrations`);
  await expect(main.getByText("Only an owner or an admin can set up alerts", { exact: false }).first()).toBeVisible();
  await expect(main.getByLabel("Webhook address", { exact: true })).toHaveCount(0);
});
