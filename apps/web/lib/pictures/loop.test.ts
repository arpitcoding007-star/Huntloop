import { describe, expect, it } from "vitest";
import { nextStop } from "./loop";

const none = { discovered: 0, researched: 0, contacted: 0, replied: 0, meetings: 0, won: 0 };

describe("nextStop", () => {
  it("starts at the first stop on an empty week", () => {
    expect(nextStop(none)).toBe("discovered");
  });
  it("names the earliest gap, even when a later stop has something", () => {
    expect(nextStop({ ...none, discovered: 3, contacted: 2 })).toBe("researched");
  });
  it("is null when every stop was reached", () => {
    expect(nextStop({ discovered: 1, researched: 1, contacted: 1, replied: 1, meetings: 1, won: 1 })).toBeNull();
  });
});
