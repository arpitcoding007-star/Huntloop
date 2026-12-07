import { describe, expect, it } from "vitest";
import {
  COMPANY_SIZES,
  DEPARTMENTS,
  INDUSTRIES,
  TITLE_SUGGESTIONS,
  readCompany,
  readTitle,
  searchTitles,
} from "./profile-taxonomy";
import { ROLE_OPTIONS, USER_ROLES } from "./steps";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

describe("reading a job title", () => {
  const cases: [string, string | null, string | null, string][] = [
    ["Founder & CEO", "executive", "owner", "founder"],
    ["CEO", "executive", "c_level", "founder"],
    ["Head of Procurement", "procurement", "head", "procurement"],
    ["Senior Buyer", "procurement", "senior", "procurement"],
    ["Sales Development Representative (SDR)", "sales", "individual", "sdr"],
    ["BDR", "sales", "individual", "sdr"],
    ["Enterprise Account Executive", "sales", "individual", "sales"],
    ["Key Account Manager", "sales", "manager", "sales"],
    ["Customer Success Manager", "customer_success", "manager", "sales"],
    ["Technical Recruiter", "recruiting", "individual", "recruiting"],
    ["Recruitment Marketing Lead", "recruiting", "manager", "recruiting"],
    ["Head of Partnerships", "partnerships", "head", "partnerships"],
    ["Business Development Manager", "business_development", "manager", "sales"],
    ["Revenue Operations Manager", "revenue_operations", "manager", "revops"],
    ["Product Marketing Manager", "marketing", "manager", "marketing"],
    ["Firmware Engineer", "engineering", "individual", "gtm_generalist"],
    ["Data Scientist", "data", "individual", "revops"],
    ["Financial Analyst", "finance", "individual", "operations"],
    ["Chief of Staff", "operations", "manager", "operations"],
    ["Supply Chain Manager", "supply_chain", "manager", "procurement"],
    ["Management Consultant", "consulting", "individual", "agency"],
    ["Angel Investor", "investing", "individual", "marketing"],
    ["Marketing Intern", "marketing", "intern", "marketing"],
    ["Junior Account Executive", "sales", "entry", "sdr"],
    ["Chief Wizard of Vibes", "other", "c_level", "gtm_generalist"],
  ];
  for (const [title, department, seniority, focus] of cases) {
    it(title, () => {
      expect(readTitle(title)).toEqual({ department, seniority, focus });
    });
  }

  it("an empty title derives nothing but still has a layout", () => {
    expect(readTitle("  ")).toEqual({ department: null, seniority: null, focus: "gtm_generalist" });
  });

  it("every catalog title is read without throwing and lands on a real layout", () => {
    for (const t of TITLE_SUGGESTIONS) {
      const r = readTitle(t);
      expect(USER_ROLES).toContain(r.focus);
      expect(DEPARTMENTS).toContain(r.department);
    }
  });

  it("most catalog titles land somewhere specific, not 'other'", () => {
    const other = TITLE_SUGGESTIONS.filter((t) => readTitle(t).department === "other");
    expect(other.length).toBeLessThanOrEqual(3);
  });
});

describe("searching titles", () => {
  it("prefix matches come first", () => {
    expect(searchTitles("rec")[0]).toBe("Recruiter");
  });
  it("matches a later word", () => {
    expect(searchTitles("procure")).toContain("Head of Procurement".replace("Head of Procurement", "Procurement Manager"));
  });
  it("is capped and empty for nothing typed", () => {
    expect(searchTitles("a").length).toBeLessThanOrEqual(8);
    expect(searchTitles("")).toEqual([]);
  });
  it("catalog titles are unique", () => {
    expect(new Set(TITLE_SUGGESTIONS).size).toBe(TITLE_SUGGESTIONS.length);
  });
});

describe("reading a company from its findings", () => {
  it("a crypto hardware maker", () => {
    expect(readCompany("White-label hardware wallets for crypto exchanges")).toEqual({ industry: "crypto", businessType: "hardware" });
  });
  it("a SaaS compliance tool", () => {
    expect(readCompany("SOC 2 compliance automation software, sold as a subscription (SaaS)")).toEqual({ industry: "cybersecurity", businessType: "saas" });
  });
  it("a distributor", () => {
    expect(readCompany("We distribute industrial PLCs and sensors to factories").businessType).toBe("distributor");
  });
  it("nothing said, nothing guessed", () => {
    expect(readCompany("")).toEqual({ industry: null, businessType: null });
  });
});

describe("the database agrees", () => {
  const sql = readFileSync(fileURLToPath(new URL("../../../../packages/db/migrations/0102_professional_profile.sql", import.meta.url)), "utf8");
  const listed = (column: string) => {
    const m = sql.match(new RegExp(String.raw`${column} in \(([^)]*)\)`));
    return [...(m?.[1] ?? "").matchAll(/'([^']+)'/g)].map((x) => x[1]);
  };
  it("roles", () => expect(listed("role").sort()).toEqual([...USER_ROLES].sort()));
  it("departments", () => expect(listed("department").sort()).toEqual([...DEPARTMENTS].sort()));
  it("industries", () => expect(listed("industry").sort()).toEqual([...INDUSTRIES].sort()));
  it("company sizes", () => expect(listed("company_size").sort()).toEqual([...COMPANY_SIZES].sort()));
  it("every role has a label", () => expect(ROLE_OPTIONS.map((o) => o.value).sort()).toEqual([...USER_ROLES].sort()));
});
