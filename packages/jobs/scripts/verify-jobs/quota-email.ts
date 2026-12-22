/** send_notifications — the usage-limit notices go out by email once (ML-38, 0076). */
import { setAdminClientForTests } from "../../src/scope.ts";
import { sendNotifications } from "../../src/handlers/send-notifications.ts";
import { quotaEmail } from "../../src/email/templates.ts";
import { expect, expectEqual, fakeClient, ORG_A, ORG_B } from "./harness.ts";

console.log("\nsend_notifications — usage-limit notices by email (ML-38)");
{
  const U1 = "38383838-0038-0038-0038-000000000001"; // admin of A
  const U2 = "38383838-0038-0038-0038-000000000002"; // admin of B, muted "system"
  const U3 = "38383838-0038-0038-0038-000000000003"; // no longer an admin of A
  const saved = { k: process.env.RESEND_API_KEY, f: process.env.EMAIL_FROM, s: process.env.NEXT_PUBLIC_SITE_URL };
  const savedFetch = globalThis.fetch;
  const now = new Date("2026-12-01T09:00:00Z");
  const job = (id: string) => ({ scope: null as never, payload: {}, job: { id, org_id: null, job_name: "send_notifications" } as never, now });
  const quotaRows = [
    { id: "q1", org_id: ORG_A, user_id: U1, kind: "quota_reached", title: "Model runs: this month's limit is reached", body: "100 of 100 this month", href: "/acme/settings#usage", organizations: { name: "Acme", deleted_at: null } },
    { id: "q2", org_id: ORG_B, user_id: U2, kind: "quota_warning", title: "Emails sent: four fifths of this month's limit is used", body: "80 of 100 this month", href: "/nw/settings#usage", organizations: { name: "Northwind", deleted_at: null } },
    { id: "q3", org_id: ORG_A, user_id: U3, kind: "quota_warning", title: "Enrichments: four fifths of this month's limit is used", body: "40 of 50 this month", href: "/acme/settings#usage", organizations: { name: "Acme", deleted_at: null } },
  ];
  const client = () =>
    fakeClient({
      "select:join_requests": { data: [], error: null },
      "select:notifications": { data: quotaRows, error: null },
      "select:profiles": { data: [{ id: U1, email: "one@a.test" }, { id: U2, email: "two@b.test" }, { id: U3, email: "three@a.test" }], error: null },
      "select:notification_preferences": { data: [{ org_id: ORG_B, user_id: U2, muted_categories: ["system"] }], error: null },
      "select:memberships": { data: [{ org_id: ORG_A, user_id: U1 }, { org_id: ORG_B, user_id: U2 }], error: null },
      "update:notifications": { data: null, error: null },
    });

  try {
    // No email provider: nothing read, nothing marked, so the week's notices go out once one is set.
    delete process.env.RESEND_API_KEY;
    const quiet = client();
    setAdminClientForTests(quiet.client);
    await sendNotifications(job("j-q0"));
    expect("without an email provider nothing is read or marked", !quiet.calls.some((c) => c.table === "notifications"));

    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Huntloop <hello@example.test>";
    process.env.NEXT_PUBLIC_SITE_URL = "https://app.example.test";
    const sent: Record<string, unknown>[] = [];
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response(JSON.stringify({ id: "em_q" }), { status: 200 });
    }) as typeof fetch;
    const live = client();
    setAdminClientForTests(live.client);
    const res = await sendNotifications(job("j-q1"));
    expectEqual("only the admin who has not muted it is emailed", sent.length, 1);
    const mail = sent[0] as { to?: string[]; subject?: string; html?: string } | undefined;
    expectEqual("to their own address", mail?.to, ["one@a.test"]);
    expect("with the feed's own words and the figure", String(mail?.subject).includes("this month's limit is reached") && String(mail?.html).includes("100 of 100 this month"));
    expect("and an absolute link to usage", String(mail?.html).includes("https://app.example.test/acme/settings#usage"));
    expectEqual("the result counts it", res.ok ? (res.result as { quota?: number }).quota : null, 1);
    const marked = live.calls.filter((c) => c.verb === "update" && c.table === "notifications");
    expectEqual("every notice is marked handled, sent or skipped, so none is emailed twice", marked.length, 3);
    expect("the sweep reads only the two usage kinds, not yet emailed", live.calls.some((c) => c.table === "notifications" && c.verb === "select" && c.filters.some(([k, v]) => k === "in:kind" && JSON.stringify(v) === JSON.stringify(["quota_warning", "quota_reached"])) && c.filters.some(([k]) => k === "is:emailed_at")));

    /* A send the provider refused stays unmarked: marked, the notice was lost. */
    globalThis.fetch = (async () => new Response(JSON.stringify({ message: "down" }), { status: 500 })) as typeof fetch;
    const refused = client();
    setAdminClientForTests(refused.client);
    const again = await sendNotifications(job("j-q2"));
    expectEqual(
      "a notice whose email failed is left for the next run; the two skipped ones are done",
      refused.calls.filter((c) => c.verb === "update" && c.table === "notifications").length,
      2,
    );
    expectEqual("and the run says so", again.ok ? (again.result as { unsent?: number }).unsent : null, 1);

    const m = quotaEmail({ orgName: "<b>Acme</b>", title: "Model runs: limit", detail: null, url: "https://x.test/a/settings#usage" });
    expect("the template escapes the workspace name", !m.html.includes("<b>Acme</b>") && m.text.includes("<b>Acme</b>"));
  } finally {
    setAdminClientForTests(null);
    globalThis.fetch = savedFetch;
    for (const [k, v] of [["RESEND_API_KEY", saved.k], ["EMAIL_FROM", saved.f], ["NEXT_PUBLIC_SITE_URL", saved.s]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}
