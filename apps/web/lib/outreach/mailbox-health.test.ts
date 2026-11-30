import { describe, expect, it } from "vitest";
import { mailboxHealth } from "./mailbox-health";

const sends = (mailboxId: string, n: number, events: string[] = []) =>
  Array.from({ length: n }, () => ({ mailboxId, events }));

describe("mailboxHealth (ML-11)", () => {
  it("gives counts and no verdict below ten sends", () => {
    const h = mailboxHealth({ sends: sends("m1", 9), replies: [{ mailboxId: "m1", label: "bounce" }] }).get("m1")!;
    expect(h).toMatchObject({ sent: 9, bounced: 1, bounceRate: null, verdict: "too_few" });
  });

  it("counts a bounce notice that arrived as a reply, and a bounced event, alike", () => {
    const h = mailboxHealth({
      sends: [...sends("m1", 99), ...sends("m1", 1, ["bounced"])],
      replies: [{ mailboxId: "m1", label: "bounce" }],
    }).get("m1")!;
    expect(h.bounced).toBe(2);
    expect(h.bounceRate).toBeCloseTo(0.02);
    expect(h.verdict).toBe("watch");
  });

  it("stays ok under the 2% bounce convention", () => {
    const h = mailboxHealth({ sends: sends("m1", 100), replies: [{ mailboxId: "m1", label: "bounce" }] }).get("m1")!;
    expect(h.verdict).toBe("ok");
  });

  it("counts one-click opt-outs and opt-out replies, and negative replies apart", () => {
    const h = mailboxHealth({
      sends: [...sends("m1", 19), ...sends("m1", 1, ["unsubscribed"])],
      replies: [
        { mailboxId: "m1", label: "unsubscribe" },
        { mailboxId: "m1", label: "negative" },
        { mailboxId: "m1", label: "positive" },
        { mailboxId: "m1", label: null },
      ],
    }).get("m1")!;
    expect(h).toMatchObject({ optedOut: 2, negative: 1, optOutRate: 0.1, negativeRate: 0.05 });
  });

  it("leaves complaints unknown when none was ever reported, not zero", () => {
    const h = mailboxHealth({ sends: sends("m1", 50), replies: [] }).get("m1")!;
    expect(h.complained).toBeNull();
    expect(h.complaintRate).toBeNull();
  });

  it("is over the line at 0.3% reported complaints, whatever the bounces", () => {
    const h = mailboxHealth({ sends: [...sends("m1", 299), ...sends("m1", 1, ["complained"])], replies: [] }).get("m1")!;
    expect(h.complaintRate).toBeCloseTo(1 / 300);
    expect(h.verdict).toBe("over");
  });

  it("keeps each mailbox's sends to itself", () => {
    const r = mailboxHealth({ sends: [...sends("a", 10), ...sends("b", 10, ["bounced"])], replies: [] });
    expect(r.get("a")!.bounced).toBe(0);
    expect(r.get("b")!.bounced).toBe(10);
  });
});
