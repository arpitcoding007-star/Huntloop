import { describe, expect, it } from "vitest";
import {
  byPriorityThenScore,
  dimensionsOf,
  hostOf,
  isUuid,
  latestScore,
  liveTriggers,
  mapDetail,
  mapEvidence,
  mapListRow,
  personaCoverage,
  scoreHistory,
  withAlsoFits,
  isStale,
  recommendedAction,
  statusLabel,
  type DetailQueryRow,
  type ListQueryRow,
  type OpportunityRow,
  type ScoreRow,
} from "./opportunity-map";

/**
 * The rules that stop the opportunity screens asserting things nobody
 * established.
 *
 * FEAT-02 shipped after being deliberately held back for a year, and the thing
 * that made it safe to ship was running the query — see the fifth pass in
 * audit/VERIFICATION.md (archived at the pre-cleanup tag). That was a one-off. These are the parts that can be
 * held still, so the next refactor has to break a named rule rather than a
 * generic assertion.
 *
 * Each case below names the rule it defends. Several would keep passing if the
 * code simply returned the happy path, which is exactly why they are here.
 */

const score = (over: Partial<ScoreRow> = {}): ScoreRow => ({
  score: 70,
  explanation: "Because.",
  confidence: "medium",
  computed_at: "2026-08-01T00:00:00Z",
  icp_fit: 80,
  problem_severity: 60,
  evidence_strength: 55,
  trigger_strength: 50,
  trigger_freshness: 45,
  buying_likelihood: 40,
  product_relevance: 35,
  decision_maker_accessibility: 30,
  ...over,
});

describe("dimensionsOf: §78, an unmeasured dimension is not a zero", () => {
  it("renders a NULL dimension as 'unknown', never as 0", () => {
    const dims = dimensionsOf(
      score({ buying_likelihood: null, decision_maker_accessibility: null }),
    );

    expect(dims.find((d) => d.label === "Buying likelihood")?.value).toBe("unknown");
    expect(
      dims.find((d) => d.label === "Decision-maker accessibility")?.value,
    ).toBe("unknown");
    // The distinction that matters: a 0 would assert "we measured this and it
    // is bad", which is a finding Huntloop did not make.
    expect(dims.map((d) => d.value)).not.toContain(0);
  });

  it("keeps a genuine 0 as 0", () => {
    // The mirror image, and the reason `?? "unknown"` is used rather than a
    // falsy check: a measured zero is a real finding and must survive.
    const dims = dimensionsOf(score({ trigger_freshness: 0 }));
    expect(dims.find((d) => d.label === "Trigger freshness")?.value).toBe(0);
  });

  it("renders every dimension as unknown when there is no score at all", () => {
    const dims = dimensionsOf(undefined);
    expect(dims).toHaveLength(8);
    expect(dims.every((d) => d.value === "unknown")).toBe(true);
  });
});

describe("personaCoverage: the buying group (ML-36)", () => {
  const person = (id: string, persona: string | null, points: { value: string; verification_status: string }[] = []) => ({
    id,
    first_name: id,
    last_name: null,
    title: null,
    is_decision_maker: false,
    linkedin_url: null,
    deleted_at: null,
    persona_id: persona,
    contact_points: points.map((p) => ({ kind: "email", confidence: null, deleted_at: null, ...p })),
  });
  const personas = [
    { id: "cto", name: "CTO" },
    { id: "sec", name: "Security lead" },
    { id: "ops", name: "Head of Ops" },
    { id: "fin", name: "Finance" },
  ];

  it("says, per persona, the best address among the people who match it", () => {
    const out = personaCoverage(personas, [
      person("Dana", "cto", [{ value: "dana@a.test", verification_status: "unverified" }]),
      person("Lee", "cto", [{ value: "lee@a.test", verification_status: "deliverable" }]),
      person("Kim", "sec", [{ value: "kim@a.test", verification_status: "unverified" }]),
      person("Ola", "ops", [{ value: "ola@a.test", verification_status: "risky" }]),
      person("Ann", null, [{ value: "ann@a.test", verification_status: "deliverable" }]),
    ]);
    expect(out.map((p) => [p.persona, p.state, p.people])).toEqual([
      ["CTO", "verified", ["Dana", "Lee"]],
      ["Security lead", "unverified", ["Kim"]],
      ["Head of Ops", "reached", ["Ola"]],
      ["Finance", "none", []],
    ]);
  });

  it("does not count a suppressed address as coverage", () => {
    const [cto] = personaCoverage(personas.slice(0, 1), [person("Lee", "cto", [{ value: "lee@a.test", verification_status: "deliverable" }])], [
      { kind: "email", value: "lee@a.test", source: "bounce" },
    ]);
    expect(cto!.state).toBe("reached");
  });

  it("is empty when the profile has no personas", () => {
    expect(personaCoverage([], [person("Lee", "cto")])).toEqual([]);
  });
});

