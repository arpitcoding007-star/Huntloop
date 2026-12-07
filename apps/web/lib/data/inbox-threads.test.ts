import { describe, expect, it } from "vitest";
import { mapThread } from "./inbox";

/** PERF-105 (audit pass 24): the list carries the latest messages and two counts. */

const message = (id: string, direction: "inbound" | "outbound", createdAt: string) => ({
  id,
  direction,
  subject: null,
  body_text: "Hi",
  created_at: createdAt,
  deleted_at: null,
  message_events: [],
});

describe("inbox threads", () => {
  it("orders the loaded messages oldest first and counts the ones not loaded", () => {
    const t = mapThread({
      id: "t1",
      status: "open",
      messages: [message("m9", "outbound", "2026-12-03"), message("m8", "outbound", "2026-12-02"), message("m7", "outbound", "2026-12-01")],
      message_total: [{ count: 9 }],
      inbound_total: [{ count: 2 }],
    });
    expect(t.messages.map((m) => m.id)).toEqual(["m7", "m8", "m9"]);
    expect(t.messageCount).toBe(9);
  });

  it("knows a reply has somewhere to go when an earlier, unloaded message came in", () => {
    const t = mapThread({
      id: "t1",
      status: "open",
      messages: [message("m3", "outbound", "2026-12-03")],
      message_total: [{ count: 4 }],
      inbound_total: [{ count: 1 }],
    });
    expect(t.hasInbound).toBe(true);
    expect(t.awaitingUs).toBe(false);
  });

  it("falls back to the loaded messages when the counts are absent", () => {
    const t = mapThread({ id: "t1", status: "open", messages: [message("m1", "inbound", "2026-12-01")] });
    expect(t.messageCount).toBe(1);
    expect(t.hasInbound).toBe(true);
  });
});
