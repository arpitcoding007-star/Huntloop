/**
 * The 100-company test's arithmetic: no network, no model. Runs in `npm test`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blindOrder,
  Budget,
  csvCell,
  margin,
  measure,
  newestCitedDate,
  normalizeDomain,
  parseCompanies,
  parseCsv,
  pool,
  SHEET_HEADER,
  sheetRows,
  withinWindow,
  worthRetrying,
  type Evidence,
  type Judged,
} from "./reason-test.ts";
import { dateInText, isPostListing, isPostUrl, publishedDate, sitemapPosts, takeTurns } from "../packages/jobs/src/web/posts.ts";

test("companies: header, comments, duplicates and URLs", () => {
  const list = parseCompanies("domain,seller\n# a note\nhttps://www.Acme.com/about,alpha\nacme.com,beta\nglobex.io\nnot-a-domain\n");
  assert.deepEqual(list, [
    { domain: "acme.com", seller: "alpha" },
    { domain: "globex.io", seller: "default" },
  ]);
  assert.equal(normalizeDomain(" HTTP://www.x.co.uk/?q=1 "), "x.co.uk");
});

test("the 30-day window", () => {
  const now = new Date("2026-12-17T00:00:00Z");
  assert.equal(withinWindow("2026-12-01", now), true);
  assert.equal(withinWindow("2026-11-10", now), false);
  assert.equal(withinWindow("2027-02-01", now), false, "a date in the future is not evidence");
  assert.equal(withinWindow(null, now), false);
  assert.equal(withinWindow("soon", now), false);
});

test("blind order is repeatable and not the input order for every seed", () => {
  const items = ["haiku", "sonnet", "opus"];
  assert.deepEqual(blindOrder(items, "acme.com"), blindOrder(items, "acme.com"));
  const orders = new Set(["a.com", "b.com", "c.com", "d.com", "e.com", "f.com"].map((s) => blindOrder(items, s).join()));
  assert.ok(orders.size > 1);
});

test("CSV survives commas, quotes and line breaks both ways", () => {
  const rows = [["a,b", 'say "hi"', "one\ntwo"], ["", "x", "y"]];
  const text = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  assert.deepEqual(parseCsv(text), [["a,b", 'say "hi"', "one\ntwo"], ["", "x", "y"]]);
});

const evidence: Evidence = {
  domain: "acme.com",
  seller: "alpha",
  readAt: "2026-12-17T00:00:00Z",
  pages: [],
  observed: [
    { claim: "Posted a job opening: Head of Sales", kind: "fact", confidence: "high", sourceUrl: "https://jobs.example/1", excerpt: null, eventDate: "2026-12-05" },
    { claim: "Posted a job opening: Engineer", kind: "fact", confidence: "high", sourceUrl: "https://jobs.example/2", excerpt: null, eventDate: "2026-10-01" },
  ],
  notes: [],
};

function judged(hasReason: boolean, basedOn: string[]): Judged {
  return {
    model: "m",
    costCents: 1,
    error: null,
    qualification: {
      url: "https://acme.com",
      canonicalDomain: "acme.com",
      companyName: "Acme",
      priority: "warm",
      priorityReason: "",
      score: 60,
      scoreConfidence: "medium",
      explanation: "",
      dimensions: [],
      summary: "",
      recommendation: "",
      evidence: [
        { claim: "Acme is hiring a Head of Sales", kind: "fact", confidence: "high", sourceUrl: "https://jobs.example/1", excerpt: null },
        { claim: "Acme sells to retailers", kind: "inference", confidence: "medium", sourceUrl: "https://acme.com", excerpt: null },
      ],
      brief: { identifiedProblem: null, currentApproach: null, potentialGap: null, potentialUseCase: null },
    },
    whyNow: { hasReason, reason: "r", urgency: hasReason ? "this_month" : null, confidence: "medium", basedOn },
  };
}

test("a reason is dated by the observation it cites, matched by claim or source", () => {
  assert.equal(newestCitedDate(evidence, judged(true, ["Acme is hiring a Head of Sales"])), "2026-12-05");
  assert.equal(newestCitedDate(evidence, judged(true, ["Acme sells to retailers"])), null);
  assert.equal(newestCitedDate(evidence, judged(false, [])), null);
});

/** One cited claim, resting on one dated post. */
function datedBy(claim: string, postDate = "2026-12-15T09:00:00.000Z", sourceUrl = "https://acme.com/blog/licence/") {
  const e: Evidence = {
    ...evidence,
    observed: [{ claim: 'The company published "Licence" on its own site', kind: "fact", confidence: "high", sourceUrl: "https://www.acme.com/blog/licence", excerpt: "Licence", eventDate: postDate }],
  };
  const j = judged(true, [claim]);
  j.qualification!.evidence = [{ claim, kind: "fact", confidence: "high", sourceUrl, excerpt: null }];
  return newestCitedDate(e, j);
}