describe("scoreHistory: how the score moved (ML-35)", () => {
  it("lists every scoring newest first, with the change and the dimensions that moved", () => {
    const h = scoreHistory([
      score({ computed_at: "2026-08-03T00:00:00Z", score: 82, trigger_strength: 80 }),
      score({ computed_at: "2026-08-01T00:00:00Z", score: 70 }),
    ]);
    expect(h).toEqual([
      { at: "2026-08-03T00:00:00Z", score: 82, change: 12, moved: ["Trigger strength 50 → 80"] },
      { at: "2026-08-01T00:00:00Z", score: 70, change: null, moved: [] },
    ]);
  });

  it("reads a dimension that became unmeasured as unknown, not as a drop to zero", () => {
    const [latest] = scoreHistory([score({ computed_at: "2026-08-01T00:00:00Z" }), score({ computed_at: "2026-08-02T00:00:00Z", icp_fit: null })]);
    expect(latest!.moved).toEqual(["ICP fit 80 → unknown"]);
    expect(latest!.change).toBe(0);
  });

  it("keeps the newest eight", () => {
    const many = Array.from({ length: 12 }, (_, i) => score({ computed_at: `2026-08-${String(i + 1).padStart(2, "0")}T00:00:00Z`, score: 50 + i }));
    const h = scoreHistory(many);
    expect(h).toHaveLength(8);
    expect(h[0]!.score).toBe(61);
  });

  it("is empty before the first scoring", () => {
    expect(scoreHistory([])).toEqual([]);
  });
});

describe("latestScore: §58 keeps history rather than clobbering", () => {
  it("picks the newest by computed_at, not the first returned", () => {
    const rows = [
      score({ score: 10, computed_at: "2026-01-01T00:00:00Z" }),
      score({ score: 99, computed_at: "2026-08-01T00:00:00Z" }),
      score({ score: 50, computed_at: "2026-04-01T00:00:00Z" }),
    ];
    expect(latestScore(rows)?.score).toBe(99);
  });

  it("does not reorder its argument", () => {
    const rows = [
      score({ score: 10, computed_at: "2026-01-01T00:00:00Z" }),
      score({ score: 99, computed_at: "2026-08-01T00:00:00Z" }),
    ];
    latestScore(rows);
    expect(rows[0]?.score).toBe(10);
  });

  it("returns undefined for an unscored opportunity", () => {
    expect(latestScore([])).toBeUndefined();
  });
});

describe("liveTriggers: soft deletes under an embedded select", () => {
  const t = (type: string, date: string, deleted: string | null = null) => ({
    trigger_type: type,
    event_date: date,
    strength: null,
    deleted_at: deleted,
  });

  it("drops soft-deleted rows", () => {
    // These arrive nested under `companies`, where the statement's own
    // `deleted_at is null` does not reach them.
    const out = liveTriggers([
      t("Funding", "2026-08-01T00:00:00Z"),
      t("Deleted", "2026-08-09T00:00:00Z", "2026-08-10T00:00:00Z"),
    ]);
    expect(out.map((x) => x.trigger_type)).toEqual(["Funding"]);
  });

  it("orders newest first, so [0] is the why-now", () => {
    const out = liveTriggers([
      t("Older", "2026-01-01T00:00:00Z"),
      t("Newest", "2026-08-01T00:00:00Z"),
      t("Middle", "2026-04-01T00:00:00Z"),
    ]);
    expect(out.map((x) => x.trigger_type)).toEqual(["Newest", "Middle", "Older"]);
  });
});

