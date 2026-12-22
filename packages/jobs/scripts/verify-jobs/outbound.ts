/** send_outbound (0108): what a webhook or Slack is told, and where the engine refuses to post. */
import { createHmac } from "node:crypto";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { sendOutbound, sendOutboundTest, setOutboundPostForTests } from "../../src/handlers/send-outbound.ts";
import { checkOutboundTarget, signature, slackBody, webhookBody } from "../../src/outbound.ts";
import { expect, expectEqual, fakeClient, ORG_A, ORG_B } from "./harness.ts";
import { encryptSecret } from "./fixtures.ts";

const opportunity = {
  id: "opp1",
  company: "Northwind <Systems> & Co",
  domain: "northwind.test",
  priority: "hot",
  reason: "Opened a plant in Pune this month.",
  url: "https://app.test/acme/opportunities/opp1",
};
const now = new Date("2026-12-21T09:00:00Z");

console.log("\nsend_outbound — the message");
{
  const body = webhookBody("d1", { event: "opportunity.hot", opportunity }, now);
  const parsed = JSON.parse(body);
  expectEqual("a webhook names the event and the delivery", [parsed.event, parsed.id], ["opportunity.hot", "d1"]);
  expectEqual("and carries the company, not a person", Object.keys(parsed.opportunity).sort(), ["company", "domain", "id", "priority", "reason", "url"]);

  const sig = signature("whsec_test", body, now);
  const t = Math.floor(now.getTime() / 1000);
  expectEqual(
    "the signature is HMAC-SHA256 over the time and the body",
    sig,
    `t=${t},v1=${createHmac("sha256", "whsec_test").update(`${t}.${body}`).digest("hex")}`,
  );

  const slack = JSON.parse(slackBody({ event: "opportunity.hot", opportunity })).text as string;
  expect("Slack sees the company's name as text, not markup", slack.includes("Northwind &lt;Systems&gt; &amp; Co"), slack);
  expect("with a link back", slack.includes(`<${opportunity.url}|`), slack);

  const long = JSON.parse(webhookBody("d2", { event: "opportunity.hot", opportunity: { ...opportunity, reason: "x".repeat(900) } }, now));
  expect("a long reason is cut short", long.opportunity.reason.length <= 280, long.opportunity.reason.length);
}

console.log("\nsend_outbound — which addresses may be saved");
{
  expect("http is refused", !checkOutboundTarget("webhook", "http://example.com/hook").ok);
  expect("a user name in the address is refused", !checkOutboundTarget("webhook", "https://me:pw@example.com/hook").ok);
  expect("an unusual port is refused", !checkOutboundTarget("webhook", "https://example.com:8443/hook").ok);
  expect("an https address is accepted", checkOutboundTarget("webhook", "https://example.com/hook").ok);
  expect("Slack takes only Slack's own address", !checkOutboundTarget("slack", "https://example.com/services/x").ok);
  expect("and accepts it", checkOutboundTarget("slack", "https://hooks.slack.com/services/T0/B0/xyz").ok);
}

function world(claim: unknown[], options: { mayLeave?: boolean; responses?: Record<string, unknown> } = {}) {
  const { client, calls } = fakeClient({
    "select:outbound_endpoints": { data: [], error: null },
    "rpc:claim_outbound_deliveries": { data: claim, error: null },
    "rpc:may_leave_workspace": { data: options.mayLeave ?? true, error: null },
    "select:organizations": { data: { slug: "acme", name: "Acme" }, error: null },
    "select:opportunities": {
      data: { id: "opp1", priority: "hot", priority_reason: "Why", companies: { name: "Northwind", canonical_domain: "northwind.test" } },
      error: null,
    },
    ...options.responses,
  });
  setAdminClientForTests(client);
  const http: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    http.push(String(url));
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  return {
    calls,
    http,
    restore: () => {
      globalThis.fetch = original;
      setOutboundPostForTests(null);
      setAdminClientForTests(null);
    },
    ctx: {
      scope: new OrgScope(ORG_A, client),
      payload: {},
      job: { id: "job-1", org_id: null, job_name: "send_outbound" } as never,
      now,
    },
  };
}

const delivery = (target: string, extra: Record<string, unknown> = {}) => ({
  id: "d1",
  org_id: ORG_A,
  kind: "webhook",
  event: "opportunity.hot",
  opportunity_id: "opp1",
  dedupe_key: "hot:opp1:2026-12-21",
  attempts: 1,
  target_enc: encryptSecret(target),
  secret_enc: encryptSecret("whsec_test"),
  ...extra,
});

const finished = (calls: ReturnType<typeof world>["calls"]) =>
  calls.filter((c) => c.verb === "rpc" && c.table === "finish_outbound_delivery").map((c) => c.payload as Record<string, unknown>);

process.env.NEXT_PUBLIC_SITE_URL ??= "https://app.test";