test("a reason from the company's own post is dated by the post, whatever the address looks like", () => {
  assert.equal(datedBy("Acme won a payments licence"), "2026-12-15T09:00:00.000Z");
  assert.equal(datedBy("Acme won a payments licence", undefined, "https://acme.com/about"), null);
});

test("a date in the claim beats the article's: an old event in a new post is old", () => {
  assert.equal(datedBy("Acme was granted a licence on 4 May 2026"), "2026-05-04");
  assert.equal(datedBy("Acme was granted a licence, in a post dated May 4, 2026"), "2026-05-04");
  assert.equal(datedBy("Acme bought a rival, in a post dated Nov 4, 2026"), "2026-11-04");
  assert.equal(datedBy("Acme was granted a licence in May 2026"), "2026-05-01");
  assert.equal(datedBy("Acme was granted a licence in December 2026"), "2026-12-15T09:00:00.000Z", "the post knows the day");
  assert.equal(datedBy("Acme will hold a licence by 31 March 2027"), "2026-12-15T09:00:00.000Z", "a plan is dated by when it was announced");
});

test("posts are told apart from listings, authors and ordinary pages", () => {
  for (const url of ["https://a.com/blog/raised-42m", "https://a.com/en/press/new-licence-won", "https://a.com/announcement/a-statement/"]) assert.equal(isPostUrl(url), true, url);
  for (const url of ["https://a.com/blog", "https://a.com/blog/author/jane-smith", "https://a.com/blog/category/company-news", "https://a.com/products/wallet-sdk", "nonsense"]) assert.equal(isPostUrl(url), false, url);
  assert.equal(isPostListing("https://a.com/resource/news/"), true);
  assert.equal(isPostListing("https://a.com/blog/raised-42m"), false);
  assert.equal(isPostListing("https://a.com/"), false);
});

test("dates in text: full dates only, the first one wins", () => {
  assert.equal(dateInText("Company News\nDecember 22, 2026\n20 min read"), "2026-12-22");
  assert.equal(dateInText("Dec. 5th, 2026 and later 9 January 2027"), "2026-12-05");
  assert.equal(dateInText("posted 3 Dec 2026"), "2026-12-03");
  assert.equal(dateInText("2026-12-16"), "2026-12-16");
  assert.equal(dateInText("in December 2026"), null);
  assert.equal(dateInText("12/05/2026"), null, "could be May or December");
  assert.equal(dateInText("February 31, 2026"), null);
});

test("a post's date: structured data, then tags, then the words by its title", () => {
  const page = { html: '<script type="application/ld+json">{"datePublished":"2026-12-16T10:00:00Z"}</script>', publishedAt: "2026-12-01T00:00:00.000Z", markdown: "December 2, 2026" };
  assert.equal(publishedDate(page), "2026-12-16T10:00:00.000Z");
  assert.equal(publishedDate({ ...page, html: null }), "2026-12-01T00:00:00.000Z");
  assert.equal(publishedDate({ html: null, publishedAt: null, markdown: "December 2, 2026" }), "2026-12-02");
  assert.equal(publishedDate({ html: null, publishedAt: null, markdown: "No date here" }), null);
});

test("a sitemap offers only recent posts, newest first", () => {
  const xml = "<urlset><url><loc>https://a.com/blog/older-post</loc><lastmod>2026-12-03</lastmod></url><url><loc>https://a.com/blog/newer-post</loc><lastmod>2026-12-10</lastmod></url><url><loc>https://a.com/blog/stale-post</loc><lastmod>2026-01-10</lastmod></url><url><loc>https://a.com/pricing</loc><lastmod>2026-12-10</lastmod></url><url><loc>https://a.com/blog/undated-post</loc></url></urlset>";
  assert.deepEqual(sitemapPosts(xml, new Date("2026-11-17T00:00:00Z"), new Date("2026-12-17T00:00:00Z")), ["https://a.com/blog/newer-post", "https://a.com/blog/older-post"]);
});

test("sources of posts take turns, so one long list can't crowd out the newest", () => {
  const sitemap = Array.from({ length: 20 }, (_, i) => `https://a.com/blog/restamped-${i}`);
  const open = takeTurns([["https://a.com/blog/newest-post"], ["https://a.com/es/blog/newest-post-es", "https://www.a.com/blog/newest-post/"], sitemap], 5);
  assert.equal(open.length, 5);
  assert.equal(open[0], "https://a.com/blog/newest-post");
  assert.equal(open.filter((u) => u.includes("newest-post")).length, 1, "the same post twice is read once, and translations wait");
});