describe("isUuid: a URL segment meets a uuid column", () => {
  it("accepts a real uuid", () => {
    expect(isUuid("b08fc3ca-83d8-4d99-afc8-c2fd949d81fe")).toBe(true);
    expect(isUuid("B08FC3CA-83D8-4D99-AFC8-C2FD949D81FE")).toBe(true);
  });

  it("rejects the fixture slugs this app served for months", () => {
    // Without this the comparison reaches Postgres and raises 22P02, which is
    // a 500 on a route where a 404 belongs.
    expect(isUuid("alphio-ai")).toBe(false);
    expect(isUuid("northwind-logistics")).toBe(false);
  });

  it("rejects near-misses rather than passing them to the database", () => {
    expect(isUuid("")).toBe(false);
    expect(isUuid("b08fc3ca83d84d99afc8c2fd949d81fe")).toBe(false);
    expect(isUuid("b08fc3ca-83d8-4d99-afc8-c2fd949d81fe-extra")).toBe(false);
    expect(isUuid("../../etc/passwd")).toBe(false);
  });
});

describe("statusLabel", () => {
  it("labels every value of the opportunity_status enum", () => {
    const enumValues = [
      "discovered", "researching", "qualified", "assigned", "contacted",
      "replied", "meeting", "proposal", "won", "lost", "archived",
    ];
    for (const value of enumValues) {
      expect(statusLabel(value), value).not.toBe(value);
    }
  });

  it("passes an unmapped value through rather than inventing one", () => {
    // If the enum grows and this map does not, the badge shows the raw value —
    // visibly wrong, which is the point. Silently title-casing would hide it.
    expect(statusLabel("negotiating")).toBe("negotiating");
  });
});

describe("recommendedAction: derived from what is on the page", () => {
  it("does not recommend contacting a watch-listed company", () => {
    expect(recommendedAction("watch", true)).toMatch(/monitoring/i);
    expect(recommendedAction("watch", false)).toMatch(/monitoring/i);
  });

  it("recommends finding a buyer before outreach when none is identified", () => {
    expect(recommendedAction("hot", false)).toMatch(/decision maker/i);
    expect(recommendedAction("warm", false)).toMatch(/decision maker/i);
  });

  it("recommends reaching out only for hot, with a buyer", () => {
    expect(recommendedAction("hot", true)).toMatch(/reach out/i);
    expect(recommendedAction("warm", true)).not.toMatch(/reach out/i);
  });

  it("says nothing to do for ignore", () => {
    expect(recommendedAction("ignore", true)).toMatch(/no action/i);
  });
});

describe("byPriorityThenScore: the verdict orders the list, not the score", () => {
  it("puts a low-scoring hot above a high-scoring warm", () => {
    // §78: a strong trigger must not lift a poor-fit company. If this ever
    // sorts by score first, that rule is gone from the primary screen.
    const rows = [
      { priority: "warm", score: 99 },
      { priority: "hot", score: 51 },
      { priority: "watch", score: 100 },
    ] as OpportunityRow[];

    expect([...rows].sort(byPriorityThenScore).map((r) => r.priority)).toEqual([
      "hot",
      "warm",
      "watch",
    ]);
  });

  it("breaks ties within a priority by score, descending", () => {
    const rows = [
      { priority: "hot", score: 60 },
      { priority: "hot", score: 90 },
    ] as OpportunityRow[];
    expect([...rows].sort(byPriorityThenScore).map((r) => r.score)).toEqual([90, 60]);
  });
});

describe("hostOf", () => {
  it("derives a readable source label from the stored URL", () => {
    expect(hostOf("https://techcrunch.com/2026/08/08/alphio")).toBe("techcrunch.com");
    expect(hostOf("https://www.example.com/x")).toBe("example.com");
  });

  it("returns undefined rather than throwing on an unparseable URL", () => {
    expect(hostOf("not a url")).toBeUndefined();
  });
});

