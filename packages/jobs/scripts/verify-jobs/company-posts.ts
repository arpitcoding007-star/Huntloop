/** `read_company_posts`: what a company announced on its own site. No network, no model. */
import type { ExtractedSignal } from "@huntloop/ai";
import { FetchRefused, type FetchedPage } from "../../src/fetch.ts";
import { fetchCompanySignals, setBoardFetcherForTests } from "../../src/handlers/fetch-company-signals.ts";
import { ownSignals, postsDocument, readCompanyPosts, setPostReaderForTests, sinceOf } from "../../src/handlers/read-company-posts.ts";
import { OrgScope, setAdminClientForTests } from "../../src/scope.ts";
import { resetPacing } from "../../src/web/pace.ts";
import { readRecentPosts, urlKey, type CompanyPost, type RecentPostsOptions } from "../../src/web/posts.ts";
import { setWebFetcherForTests } from "../../src/web/read.ts";
import { clearRobotsCache } from "../../src/web/robots.ts";
import { expect, expectEqual, fakeClient, ORG_A } from "./harness.ts";

const NOW = new Date("2026-12-31T12:00:00Z");
const DAY = 86_400_000;
const post = (over: Partial<CompanyPost> = {}): CompanyPost => ({
  url: "https://acme.com/blog/custody-provider-replaced",
  title: "We are replacing our custody provider",
  publishedAt: "2026-12-18T09:00:00.000Z",
  text: "Acme is replacing its custody provider after a security review. The move starts in January.",
  ...over,
});
const signal = (over: Partial<ExtractedSignal> = {}): ExtractedSignal => ({
  eventType: "technology_adoption",
  description: "Acme is replacing its custody provider after a security review.",
  companyName: "Acme",
  companyDomain: null,
  eventDate: null,
  kind: "fact",
  confidence: "high",
  excerpt: "Acme is replacing its custody provider after a security review.",
  ...over,
});
const company = { domain: "acme.com", name: "Acme" };

console.log("\nread_company_posts — finding the posts");
{
  const page = (body: string) => ({ body });
  const article = (title: string, date: string | null) => page(`<html><head><title>${title}</title>${date ? `<meta property="article:published_time" content="${date}">` : ""}</head><body><article><h1>${title}</h1><p>${"Words about it. ".repeat(20)}</p></article></body></html>`);
  const old = Array.from({ length: 20 }, (_, i) => `/blog/old-favourite-${i}`);
  const web: Record<string, { body: string }> = {
    "https://acme.com/": page(`<title>Acme</title>${old.map((u) => `<a href="${u}">x</a>`).join("")}<a href="/blog">Blog</a>`),
    "https://acme.com/blog": page(`<title>Blog</title><a href="/blog/newest-announcement">a</a><a href="/blog/no-date-on-this">b</a><a href="/blog/author/jane-smith">c</a><a href="https://other.example/blog/not-their-post">d</a>`),
    "https://acme.com/blog/newest-announcement": article("Newest announcement", "2026-12-20T08:00:00Z"),
    "https://acme.com/blog/no-date-on-this": article("No date on this", null),
    ...Object.fromEntries(old.map((u) => [`https://acme.com${u}`, article(`Old ${u}`, "2025-01-01T00:00:00Z")])),
  };
  const asked: string[] = [];
  setWebFetcherForTests(async (url): Promise<FetchedPage> => {
    asked.push(url);
    const hit = web[url];
    if (!hit) throw new FetchRefused("404", false, 404);
    return { url, status: 200, contentType: "text/html", body: hit.body, truncated: false, bytes: new TextEncoder().encode(hit.body) } as FetchedPage;
  });
  resetPacing();
  clearRobotsCache();
  const since = new Date(NOW.getTime() - 30 * DAY);
  const found = await readRecentPosts("acme.com", { since, now: NOW });
  expectEqual("the newest post is found behind a homepage full of old ones", found.posts.map((p) => p.title), ["Newest announcement"]);
  expectEqual("a post with no date is counted, never kept", found.undated, 1);
  expect("author pages and other sites are not opened", !asked.some((u) => u.includes("author") || u.includes("other.example")));
  expect("robots.txt is asked first", asked[0] === "https://acme.com/robots.txt", asked[0]);

  const again = await readRecentPosts("acme.com", { since, now: NOW, known: new Set([urlKey("https://www.acme.com/blog/newest-announcement/")]) });
  expectEqual("a post already on file is not read again", again.posts.length, 0);
  expectEqual("no time left, nothing opened", (await readRecentPosts("acme.com", { since, now: NOW, budgetMs: 0 })).opened, 0);
  setWebFetcherForTests(null);
}