test("the budget counts what is still running, so parallel answers can't pass the limit", () => {
  const b = new Budget(100, 30);
  assert.equal(b.hold(40), true);
  assert.equal(b.hold(40), false, "30 spent + 40 held + 40 is past 100");
  b.settle(40, 5);
  assert.equal(b.spent, 35);
  assert.equal(b.hold(60), true);
  assert.equal(b.hold(10), false);
});

test("the pool runs everything once and no more than its size together", async () => {
  let running = 0;
  let most = 0;
  const done: number[] = [];
  await pool([1, 2, 3, 4, 5], 2, async (n) => {
    most = Math.max(most, ++running);
    await new Promise((r) => setTimeout(r, 1));
    running--;
    done.push(n);
  });
  assert.deepEqual(done.sort(), [1, 2, 3, 4, 5]);
  assert.equal(most, 2);
});

test("sheet rows: facts numbered, inferences left out, judging columns empty", () => {
  const [row] = sheetRows(evidence, [{ label: "A", judged: judged(true, ["Acme is hiring a Head of Sales"]) }]);
  const get = (name: (typeof SHEET_HEADER)[number]) => row![SHEET_HEADER.indexOf(name)];
  assert.equal(row!.length, SHEET_HEADER.length);
  assert.equal(get("facts_stated"), "1");
  assert.match(get("facts")!, /^1\. Acme is hiring a Head of Sales — https:\/\/jobs\.example\/1$/);
  assert.equal(get("within_30_days"), "yes");
  assert.equal(get("would_act"), "");
  const failed = sheetRows(evidence, [{ label: "B", judged: { ...judged(false, []), qualification: null, whyNow: null, error: "boom" } }])[0]!;
  assert.equal(failed[SHEET_HEADER.indexOf("verdict")], "failed");
  assert.equal(failed.length, SHEET_HEADER.length);
  const half = sheetRows(evidence, [{ label: "C", judged: { ...judged(false, []), whyNow: null, error: "boom" } }])[0]!;
  assert.equal(half[SHEET_HEADER.indexOf("verdict")], "failed");
  assert.equal(half[SHEET_HEADER.indexOf("facts_stated")], "1", "facts stated before the reason failed are still judged");
});

test("only a call that never got through is asked again", () => {
  assert.equal(worthRetrying("429 rate_limit_error"), true);
  assert.equal(worthRetrying("Request timed out."), true);
  assert.equal(worthRetrying("explain_why_now: no reason was found, but evidence was cited for it."), false);
  assert.equal(worthRetrying(null), false);
  const [row] = sheetRows(evidence, [{ label: "A", judged: { ...judged(false, []), whyNow: null, error: "explain_why_now: no reason was found, but evidence was cited for it." } }]);
  assert.equal(row![SHEET_HEADER.indexOf("has_reason")], "no");
  assert.equal(row![SHEET_HEADER.indexOf("verdict")], "warm");
});

test("score: per model, unjudged rows apart, usable companies counted once", () => {
  const h = [...SHEET_HEADER];
  const row = (company: string, answer: string, hasReason: string, within: string, stated: string, wrong: string, act: string) => {
    const r = h.map(() => "");
    r[h.indexOf("company")] = company;
    r[h.indexOf("answer")] = answer;
    r[h.indexOf("has_reason")] = hasReason;
    r[h.indexOf("within_30_days")] = within;
    r[h.indexOf("facts_stated")] = stated;
    r[h.indexOf("facts_wrong")] = wrong;
    r[h.indexOf("would_act")] = act;
    return r;
  };
  const key = { "a.com": { A: "haiku", B: "sonnet" }, "b.com": { A: "sonnet", B: "haiku" } };
  const m = measure(
    [h, row("a.com", "A", "yes", "yes", "4", "1", "y"), row("a.com", "B", "yes", "yes", "3", "0", "Y"), row("b.com", "A", "yes", "no", "2", "", "n"), row("b.com", "B", "yes", "no", "2", "0", "")],
    key,
  );
  assert.deepEqual(m.perModel.haiku, { facts: 6, wrong: 1, reasons: 1, acted: 1, unjudged: 1 });
  assert.deepEqual(m.perModel.sonnet, { facts: 5, wrong: 0, reasons: 2, acted: 1, unjudged: 0 });
  assert.equal(m.companies, 2);
  assert.equal(m.usable, 1);
  assert.throws(() => measure([["company"], ["a.com"]], key), /missing a column/);
});

test("margin of error", () => {
  assert.ok(Math.abs(margin(0.6, 100) - 0.096) < 0.001);
  assert.equal(margin(0.5, 0), 1);
});