describe("mapEvidence", () => {
  it("carries an unknown claim through with no confidence", () => {
    // The database CHECK forbids a confidence on an `unknown` — "high
    // confidence that we don't know" is a category error — and the mapping
    // must not reintroduce one.
    const [item] = mapEvidence([
      {
        claim: "Whether budget is allocated.",
        kind: "unknown",
        confidence: null,
        source_url: null,
        excerpt: null,
        event_date: null,
        observed_at: "2026-08-09T00:00:00Z",
      },
    ]);

    expect(item?.kind).toBe("unknown");
    expect(item?.confidence).toBeUndefined();
    expect(item?.sourceUrl).toBeUndefined();
  });

  it("labels a fact with the host of its source", () => {
    const [item] = mapEvidence([
      {
        claim: "Raised $12M.",
        kind: "fact",
        confidence: "high",
        source_url: "https://techcrunch.com/x",
        excerpt: "…",
        event_date: "2026-08-08T00:00:00Z",
        observed_at: "2026-08-09T00:00:00Z",
      },
    ]);

    expect(item?.source).toBe("techcrunch.com");
    expect(item?.sourceUrl).toBe("https://techcrunch.com/x");
  });

  it("counts sightings only when more than one source reported the claim", () => {
    const base = {
      claim: "Raised $12M.",
      kind: "fact" as const,
      confidence: "high" as const,
      source_url: "https://techcrunch.com/x",
      excerpt: null,
      event_date: null,
      observed_at: null,
    };
    const [three, one, none] = mapEvidence([
      { ...base, evidence_citations: [{ count: 3 }] },
      { ...base, evidence_citations: [{ count: 1 }] },
      base,
    ]);
    expect(three?.sightings).toBe(3);
    expect(one?.sightings).toBeUndefined();
    expect(none?.sightings).toBeUndefined();
  });

  it("counts distinct sources, not distinct URLs (PANEL-207)", () => {
    const base = {
      claim: "Raised $12M.",
      kind: "fact" as const,
      confidence: "high" as const,
      source_url: "https://techcrunch.com/x",
      excerpt: null,
      event_date: null,
      observed_at: null,
    };
    const [sameFeed, sameHost, two] = mapEvidence([
      {
        ...base,
        evidence_citations: [
          { source_id: "feed-1", source_url: "https://news.example.com/summary" },
          { source_id: "feed-1", source_url: "https://news.example.com/full-article" },
        ],
      },
      {
        ...base,
        evidence_citations: [
          { source_id: null, source_url: "https://www.techcrunch.com/a" },
          { source_id: null, source_url: "https://techcrunch.com/b" },
        ],
      },
      {
        ...base,
        evidence_citations: [
          { source_id: "feed-1", source_url: "https://news.example.com/summary" },
          { source_id: null, source_url: "https://techcrunch.com/b" },
        ],
      },
    ]);
    expect(sameFeed?.sightings).toBeUndefined();
    expect(sameHost?.sightings).toBeUndefined();
    expect(two?.sightings).toBe(2);
  });
});

describe("mapListRow", () => {
  const row = (over: Partial<ListQueryRow> = {}): ListQueryRow => ({
    id: "b08fc3ca-83d8-4d99-afc8-c2fd949d81fe",
    priority: "hot",
    priority_reason: "Because.",
    status: "qualified",
    first_seen_at: "2026-08-09T00:00:00Z",
    companies: {
      name: "Alphio AI",
      canonical_domain: "alphio.ai",
      industry: "AI infrastructure",
      company_triggers: [],
    },
    opportunity_scores: [score()],
    ...over,
  });

  it("shows the newest live trigger as the why-now", () => {
    const mapped = mapListRow(
      row({
        companies: {
          name: "Alphio AI",
          canonical_domain: "alphio.ai",
          industry: "AI",
          company_triggers: [
            { trigger_type: "Hiring", event_date: "2026-07-30T00:00:00Z", deleted_at: null },
            { trigger_type: "Series A", event_date: "2026-08-08T00:00:00Z", deleted_at: null },
          ],
        },
      }),
      [],
    );

    expect(mapped.trigger).toBe("Series A");
    expect(mapped.triggerDate).toBe("2026-08-08T00:00:00Z");
  });

  it("says so when there is no trigger, and gives it no date", () => {
    // A blank cell would read as "nothing worth showing"; the honest answer is
    // that nothing has been seen. TRUST-005: the first-seen date used to stand
    // in, so discovery time was displayed as the age of a buying signal.
    const mapped = mapListRow(row(), []);
    expect(mapped.trigger).toBe("No trigger on file");
    expect(mapped.triggerDate).toBeNull();
  });

  it("does not claim a score for an unscored opportunity", () => {
    const mapped = mapListRow(row({ opportunity_scores: [] }), []);
    expect(mapped.score).toBeNull(); // TRUST-008: never a 0 it did not earn
    expect(mapped.scoreExplanation).toBe("Not scored yet.");
    expect(mapped.dimensions.every((d) => d.value === "unknown")).toBe(true);
  });
});

