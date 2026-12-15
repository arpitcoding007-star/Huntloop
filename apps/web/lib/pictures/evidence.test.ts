import { describe, expect, it } from "vitest";
import { countBySubject, countKinds } from "./evidence";

describe("countKinds", () => {
  it("counts each kind, zero included", () => {
    expect(countKinds([{ kind: "fact" }, { kind: "fact" }, { kind: "unknown" }])).toEqual({ fact: 2, inference: 0, unknown: 1 });
  });
});

describe("countBySubject", () => {
  it("puts the company with most facts first and leaves unnamed claims out", () => {
    const out = countBySubject([
      { kind: "inference", subject: "B" },
      { kind: "inference", subject: "B" },
      { kind: "fact", subject: "A", subjectHref: "/a" },
      { kind: "fact", subject: null },
    ]);
    expect(out.map((r) => r.subject)).toEqual(["A", "B"]);
    expect(out[0]).toMatchObject({ href: "/a", counts: { fact: 1, inference: 0, unknown: 0 } });
  });
});