console.log("\nread_company_posts — which events are this company's, and when");
{
  const events = (s: ExtractedSignal[], posts = [post()]) => ownSignals(s, posts, company);
  expectEqual("an announcement with no date of its own is dated by its post", events([signal()])[0]?.signal.eventDate, "2026-12-18T09:00:00.000Z");
  expectEqual("an old event in a new post keeps its own date", events([signal({ eventDate: "2026-05-01T00:00:00.000Z" })])[0]?.signal.eventDate, "2026-05-01T00:00:00.000Z");
  expectEqual("a plan is dated by its announcement", events([signal({ eventDate: "2027-03-31T00:00:00.000Z" })])[0]?.signal.eventDate, "2026-12-18T09:00:00.000Z");
  expectEqual("an inference is not given a date it did not state", events([signal({ kind: "inference" })])[0]?.signal.eventDate, null);
  expectEqual("news about somebody else is dropped", events([signal({ companyName: "Globex", description: "Globex raised $5M." })]).length, 0);
  expectEqual("news somebody else made with them is kept", events([signal({ companyName: "Globex", description: "Globex and Acme signed a custody partnership." })]).length, 1);
  const two = [post(), post({ url: "https://acme.com/blog/hired-a-cfo", title: "Meet our CFO", text: "Today Acme welcomes Dana Lee as Chief Financial Officer.", publishedAt: "2026-12-10T00:00:00.000Z" })];
  expectEqual("each event cites the page its words are on", events([signal({ excerpt: "Today Acme welcomes Dana Lee as Chief Financial Officer." })], two)[0]?.post.url, "https://acme.com/blog/hired-a-cfo");
  expect("the document gives each post's date", postsDocument("acme.com", "Acme", two).text.includes("Published 2026-12-10 by Acme"));
}

console.log("\nread_company_posts — how far back it looks");
expectEqual("the first look covers thirty days", sinceOf(null, NOW).toISOString().slice(0, 10), "2026-12-01");
expectEqual("then from the last look, with two days to spare", sinceOf("2026-12-29T12:00:00Z", NOW).toISOString().slice(0, 10), "2026-12-27");
expectEqual("never more than thirty days", sinceOf("2026-01-01T00:00:00Z", NOW).toISOString().slice(0, 10), "2026-12-01");

console.log("\nread_company_posts — what is saved");
{
  const run = async (options: { onFile?: string[]; origin?: string; posts?: CompanyPost[] }) => {
    const { client, calls } = fakeClient({
      "select:companies": { data: { id: "co1", canonical_domain: "acme.com", name: "Acme", origin: options.origin ?? null }, error: null },
      "select:evidence": { data: (options.onFile ?? []).map((source_url) => ({ source_url })), error: null },
      "upsert:evidence": { data: { id: "ev1" }, error: null },
    });
    setAdminClientForTests(client);
    let asked: RecentPostsOptions | null = null;
    setPostReaderForTests(async (_domain, o) => {
      asked = o;
      return { posts: options.posts ?? [post()], opened: 1, undated: 0 };
    });
    const outcome = await readCompanyPosts({
      scope: new OrgScope(ORG_A, client),
      payload: { companyId: "co1" },
      job: { id: "j", org_id: ORG_A, job_name: "read_company_posts", attempts: 1, max_attempts: 3 } as never,
      now: NOW,
    });
    setPostReaderForTests(null);
    setAdminClientForTests(null);
    return { outcome, calls, asked: asked as RecentPostsOptions | null };
  };
  const key = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;

  const { outcome, calls } = await run({});
  const saved = (calls.find((c) => c.table === "evidence" && c.verb === "upsert")?.payload as Record<string, unknown>[] | undefined)?.[0];
  expect("with no model the job still succeeds", outcome.ok, outcome);
  expectEqual("and keeps the post as a dated, cited, first-party fact", [saved?.kind, saved?.event_date, saved?.source_url, saved?.reliability], ["fact", post().publishedAt, post().url, "first_party"]);
  expect("which claims only that it was published", String(saved?.claim).startsWith("Published “We are replacing"));
  expect("and is no trigger: nothing read what it says", !calls.some((c) => c.table === "company_triggers" || c.table === "source_events"));
  expect("the company is rescored", calls.some((c) => c.table === "job_executions" && (c.payload as { job_name?: string })?.job_name === "score_opportunity"));

  const seen = await run({ onFile: ["https://acme.com/blog/custody-provider-replaced"] });
  expect("posts on file are named to the reader, so none is read twice", seen.asked?.known?.has("acme.com/blog/custody-provider-replaced") === true);

  const none = await run({ posts: [] });
  expect("no new posts: nothing is written and nothing is rescored", none.outcome.ok && !none.calls.some((c) => c.verb !== "select"));

  const exchange = await run({ origin: "exchange" });
  expect("an Exchange company is refused before its site is read", exchange.asked === null && !exchange.calls.some((c) => c.table === "evidence"));
  if (key !== undefined) process.env.ANTHROPIC_API_KEY = key;
}

console.log("\nfetch_company_signals — asks for the company's own posts");
{
  const ask = async (last: string | null) => {
    const { client, calls } = fakeClient({
      "select:companies": { data: { id: "co1", canonical_domain: "acme.com", name: "Acme", last_signal_checked_at: last }, error: null },
      "select:external_ids": { data: [], error: null },
    });
    setAdminClientForTests(client);
    setBoardFetcherForTests(async () => ({ status: 404, body: "" }));
    await fetchCompanySignals({ scope: new OrgScope(ORG_A, client), payload: { companyId: "co1" }, job: { id: "j", org_id: ORG_A, job_name: "fetch_company_signals" } as never, now: NOW });
    setBoardFetcherForTests(null);
    setAdminClientForTests(null);
    return (calls.map((c) => c.payload as { job_name?: string; payload?: Record<string, unknown> }).find((p) => p?.job_name === "read_company_posts"))?.payload;
  };
  expectEqual("a company never checked gets the full first look", await ask(null), { companyId: "co1", since: null });
  expectEqual("so does one checked before posts were read", await ask("2026-12-30T00:00:00Z"), { companyId: "co1", since: null });
  expectEqual("later checks carry on from the last", await ask("2027-01-10T00:00:00Z"), { companyId: "co1", since: "2027-01-10T00:00:00Z" });
}
