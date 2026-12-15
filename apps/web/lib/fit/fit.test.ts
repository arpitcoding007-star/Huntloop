import { describe, expect, it } from "vitest";
import { DAILY_READS, depthFor, recommendDepth } from "@huntloop/db/depth";
import { byFit, fitCompany, fitSentence, type FitSubject } from "@huntloop/db/fit";
import { parseIcp } from "@huntloop/db/icp";
import { parseOrgProfile, serializeOrgProfile } from "@huntloop/db/org-profile";

const company = (c: Partial<FitSubject>): FitSubject => ({
  name: "Acme", domain: "acme.test", industry: null, country: null, region: null, employeeCount: null, description: null, businessModel: null, techStack: null, ...c,
});
const icp = (criteria: object, negative: object = {}) => parseIcp(criteria, negative);
const SEAFOOD = icp({ segments: ["Lobster suppliers"], industries: ["Seafood"], regions: ["Delhi, India"], sizes: ["11–50"] });

describe("fitCompany", () => {
  it("finds a supplier in a city from its listing alone, and says what matched", () => {
    const fit = fitCompany(company({ industry: "Seafood wholesale", country: "India", region: "Delhi", employeeCount: 25 }), SEAFOOD);
    expect(fit.band).toBe("likely");
    expect(fitSentence(fit)).toBe("Matches Seafood, in Delhi and 25 people.");
  });

  it("reads plurals and generic words the way a person would", () => {
    expect(fitCompany(company({ description: "Supplies lobsters to hotels" }), icp({ segments: ["Lobster suppliers"] })).band).toBe("likely");
    expect(fitCompany(company({ description: "A platform for hotels" }), icp({ segments: ["Payroll platforms"] })).band).toBe("possible");
  });

  it("never calls different words a conflict: the two may mean the same thing", () => {
    const fit = fitCompany(company({ industry: "Agent orchestration" }), icp({ segments: ["AI infrastructure"] }));
    expect(fit.band).toBe("possible");
    expect(fit.conflicts).toEqual([]);
  });

  it("rules out by place only when both countries are known and differ", () => {
    const eu = icp({ segments: ["Seafood"], regions: ["Europe"] });
    expect(fitCompany(company({ industry: "Seafood", country: "Japan" }), eu)).toMatchObject({ band: "unlikely", conflicts: ["It is in Japan, not Europe."] });
    expect(fitCompany(company({ industry: "Seafood", country: "DE" }), eu).band).toBe("likely");
    expect(fitCompany(company({ industry: "Seafood", country: "Atlantis" }), eu).band).toBe("likely");
    expect(fitCompany(company({ industry: "Seafood", country: "India", region: "Kerala" }), SEAFOOD).conflicts).toEqual([]);
    expect(fitCompany(company({ industry: "Seafood", country: "United Kingdom" }), icp({ segments: ["Seafood"], regions: ["EU"] })).band).toBe("unlikely");
    expect(fitCompany(company({ country: "Japan" }), icp({ segments: ["x"], regions: ["Global"] })).conflicts).toEqual([]);
  });

  it("allows for a head count being an estimate", () => {
    const size = icp({ sizes: ["11–50"] });
    expect(fitCompany(company({ employeeCount: 70 }), size).band).not.toBe("unlikely");
    expect(fitCompany(company({ employeeCount: 900 }), size).band).toBe("unlikely");
  });

  it("obeys the not-a-fit list first, in the person's words", () => {
    const fit = fitCompany(company({ industry: "Staffing" }), icp({ segments: ["Staffing"] }, { exclusions: ["staffing"] }));
    expect(fit.band).toBe("unlikely");
    expect(fitSentence(fit)).toContain("staffing");
  });

  it("sorts plain matches, then unknowns, then conflicts, and keeps ties in order", () => {
    const rows = [
      { id: "conflict", ...company({ industry: "Seafood", country: "Japan" }) },
      { id: "nothing", ...company({}) },
      { id: "other", ...company({ industry: "Hospitality" }) },
      { id: "match", ...company({ industry: "Seafood", country: "India", region: "Delhi" }) },
    ].map((c) => ({ id: c.id, fit: fitCompany(c, SEAFOOD) }));
    expect(rows.sort(byFit).map((r) => r.id)).toEqual(["match", "nothing", "other", "conflict"]);
  });
});

describe("recommendDepth", () => {
  it("spends nothing when a listing can answer the profile", () => {
    expect(recommendDepth(SEAFOOD).depth).toBe("standard");
    expect(DAILY_READS.standard).toBe(0);
  });
  it("reads the best few when the profile asks about needs or events", () => {
    expect(recommendDepth(icp({ segments: ["Clinics"], triggers: ["Opened a site"] })).depth).toBe("smart");
  });
  it("goes deep for large accounts with a need", () => {
    expect(recommendDepth(icp({ segments: ["Banks"], triggers: ["New CFO"], employeeRange: { min: 5000, max: null } })).depth).toBe("deep");
  });
  it("gives way to what an admin chose, which survives other settings being saved", () => {
    expect(depthFor("deep", SEAFOOD)).toBe("deep");
    const saved = parseOrgProfile({ engine: { depth: "smart" } });
    saved.engine.backlogCap = 10;
    expect(parseOrgProfile(serializeOrgProfile(saved)).engine).toEqual({ backlogCap: 10, depth: "smart" });
    expect(parseOrgProfile({ engine: { depth: "bottomless" } }).engine.depth).toBeNull();
  });
});
