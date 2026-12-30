import { describe, expect, it } from "vitest";
import { answerTimes } from "./answer-times";

/* Local time on purpose: the screen shows the reader's own clock. */
const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();

describe("answerTimes", () => {
  it("puts Monday first and each hour in its stretch", () => {
    /* 7 December 2026 is a Monday. */
    const { rows, max, busiest } = answerTimes([at(7, 8), at(7, 9), at(7, 11), at(13, 23)]);
    expect(rows[0]).toEqual({ day: "Mon", counts: [1, 2, 0, 0, 0] });
    expect(rows[6]).toEqual({ day: "Sun", counts: [0, 0, 0, 0, 1] });
    expect(max).toBe(2);
    expect(busiest).toBe("Mondays");
  });
  it("does not name a busiest day when most are level", () => {
    expect(answerTimes([at(7, 9), at(8, 9), at(9, 9)]).busiest).toBe("no one day stands out");
  });
});
