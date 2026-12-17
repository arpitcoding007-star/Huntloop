/**
 * The 100-company test's arithmetic: no network, no model. Runs in `npm test`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blindOrder,
  csvCell,
  margin,
  measure,
  newestCitedDate,
  normalizeDomain,
  parseCompanies,
  parseCsv,
  SHEET_HEADER,
  sheetRows,
  withinWindow,
  type Evidence,
  type Judged,
} from "./reason-test.ts";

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
