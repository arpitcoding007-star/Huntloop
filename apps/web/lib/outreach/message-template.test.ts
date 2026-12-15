import { describe, expect, it } from "vitest";
import { fillTemplate, readStepTemplate, unknownVariables, versionFor } from "@huntloop/db/message-template";

describe("fillTemplate", () => {
  it("fills from the row, then the fallback, and never sends a gap", () => {
    expect(fillTemplate("Hi {{first_name}}, {{ Company }} in {{region|your area}}", { first_name: "Asha", company: "Blue" })).toEqual({ text: "Hi Asha, Blue in your area", missing: [] });
    expect(fillTemplate("Hi {{first_name}}", { first_name: null }).text).toBe("Hi there");
    expect(fillTemplate("For {{industry}} teams", { industry: " " }).missing).toEqual(["industry"]);
  });
  it("puts a value in as text, whatever it contains", () => {
    expect(fillTemplate("{{company}}", { company: "$& {{title}}" })).toEqual({ text: "$& {{title}}", missing: [] });
  });
});

describe("unknownVariables", () => {
  it("names a typo before it can be sent", () => {
    expect(unknownVariables("Hi {{fist_name}}", "{{company}} {{region|here}}")).toEqual(["{{fist_name}}"]);
    expect(unknownVariables("Hi {first_name}")).toEqual(["{first_name}"]);
    expect(unknownVariables("{{company}", "ok")).toEqual(["{{company}"]);
    expect(unknownVariables("Hi {{first_name}}, about {{company}}")).toEqual([]);
  });
});

describe("versionFor", () => {
  const step = { subject: "Hello", body: "Everyone", versions: [{ industry: "restaurant, catering", subject: "", body: "For kitchens" }] };
  it("uses an industry's own words, whole words only, and the step's subject when it has none", () => {
    expect(versionFor(step, { industry: "Restaurants", description: null })).toMatchObject({ subject: "Hello", body: "For kitchens" });
    expect(versionFor(step, { industry: null, description: "A catering company" }).body).toBe("For kitchens");
    expect(versionFor(step, { industry: "Software", description: "Restaurantware" }).body).toBe("Everyone");
  });
});

describe("readStepTemplate", () => {
  it("reads a step saved before modes existed as one AI writes", () => {
    expect(readStepTemplate({ subject: "S", body: "B" })).toEqual({ mode: "ai", subject: "S", body: "B", versions: [] });
    expect(readStepTemplate(null).mode).toBe("ai");
    expect(readStepTemplate({ mode: "template", versions: [{ industry: "", body: "x" }, { industry: "a", body: " " }, 3] }).versions).toEqual([]);
  });
});