describe("mapDetail", () => {
  const detail = (over: Partial<DetailQueryRow> = {}): DetailQueryRow => ({
    id: "b08fc3ca-83d8-4d99-afc8-c2fd949d81fe",
    company_id: "c08fc3ca-83d8-4d99-afc8-c2fd949d81fe",
    priority: "hot",
    priority_reason: "Because.",
    status: "qualified",
    confidence: "medium",
    first_seen_at: "2026-08-09T00:00:00Z",
    owner_id: null,
    why_this_company: "They build agents.",
    identified_problem: null,
    potential_gap: null,
    why_now: "The round closed.",
    current_approach: null,
    potential_use_case: null,
    outreach_angle: "Lead with the blocker.",
    companies: {
      name: "Alphio AI",
      canonical_domain: "alphio.ai",
      industry: "AI infrastructure",
      region: "San Francisco, US",
      employee_count: 24,
      description: "Autonomous trading agents.",
      company_triggers: [],
      people: [],
    },
    opportunity_scores: [score()],
    ...over,
  });

  let personSeq = 0;
  const person = (over: Partial<DetailQueryRow["companies"]["people"][number]> = {}) => ({
    /* Distinct per call, because the buyer list is now keyed on it: two
       people sharing an id would silently collapse into one ranked row. */
    id: `p-${(personSeq += 1)}`,
    first_name: "Dana",
    last_name: "Okonkwo",
    title: "CTO",
    is_decision_maker: true,
    linkedin_url: null,
    deleted_at: null,
    contact_points: [],
    ...over,
  });

  describe("namedIn: the claim on file that names a buyer", () => {
    const rows = (claim: string, over: Partial<Parameters<typeof mapEvidence>[0][number]> = {}) =>
      mapEvidence([
        {
          claim,
          kind: "fact",
          confidence: "high",
          source_url: "https://www.alphio.ai/news",
          excerpt: null,
          event_date: "2026-08-08T00:00:00Z",
          observed_at: null,
          ...over,
        },
      ]);
    const named = (evidence: ReturnType<typeof mapEvidence>, people = [person()]) =>
      mapDetail(detail({ companies: { ...detail().companies, people } }), evidence, null).buyers.map((b) => [b.name, b.namedIn]);

    it("carries the claim, its kind and a link to its source", () => {
      expect(named(rows("Dana Okonkwo signed the filing."))).toEqual([
        [
          "Dana Okonkwo",
          {
            claim: "Dana Okonkwo signed the filing.",
            kind: "fact",
            inSourceText: false,
            source: "alphio.ai",
            sourceUrl: "https://www.alphio.ai/news",
            date: "2026-08-08T00:00:00.000Z",
          },
        ],
      ]);
    });

    it("is null when nothing on file names them", () => {
      expect(named(rows("The founder signed the filing."))).toEqual([["Dana Okonkwo", null]]);
    });

    it("gives it to one of two people who share a surname, and to neither on the surname alone", () => {
      const people = [person(), person({ first_name: "Marta" })];
      expect(named(rows("Marta Okonkwo signed the filing."), people).map(([n, e]) => [n, e !== null])).toEqual([
        ["Dana Okonkwo", false],
        ["Marta Okonkwo", true],
      ]);
      expect(named(rows("Okonkwo signed the filing."), people).every(([, e]) => e === null)).toBe(true);
    });

    it("keeps an inference an inference, and links only to a web address", () => {
      const [[, inference]] = named(rows("Dana Okonkwo likely owns this.", { kind: "inference", source_url: null })) as [[string, { kind: string; sourceUrl: string | null }]];
      expect([inference.kind, inference.sourceUrl]).toEqual(["inference", null]);
      const [[, odd]] = named(rows("Dana Okonkwo signed it.", { source_url: "javascript:alert(1)" })) as [[string, { sourceUrl: string | null }]];
      expect(odd.sourceUrl).toBeNull();
    });

    it("never cites a claim another source contradicts", () => {
      expect(named(rows("Dana Okonkwo is the CEO.", { contradicted: true }))).toEqual([["Dana Okonkwo", null]]);
    });
  });

  it("keeps an unestablished field null, so the page can say so", () => {
    // The alternative — storing or substituting "Not established" — turns the
    // absence of a finding into a claim in the database.
    const mapped = mapDetail(detail(), [], null);
    expect(mapped.identifiedProblem).toBeNull();
    expect(mapped.potentialGap).toBeNull();
    expect(mapped.currentApproach).toBeNull();
  });

  it("does not show an unverified address", () => {
    // §78, "do not fabricate contact details". A guess rendered as a mailto is
    // a guess that gets sent.
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          people: [
            person({
              contact_points: [
                {
                  kind: "email",
                  value: "guess@alphio.ai",
                  confidence: "low",
                  verification_status: "unverified",
                  deleted_at: null,
                },
              ],
            }),
          ],
        },
      }),
      [],
      null,
    );

    expect(mapped.buyers[0]?.email).toBeNull();
    expect(mapped.buyers[0]?.emailConfidence).toBeNull();
    // TRUST-004: shown as the unverified address it is, never as a link.
    expect(mapped.buyers[0]?.unverifiedEmail).toBe("guess@alphio.ai");
    expect(mapped.buyers[0]?.emailStatus).toBe("unverified");
  });

  it("never surfaces a provider placeholder or an undeliverable address", () => {
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          people: [
            person({
              contact_points: [
                { kind: "email", value: "email_not_unlocked@domain.com", confidence: null, verification_status: "provider_verified", deleted_at: null },
                { kind: "email", value: "gone@alphio.ai", confidence: null, verification_status: "undeliverable", deleted_at: null },
              ],
            }),
          ],
        },
      }),
      [],
      null,
    );

    expect(mapped.buyers[0]?.email).toBeNull();
    expect(mapped.buyers[0]?.unverifiedEmail).toBeNull();
  });

  const withEmails = (points: { value: string; verification_status: string }[]) =>
    detail({
      companies: {
        ...detail().companies,
        people: [person({ contact_points: points.map((p) => ({ kind: "email", confidence: null, deleted_at: null, ...p })) })],
      },
    });

  it("says why an address is not sent to: risky, undeliverable, withheld (ML-15)", () => {
    const risky = mapDetail(withEmails([{ value: "all@alphio.ai", verification_status: "risky" }]), [], null).buyers[0]!;
    expect(risky.skippedEmail?.value).toBe("all@alphio.ai");
    expect(risky.skippedEmail?.reason).toMatch(/accepts every address|known complainer/);

    const gone = mapDetail(withEmails([{ value: "gone@alphio.ai", verification_status: "undeliverable" }]), [], null).buyers[0]!;
    expect(gone.skippedEmail?.reason).toMatch(/does not exist/);

    const locked = mapDetail(withEmails([{ value: "email_not_unlocked@domain.com", verification_status: "provider_verified" }]), [], null).buyers[0]!;
    expect(locked.skippedEmail).toEqual({ value: "Address withheld", reason: expect.stringMatching(/withheld/) });
  });

  it("does not offer a verified address that bounced or opted out, and says which (ML-15)", () => {
    const row = withEmails([{ value: "Dana@Alphio.ai", verification_status: "deliverable" }]);
    const bounced = mapDetail(row, [], null, undefined, undefined, [{ kind: "email", value: "dana@alphio.ai", source: "bounce" }]).buyers[0]!;
    expect(bounced.email).toBeNull();
    expect(bounced.unverifiedEmail).toBeNull();
    expect(bounced.skippedEmail).toEqual({ value: "Dana@Alphio.ai", reason: expect.stringMatching(/bounced/) });

    const optedOut = mapDetail(row, [], null, undefined, undefined, [{ kind: "email", value: "dana@alphio.ai", source: "unsubscribe" }]).buyers[0]!;
    expect(optedOut.skippedEmail?.reason).toBe("They asked not to be emailed.");

    const domain = mapDetail(row, [], null, undefined, undefined, [{ kind: "domain", value: "alphio.ai", source: null }]).buyers[0]!;
    expect(domain.skippedEmail?.reason).toMatch(/domain is on the do-not-contact list/);
  });

  it("explains nothing when an address is usable, and prefers the usable one", () => {
    const ok = mapDetail(
      withEmails([
        { value: "gone@alphio.ai", verification_status: "undeliverable" },
        { value: "dana@alphio.ai", verification_status: "deliverable" },
      ]),
      [],
      null,
    ).buyers[0]!;
    expect(ok.email).toBe("dana@alphio.ai");
    expect(ok.skippedEmail).toBeNull();
  });

  it("shows a verified address with the confidence it was recorded at", () => {
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          people: [
            person({
              contact_points: [
                {
                  kind: "email",
                  value: "dana@alphio.ai",
                  confidence: "high",
                  verification_status: "deliverable",
                  deleted_at: null,
                },
              ],
            }),
          ],
        },
      }),
      [],
      null,
    );

    expect(mapped.buyers[0]?.email).toBe("dana@alphio.ai");
    expect(mapped.buyers[0]?.emailStatus).toBe("verified");
    expect(mapped.buyers[0]?.emailConfidence).toBe("high");
  });

  it("drops soft-deleted people and their contact points", () => {
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          people: [
            person({ first_name: "Gone", deleted_at: "2026-08-10T00:00:00Z" }),
            person({ first_name: "Here" }),
          ],
        },
      }),
      [],
      null,
    );

    expect(mapped.buyers.map((b) => b.name)).toEqual(["Here Okonkwo"]);
  });

  it("puts decision makers first", () => {
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          people: [
            person({ first_name: "Marta", is_decision_maker: false }),
            person({ first_name: "Dana", is_decision_maker: true }),
          ],
        },
      }),
      [],
      null,
    );

    expect(mapped.buyers[0]?.name).toBe("Dana Okonkwo");
  });

  it("ranks by the score the ranker produced, not by the decision-maker flag", () => {
    // `0016`'s whole argument: a boolean cannot rank two people who are both
    // true, and cannot say why either is there. The flag now only breaks ties.
    const flagged = person({ first_name: "Marta", is_decision_maker: true });
    const scored = person({ first_name: "Dana", is_decision_maker: false });

    const mapped = mapDetail(
      detail({ companies: { ...detail().companies, people: [flagged, scored] } }),
      [],
      null,
      new Map([[scored.id, { score: 88, explanation: "Owns the budget line this touches." }]]),
    );

    expect(mapped.buyers[0]?.name).toBe("Dana Okonkwo");
    expect(mapped.buyers[0]?.fitScore).toBe(88);
    expect(mapped.buyers[0]?.fitReason).toBe("Owns the budget line this touches.");
  });

  it("sorts an unranked person last rather than treating them as a zero", () => {
    // The two are different facts: zero means the ranker looked and found
    // nobody worth contacting, null means it has not run. A null rendered as
    // 0 would also sort a real low score above an unknown one, which reverses
    // the honest order.
    const unranked = person({ first_name: "Marta" });
    const low = person({ first_name: "Dana" });

    const mapped = mapDetail(
      detail({ companies: { ...detail().companies, people: [unranked, low] } }),
      [],
      null,
      new Map([[low.id, { score: 4, explanation: null }]]),
    );

    expect(mapped.buyers.map((b) => b.name)).toEqual(["Dana Okonkwo", "Marta Okonkwo"]);
    expect(mapped.buyers[1]?.fitScore).toBeNull();
  });

  it("falls back to the old ordering when nothing has been ranked", () => {
    // A company whose contacts arrived before the ranker ran is the common
    // case on day one, and it must not lose the ordering it already had.
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          people: [
            person({ first_name: "Marta", is_decision_maker: false }),
            person({ first_name: "Dana", is_decision_maker: true }),
          ],
        },
      }),
      [],
      null,
      new Map(),
    );

    expect(mapped.buyers[0]?.name).toBe("Dana Okonkwo");
    expect(mapped.buyers.every((b) => b.fitScore === null)).toBe(true);
  });

  it("names no colleague. An owner is 'You' or nobody in particular", () => {
    // Resolving another member's name means reading auth.users, which the
    // tenant client cannot do and should not: it would expose an org's user
    // directory to every member.
    expect(mapDetail(detail({ owner_id: "u1" }), [], "u1").owner).toBe("You");
    expect(mapDetail(detail({ owner_id: "u1" }), [], "u2").owner).toBe(
      "another member",
    );
    expect(mapDetail(detail({ owner_id: null }), [], "u1").owner).toBeNull();
  });

  it("recommends finding a buyer when the company has none", () => {
    expect(mapDetail(detail(), [], null).recommendedAction).toMatch(
      /decision maker/i,
    );
  });

  it("falls back honestly when a company row is sparse", () => {
    const mapped = mapDetail(
      detail({
        companies: {
          ...detail().companies,
          industry: null,
          region: null,
          employee_count: null,
          description: null,
        },
      }),
      [],
      null,
    );

    expect(mapped.industry).toBe("Industry unknown");
    expect(mapped.location).toBe("Location unknown");
    expect(mapped.employees).toBe("–");
    // Null, not a placeholder string: the page renders its own "not
    // established" and marks the section UNKNOWN.
    expect(mapped.whatTheyDo).toBeNull();
  });
});