console.log("\nsend_outbound — never inside a private network");
{
  const w = world([delivery("https://127.0.0.1/hook?token=secret-in-url")]);
  try {
    const out = await sendOutbound(w.ctx);
    expect("the run succeeds", out.ok, out);
    const [f] = finished(w.calls);
    expectEqual("the delivery is reported as failed", f?.p_ok, false);
    expect("because it points inside a private network", String(f?.p_error).includes("private network"), f?.p_error);
    expect("without repeating the address, which is the secret", !String(f?.p_error).includes("secret-in-url"), f?.p_error);
  } finally {
    w.restore();
  }
}

console.log("\nsend_outbound — moved somewhere private since it was queued");
{
  const w = world([delivery("https://93.184.215.14/hook")], { mayLeave: false });
  try {
    await sendOutbound(w.ctx);
    const [f] = finished(w.calls);
    expectEqual("nothing is said, and it is not counted against the address", f?.p_ok, true);
    expect("no opportunity is read", !w.calls.some((c) => c.table === "opportunities"));
  } finally {
    w.restore();
  }
}

console.log("\nsend_outbound — an address that cannot be read");
{
  const w = world([delivery("https://93.184.215.14/hook", { target_enc: "v1.garbage" })]);
  try {
    await sendOutbound(w.ctx);
    const [f] = finished(w.calls);
    expectEqual("fails with a sentence to act on", f?.p_error, "The saved address could not be read. Save it again.");
  } finally {
    w.restore();
  }
}

console.log("\nsend_outbound — a database that did not answer is not a delivery");
{
  const w = world([delivery("https://93.184.215.14/hook")], {
    responses: { "select:opportunities": { data: null, error: { message: "connection reset" } } },
  });
  try {
    await sendOutbound(w.ctx);
    const [f] = finished(w.calls);
    expectEqual("the alert is kept for another try, not marked delivered", f?.p_ok, false);
    expect("and says what happened, not the database's own words", String(f?.p_error).includes("will try again") && !String(f?.p_error).includes("reset"), f?.p_error);
  } finally {
    w.restore();
  }
}

console.log("\nsend_outbound — one address that hangs holds up nobody else");
{
  const hanging = "https://93.184.215.14/hangs";
  const rows = [
    delivery(hanging, { id: "a1" }),
    delivery(hanging, { id: "a2" }),
    delivery(hanging, { id: "a3" }),
    delivery("https://93.184.215.15/answers", { id: "b1", org_id: ORG_B }),
  ];
  const w = world(rows);
  const asked: string[] = [];
  setOutboundPostForTests((async (url: URL) => {
    asked.push(url.pathname);
    if (url.pathname === "/answers") return new Response(null, { status: 204 });
    await new Promise((r) => setTimeout(r, 60));
    throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
  }) as never);
  try {
    const out = await sendOutbound(w.ctx);
    const order = finished(w.calls).map((f) => f.p_id);
    expectEqual("the other workspace hears first, though it was queued last", order[0], "b1");
    expectEqual("the silent address is asked once in a run, not once an alert", asked.filter((p) => p === "/hangs").length, 1);
    expectEqual("and each of its alerts is still reported, so each is retried", order.slice(1), ["a1", "a2", "a3"]);
    expectEqual("with the tally to match", out.ok ? [(out.result as { delivered: number }).delivered, (out.result as { failed: number }).failed] : out, [1, 3]);
  } finally {
    w.restore();
  }
}

console.log("\nSend a test — answers now, with no queue and no company");
{
  const posts: { url: string; body: string; headers: Record<string, string> }[] = [];
  let status = 200;
  setOutboundPostForTests((async (url: URL, init: { body: string; headers: Record<string, string> }) => {
    posts.push({ url: String(url), body: init.body, headers: init.headers });
    return new Response(null, { status });
  }) as never);
  const hook = { kind: "webhook" as const, target_enc: encryptSecret("https://93.184.215.14/hook"), secret_enc: encryptSecret("whsec_test") };
  try {
    const sent = await sendOutboundTest(hook, "Acme <Ltd>", "https://app.test/acme/dashboard", now);
    expect("an address that accepts it is reported as working", sent.ok, sent);
    expectEqual("the event says it is a test", [JSON.parse(posts[0]!.body).event, posts[0]!.headers["x-huntloop-event"]], ["test", "test"]);
    expectEqual("signed as a real one is, so the receiver can check its code", posts[0]!.headers["x-huntloop-signature"], signature("whsec_test", posts[0]!.body, now));

    status = 410;
    const gone = await sendOutboundTest(hook, "Acme", "https://app.test/acme/dashboard", now);
    expectEqual("one that refuses is reported with its answer", gone.ok ? null : gone.error, "93.184.215.14 answered 410.");

    const inside = await sendOutboundTest({ ...hook, target_enc: encryptSecret("https://10.0.0.5/hook") }, "Acme", "https://app.test/", now);
    expect("a private address is refused here too", !inside.ok && inside.error.includes("private network"), inside);
    expectEqual("and nothing is posted to it", posts.length, 2);
    expect("the workspace's name cannot write Slack markup", slackBody({ event: "test", workspace: "Acme <Ltd>", url: "https://app.test/" }).includes("Acme &lt;Ltd&gt;"));
  } finally {
    setOutboundPostForTests(null);
  }
}
