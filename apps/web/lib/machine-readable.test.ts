import { describe, expect, it } from "vitest";
import { homeStructuredData, jsonLdText, llmsTxt, SECURITY_TXT_DAYS, securityTxt, SITE_DESCRIPTION } from "./machine-readable";

const BASE = "https://huntloop.pro";
const useCases = [{ slug: "founder-led-sales", title: "Huntloop for founder-led sales", headline: "You are the pipeline." }];
const approaches = [{ slug: "ai-sdr", title: "Huntloop vs an AI SDR", headline: "Fluent is not the same as right." }];

/**
 * The machine-readable site (ML-17, ML-18, ML-8). Each file may say only what
 * the pages say, so the cases check what is absent as much as what is there.
 */
describe("homeStructuredData", () => {
  it("describes the organisation and the product, linked, with the site's own description", () => {
    const data = homeStructuredData(BASE) as { "@graph": Record<string, unknown>[] };
    const [org, app] = data["@graph"];
    expect(org?.["@type"]).toBe("Organization");
    expect(app?.["@type"]).toBe("SoftwareApplication");
    expect(app?.description).toBe(SITE_DESCRIPTION);
    expect(app?.publisher).toEqual({ "@id": org?.["@id"] });
  });

  it("claims no price, rating or review", () => {
    const text = JSON.stringify(homeStructuredData(BASE));
    expect(text).not.toMatch(/offers|price|aggregateRating|review/i);
  });
});

describe("homeStructuredData with questions (ML-32)", () => {
  const questions = [
    { q: "What is Huntloop?", a: "A tool for businesses that sell to businesses." },
    { q: "Do I need a password?", a: "No." },
  ];

  it("adds one FAQPage carrying every question and answer, word for word, in order", () => {
    const graph = (homeStructuredData(BASE, questions) as { "@graph": Array<Record<string, unknown> & { mainEntity?: unknown[] }> })["@graph"];
    const faq = graph.filter((n) => n["@type"] === "FAQPage");
    expect(faq).toHaveLength(1);
    expect(faq[0]!.mainEntity).toEqual(
      questions.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    );
  });

  it("adds no FAQPage when there are no questions", () => {
    expect(JSON.stringify(homeStructuredData(BASE))).not.toContain("FAQPage");
  });

  it("carries the home page's real help questions, all of them", async () => {
    const { helpItems } = await import("../app/(marketing)/_home/help-items");
    const items = helpItems(false);
    const graph = (homeStructuredData(BASE, items) as { "@graph": Array<Record<string, unknown> & { mainEntity?: unknown[] }> })["@graph"];
    const faq = graph.find((n) => n["@type"] === "FAQPage")!;
    expect(faq.mainEntity).toHaveLength(items.length);
    expect(items.length).toBeGreaterThan(20);
  });
});

describe("jsonLdText", () => {
  it("cannot close the script element it sits in", () => {
    expect(jsonLdText({ a: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});

describe("llmsTxt", () => {
  const text = llmsTxt(BASE, useCases, approaches);

  it("opens with the title and the summary line", () => {
    expect(text.startsWith(`# Huntloop\n\n> ${SITE_DESCRIPTION}\n`)).toBe(true);
  });

  it("links every page it is given, with absolute URLs", () => {
    expect(text).toContain("[Huntloop for founder-led sales](https://huntloop.pro/for/founder-led-sales)");
    expect(text).toContain("[Huntloop vs an AI SDR](https://huntloop.pro/compare/ai-sdr)");
  });
});

describe("securityTxt", () => {
  const now = new Date("2026-11-28T12:00:00.000Z");

  it("is not published without a contact address", () => {
    expect(securityTxt(null, BASE, now)).toBeNull();
  });

  it("has the two required fields, an expiry under a year away, and its canonical address", () => {
    const text = securityTxt("hello@huntloop.pro", BASE, now)!;
    expect(text).toMatch(/^Contact: mailto:hello@huntloop\.pro$/m);
    const expires = new Date(/^Expires: (.+)$/m.exec(text)![1]!);
    const days = (expires.getTime() - now.getTime()) / (24 * 3600_000);
    expect(days).toBe(SECURITY_TXT_DAYS);
    expect(days).toBeLessThan(365);
    expect(text).toContain("Canonical: https://huntloop.pro/.well-known/security.txt");
  });
});
