import { describe, expect, it } from "vitest";
import { peopleSearchFilters, searchWords } from "./people-search";

/** UX-103 (audit pass 24): contacts search could not find a full name. */

interface Person {
  first_name: string | null;
  last_name: string | null;
  title: string | null;
}

/** Evaluates the filters the way PostgREST does: each `or` group ANDed. */
function matches(p: Person, filters: string[]): boolean {
  return filters.every((f) =>
    f.split(",").some((clause) => {
      const [col, , pattern] = clause.split(".");
      const needle = pattern.slice(1, -1).toLowerCase();
      const value = p[col as keyof Person];
      return value != null && value.toLowerCase().includes(needle);
    }),
  );
}

const jane: Person = { first_name: "Jane", last_name: "Smith", title: "CTO" };
const john: Person = { first_name: "John", last_name: "Smithson", title: "Head of Sales" };

describe("contacts search", () => {
  it("finds a person by full name", () => {
    expect(matches(jane, peopleSearchFilters("Jane Smith"))).toBe(true);
    expect(matches(john, peopleSearchFilters("Jane Smith"))).toBe(false);
  });

  it("matches words across name and title", () => {
    expect(matches(jane, peopleSearchFilters("smith cto"))).toBe(true);
    expect(matches(john, peopleSearchFilters("smith cto"))).toBe(false);
  });

  it("still finds a single word in any field", () => {
    expect(matches(john, peopleSearchFilters("sales"))).toBe(true);
    expect(matches(jane, peopleSearchFilters("  smith  "))).toBe(true);
  });

  it("returns no filter for an empty query", () => {
    expect(peopleSearchFilters(undefined)).toEqual([]);
    expect(peopleSearchFilters("   ")).toEqual([]);
  });

  it("drops characters that break the filter or act as wildcards", () => {
    expect(searchWords('a,b (c) "d" 50%')).toEqual(["a", "b", "c", "d", "50"]);
    expect(searchWords("x_y *z\\")).toEqual(["x", "y", "z"]);
    for (const f of peopleSearchFilters("o'brien, (cto)")) expect(f.split(",")).toHaveLength(3);
  });

  it("dedupes words and caps how many are used", () => {
    expect(searchWords("Jane jane JANE")).toEqual(["jane"]);
    expect(searchWords("a b c d e f g h")).toHaveLength(6);
  });
});
