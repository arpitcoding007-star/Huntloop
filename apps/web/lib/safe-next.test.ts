import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next";

/**
 * The open-redirect guard on `?next=`.
 *
 * This is a security control that had no test — the audit named it
 * specifically (TEST-02), and it is exactly the kind of code that keeps
 * "working" after someone simplifies it, because the happy path is unaffected
 * by deleting any single clause.
 *
 * Each rejection case below therefore names the clause it defends. If a future
 * refactor drops one, a test fails with the reason attached rather than a
 * generic "expected / to equal".
 */
describe("safeNextPath", () => {
  it("passes ordinary same-origin paths through untouched", () => {
    expect(safeNextPath("/acme/dashboard")).toBe("/acme/dashboard");
    expect(safeNextPath("/acme/opportunities?priority=hot")).toBe(
      "/acme/opportunities?priority=hot",
    );
    expect(safeNextPath("/welcome/product#findings")).toBe(
      "/welcome/product#findings",
    );
  });

  it("falls back to / when there is no hint at all", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath("")).toBe("/");
  });

  it("rejects absolute URLs. The open redirect itself", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("http://evil.example/path")).toBe("/");
    // Scheme-bearing values that are not http(s) are no better.
    expect(safeNextPath("javascript:alert(1)")).toBe("/");
    expect(safeNextPath("data:text/html,<script>alert(1)</script>")).toBe("/");
  });

  it("rejects protocol-relative URLs. The clause people leave out", () => {
    // A browser reads this as "same scheme, that host". It is a path only by
    // appearance, and it is the bypass that survives a naive startsWith("/").
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("//evil.example/looks/like/a/path")).toBe("/");
  });

  it("rejects backslashes, which the URL parser turns into slashes", () => {
    // `/\evil.example` passes both checks above and then normalises to
    // `//evil.example`. Contained today only by callers prefixing the origin —
    // see the note in safe-next.ts about why that is not good enough.
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("/\\/evil.example")).toBe("/");
    expect(safeNextPath("/legit/path\\..\\evil")).toBe("/");
  });

  it("rejects control characters, which are stripped during parsing", () => {
    // The URL parser removes tab, newline and carriage return, so these are
    // not the destination they appear to be.
    expect(safeNextPath("/\tevil")).toBe("/");
    expect(safeNextPath("/\nevil")).toBe("/");
    expect(safeNextPath("/\r\n/evil.example")).toBe("/");
    expect(safeNextPath("/\0evil")).toBe("/");
  });

  it("never returns a value that leaves the origin once concatenated", () => {
    // The property that actually matters, asserted as a property rather than
    // as a list: whatever comes back, `origin + result` must still be origin.
    const origin = "https://huntloop.example";
    const hostile = [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\\/evil.example",
      "\\\\evil.example",
      "/\tevil.example",
      "///evil.example",
      "https:evil.example",
      "/%2f%2fevil.example",
    ];

    for (const candidate of hostile) {
      const url = new URL(origin + safeNextPath(candidate));
      expect(url.origin, `${candidate} escaped the origin`).toBe(origin);
    }
  });
});
