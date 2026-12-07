import { describe, expect, it } from "vitest";
import { FIELD_LABELS } from "@huntloop/ai";
import { SELLS_CLAIM_PREFIX, describedBy, triggerLabel, triggerView } from "./opportunity-map";

/** TRUST-002, TRUST-003, AI-109 (audit pass 24): provenance on the opportunity page. */

describe("What they do", () => {
  it("uses the prefix research writes", () => {
    expect(SELLS_CLAIM_PREFIX).toBe(`${FIELD_LABELS.sells}: `);
  });

  it("carries the kind and source of the research finding that wrote it", () => {
    const claim = describedBy("Freight software", [
      { claim: "What you sell: Freight software", kind: "inference", sourceUrl: "https://acme.co/" },
    ]);
    expect(claim).toEqual({ kind: "inference", sourceUrl: "https://acme.co/" });
  });

  it("is null for a description no research finding wrote (a provider or a person)", () => {
    expect(describedBy("Freight software", [{ claim: "What you sell: Something else", kind: "fact" }])).toBeNull();
    expect(describedBy(null, [])).toBeNull();
    expect(describedBy("  ", [])).toBeNull();
  });
});

describe("triggers", () => {
  it("say what happened, who reported it and how it is known", () => {
    expect(
      triggerView({
        trigger_type: "funding",
        event_date: "2026-11-30",
        strength: 80,
        deleted_at: null,
        evidence: [{ kind: "fact", source_url: "https://www.techcrunch.com/a" }],
      }),
    ).toEqual({ type: "funding", date: "2026-11-30", strength: 80, kind: "fact", source: "techcrunch.com" });
  });

  it("leave kind and source empty when no evidence is linked", () => {
    expect(triggerView({ trigger_type: "hiring", event_date: "2026-11-30", deleted_at: null, evidence: null })).toMatchObject({
      kind: null,
      source: null,
    });
  });

  it("read as words", () => {
    expect(triggerLabel("product_launch")).toBe("Product launch");
    expect(triggerLabel("Series A")).toBe("Series A");
    expect(triggerLabel("")).toBe("Trigger");
  });
});
