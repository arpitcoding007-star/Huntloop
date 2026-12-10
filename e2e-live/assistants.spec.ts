import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { OAuthClientInformationFull, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { expect, test, type BrowserContext } from "@playwright/test";

/**
 * An outside assistant, start to finish (migration 0106): the official MCP
 * client discovers Huntloop from a 401, registers, sends a person to the
 * consent page, exchanges the code, reads, saves a draft, and is cut off when
 * the person disconnects it. Nothing here is a stand-in but the model.
 */

type Person = { id: string; email: string; token: string; session: string };
const door = async <T>(body: Record<string, unknown>): Promise<T> => {
  const r = await fetch("http://127.0.0.1:3198", { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
  return (await r.json()) as T;
};
const sql = <T = Record<string, unknown>>(text: string, args: unknown[] = []) => door<T[]>({ op: "sql", text, args });
const one = async <T = Record<string, unknown>>(text: string, args: unknown[] = []) => (await sql<T>(text, args))[0]!;
const BASE = "http://127.0.0.1:3103";
const MCP = new URL(`${BASE}/api/mcp`);

const stamp = Date.now().toString(36);
const ORG = `assist-${stamp}`;

async function signIn(context: BrowserContext, p: Person) {
  await context.clearCookies();
  const chunks = p.session.match(/.{1,3000}/g)!;
  await context.addCookies(
    chunks.map((value, i) => ({ name: chunks.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", value, domain: "127.0.0.1", path: "/" })),
  );
}

/** The assistant's side of the sign-in: it keeps its own secrets and opens the browser. */
class Assistant implements OAuthClientProvider {
  opened: URL | null = null;
  private info?: OAuthClientInformationFull;
  private saved?: OAuthTokens;
  private verifier = "";
  constructor(readonly redirectUrl: string) {}
  get clientMetadata() {
    return { client_name: "Test Assistant", redirect_uris: [this.redirectUrl], token_endpoint_auth_method: "none" };
  }
  state = () => "state-123";
  clientInformation = () => this.info;
  saveClientInformation = (i: OAuthClientInformationFull) => void (this.info = i);
  tokens = () => this.saved;
  saveTokens = (t: OAuthTokens) => void (this.saved = t);
  redirectToAuthorization = (u: URL) => void (this.opened = u);
  saveCodeVerifier = (v: string) => void (this.verifier = v);
  codeVerifier = () => this.verifier;
  /* Told its tokens are dead, an assistant drops them and asks the person again. */
  invalidateCredentials = () => void (this.saved = undefined);
}

test("an assistant connects, reads, drafts, and is disconnected", async ({ page, context }) => {
  const owner = await door<Person>({ op: "user", email: `assist-${stamp}@live.test` });
  const { id: org } = await one<{ id: string }>(
    `insert into organizations (name, slug, onboarding_step, onboarding_completed_at) values ('Assist Co', $1, 'done', now()) returning id`, [ORG]);
  await sql(`insert into memberships (org_id, user_id, role) values ($1, $2, 'owner')`, [org, owner.id]);
  const { id: company } = await one<{ id: string }>(`insert into companies (org_id, canonical_domain, name) values ($1, $2, 'Zephyr Labs') returning id`, [org, `zephyr-${stamp}.test`]);
  const { id: person } = await one<{ id: string }>(`insert into people (org_id, company_id, first_name, last_name, title) values ($1, $2, 'Ada', 'Lovelace', 'CTO') returning id`, [org, company]);
  await sql(`insert into contact_points (org_id, person_id, kind, value, verification_status) values ($1, $2, 'email', $3, 'deliverable')`, [org, person, `ada@zephyr-${stamp}.test`]);
  const { id: opp } = await one<{ id: string }>(
    `insert into opportunities (org_id, company_id, primary_person_id, owner_id, priority, status, priority_reason) values ($1, $2, $3, $4, 'hot', 'qualified', 'synthetic') returning id`, [org, company, person, owner.id]);
  await sql(`insert into evidence (org_id, subject_type, subject_id, claim, kind, confidence, source_url) values ($1, 'company', $2, 'Zephyr opened a new plant', 'fact', 'high', 'https://news.test/zephyr')`, [org, company]);

  /* The assistant waits for its answer on a port of its own, as desktop ones do. */
  let answer: URL | null = null;
  const listener = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/callback") answer = url;
    res.end("You can close this page.");
  });
  await new Promise<void>((r) => listener.listen(0, "127.0.0.1", r));
  const assistant = new Assistant(`http://127.0.0.1:${(listener.address() as AddressInfo).port}/callback`);
  const transport = new StreamableHTTPClientTransport(MCP, { authProvider: assistant });
  const client = new Client({ name: "test-assistant", version: "1" });
  await expect(client.connect(transport), "a client with no token is sent to sign in").rejects.toThrow(UnauthorizedError);
  expect(assistant.opened?.pathname).toBe("/connect");
  const consent = assistant.opened!.toString();

  /* Signed out: sign in first, and come back to the same request. */
  await context.clearCookies();
  await page.goto(consent);
  await expect(page).toHaveURL(/\/login\?next=/);
  expect(new URL(page.url()).searchParams.get("next")).toContain("code_challenge=");

  /* Signed in, with assistants still off: there is nothing to agree to. */
  await signIn(context, owner);
  await page.goto(consent);
  await expect(page.getByText("Assistants are switched off in your workspace")).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect" })).toHaveCount(0);
  await page.getByRole("link", { name: "Open Connected assistants in Assist Co" }).click();
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("heading", { name: "Assistants are on" })).toBeVisible();
  await expect(page.getByText(`${BASE}/api/mcp`)).toBeVisible();

  /* An address the assistant never registered is refused here, not followed. */
  const forged = new URL(consent);
  forged.searchParams.set("redirect_uri", "https://evil.test/callback");
  await page.goto(forged.toString());
  await expect(page.getByText("not one the assistant registered")).toBeVisible();

  await page.goto(consent);
  await expect(page.getByRole("heading", { name: "Connect Test Assistant to Huntloop" })).toBeVisible();
  await expect(page.getByText("a program on this computer")).toBeVisible();
  await page.screenshot({ path: "test-results/assistants-consent.png", fullPage: true });
  await page.getByRole("button", { name: "Connect" }).click();
  await expect.poll(() => answer?.searchParams.get("code") ?? null).toMatch(/^hlc_/);
  expect(answer!.searchParams.get("state")).toBe("state-123");
  listener.close();
  await transport.finishAuth(answer!.searchParams.get("code")!);

  const connected = new Client({ name: "test-assistant", version: "1" });
  await connected.connect(new StreamableHTTPClientTransport(MCP, { authProvider: assistant }));
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = await connected.callTool({ name, arguments: args });
    const text = (r.content as { text: string }[])[0]!.text;
    return { refused: r.isError === true, text, data: r.isError ? null : JSON.parse(text) };
  };
  expect((await connected.listTools()).tools.map((t) => t.name)).toContain("draft_message");
  expect((await call("needs_me")).text).toContain("Zephyr Labs");
  const read = await call("get_opportunity", { opportunity_id: opp });
  expect(read.text).toContain("https://news.test/zephyr");
  expect(read.text, "no contact address").not.toContain("ada@");
  const draft = await call("draft_message", { opportunity_id: opp, subject: "Your new plant", body: "Congratulations on the plant." });
  expect(draft.data.open_in_huntloop).toContain(`/${ORG}/inbox#draft-`);
  await call("add_note", { opportunity_id: opp, text: "They hire in spring." });

  /* The token opens this one door and nothing else. */
  const { access_token } = assistant.tokens()!;
  const direct = await fetch("http://127.0.0.1:3199/rest/v1/companies?select=id", { headers: { apikey: "test-anon", authorization: `Bearer ${access_token}` } });
  expect(direct.ok && ((await direct.json()) as unknown[]).length > 0, "the token reads no table directly").toBe(false);
  const borrowed = await context.request.post(MCP.toString(), { data: { jsonrpc: "2.0", id: 1, method: "tools/list" } });
  expect(borrowed.status(), "a signed-in browser is nobody here").toBe(401);

  /* The person sees the draft, unsent and waiting, and the note with its origin. */
  await page.goto(draft.data.open_in_huntloop);
  await expect(page.getByText("Congratulations on the plant.").first()).toBeVisible();
  const row = await one<{ scheduled_at: string | null; approved_by: string | null }>(`select scheduled_at, approved_by from messages where id = $1`, [draft.data.draft_id]);
  expect(row).toEqual({ scheduled_at: null, approved_by: null });
  await page.goto(`/${ORG}/opportunities/${opp}`);
  await expect(page.getByText("Written through Test Assistant").first()).toBeAttached();

  /* Disconnecting takes effect on the next call, refresh token included. */
  await page.goto(`/${ORG}/settings/assistants`);
  await expect(page.getByText("Saved a draft")).toBeVisible();
  /* Light, on a phone: both screens fit, and nothing runs off the side. */
  await context.addCookies([{ name: "hl-theme", value: "light", domain: "127.0.0.1", path: "/" }]);
  await page.setViewportSize({ width: 375, height: 812 });
  for (const [name, path] of [["consent", consent], ["settings", `/${ORG}/settings/assistants`]] as const) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: name === "consent" ? "Cancel" : "Copy" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} fits a phone`).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/assistants-${name}-phone.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.screenshot({ path: "test-results/assistants-settings.png" });
  await page.getByRole("button", { name: "Disconnect Test Assistant" }).click();
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(page.getByText("None yet.")).toBeVisible();
  await expect(connected.callTool({ name: "needs_me", arguments: {} }), "a disconnected assistant is sent to sign in again").rejects.toThrow(UnauthorizedError);
  const actions = (await sql<{ action: string }>(`select action from audit_logs where org_id = $1 and action like 'assistant.%' order by created_at`, [org])).map((r) => r.action);
  expect(actions).toEqual(["assistant.access_changed", "assistant.connected", "assistant.disconnected"]);
});