describe("TRUST-005 and FLOW-001: a trigger is timely only when it is recent", () => {
  it("never calls a missing trigger recent", () => {
    expect(recommendedAction("hot", true, null)).not.toMatch(/recent|fresh/i);
  });
  it("calls a trigger recent inside the 90-day window only", () => {
    expect(recommendedAction("hot", true, 10)).toMatch(/recent/i);
    expect(recommendedAction("hot", true, 400)).not.toMatch(/recent|fresh/i);
  });
});

describe("list rows and products (P5)", () => {
  const base: ListQueryRow = {
    id: "b08fc3ca-83d8-4d99-afc8-c2fd949d81fe",
    company_id: "c1",
    priority: "hot",
    priority_reason: "Because.",
    status: "qualified",
    first_seen_at: "2026-08-09T00:00:00Z",
    companies: { name: "Alphio AI", canonical_domain: "alphio.ai", industry: null, company_triggers: [] },
    opportunity_scores: [],
  };
  const ledger = { name: "Fintech", products: { id: "p1", name: "Ledger", deleted_at: null } };

  it("reads the product through the profile, and ignores a removed one", () => {
    const live = mapListRow({ ...base, icps: ledger }, []);
    expect(live.product).toEqual({ id: "p1", name: "Ledger" });
    expect(live.profile).toBe("Fintech");

    const removed = mapListRow(
      { ...base, icps: [{ name: "Fintech", products: [{ id: "p1", name: "Ledger", deleted_at: "2026-09-01" }] }] },
      [],
    );
    expect(removed.product).toBeNull();
    expect(removed.profile).toBe("Fintech");
    expect(mapListRow(base, []).product).toBeNull();
  });

  it("offers the same company's other opportunities as also-fits", () => {
    const a = mapListRow({ ...base, id: "a", icps: ledger }, []);
    const b = mapListRow({ ...base, id: "b", priority: "warm", icps: { name: "Retail", products: null } }, []);
    const c = mapListRow({ ...base, id: "c", company_id: "c2" }, []);
    const [ra, rb, rc] = withAlsoFits([a, b, c]);
    expect(ra!.alsoFits).toEqual([{ id: "b", label: "Retail", priority: "warm" }]);
    expect(rb!.alsoFits).toEqual([{ id: "a", label: "Ledger", priority: "hot" }]);
    expect(rc!.alsoFits).toEqual([]);
  });
});

describe("isStale", () => {
  const now = new Date("2026-10-07T00:00:00Z");
  const row = { stage: "qualified", firstSeenAt: "2026-07-01T00:00:00Z", triggerDate: null as string | null };

  it("is stale when found long ago, never contacted, with no recent trigger", () => {
    expect(isStale(row, now)).toBe(true);
    expect(isStale({ ...row, triggerDate: "2026-05-01" }, now)).toBe(true);
  });

  it("is not stale when recent, freshly triggered, or already in a conversation", () => {
    expect(isStale({ ...row, firstSeenAt: "2026-09-01T00:00:00Z" }, now)).toBe(false);
    expect(isStale({ ...row, triggerDate: "2026-09-20" }, now)).toBe(false);
    expect(isStale({ ...row, stage: "contacted" }, now)).toBe(false);
    expect(isStale({ ...row, stage: "archived" }, now)).toBe(false);
    expect(isStale({ ...row, firstSeenAt: null }, now)).toBe(false);
  });
});
