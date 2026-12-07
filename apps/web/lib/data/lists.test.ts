import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./org", () => ({ currentUserId: async () => "me", requireOrgId: async () => "org-1" }));

const { toMembers, withCounts } = await import("./lists");

describe("withCounts", () => {
  it("counts each list's members and gives an empty list zero", () => {
    const lists = [
      { id: "a", name: "Speakers" },
      { id: "b", name: "Empty" },
    ];
    const members = [{ list_id: "a" }, { list_id: "a" }, { list_id: "z" }];
    expect(withCounts(lists, members)).toEqual([
      { id: "a", name: "Speakers", count: 2 },
      { id: "b", name: "Empty", count: 0 },
    ]);
  });
});

describe("toMembers", () => {
  it("names people from their first and last name and reads the embedded company", () => {
    const rows = [
      {
        person_id: "p1",
        people: { id: "p1", first_name: "Ada", last_name: "Lovelace", title: "CTO", company_id: "c1", deleted_at: null, companies: { id: "c1", name: "Engines" } },
      },
    ];
    expect(toMembers(rows)).toEqual([{ personId: "p1", name: "Ada Lovelace", title: "CTO", companyId: "c1", companyName: "Engines" }]);
  });

  it("drops a person since removed, and one the embed could not see", () => {
    const rows = [
      { person_id: "p1", people: { id: "p1", first_name: "Gone", deleted_at: "2026-12-01T00:00:00Z" } },
      { person_id: "p2", people: null },
    ];
    expect(toMembers(rows)).toEqual([]);
  });

  it("accepts array-shaped embeds and falls back when the name or company is missing", () => {
    const rows = [{ person_id: "p3", people: [{ id: "p3", first_name: null, last_name: null, title: null, company_id: "c9", deleted_at: null, companies: [] }] }];
    expect(toMembers(rows)).toEqual([{ personId: "p3", name: "Unnamed person", title: null, companyId: "c9", companyName: null }]);
  });
});
