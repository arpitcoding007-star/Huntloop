import { describe, expect, it } from "vitest";
import {
  authenticatorNameSchema,
  needsSecondStep,
  tokenAssurance,
  totpCodeSchema,
  verifiedAuthenticators,
} from "./two-step";

/** An unsigned token with the given claims. Only the payload is read. */
const token = (claims: Record<string, unknown>) =>
  `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;

const verified = { id: "f1", factor_type: "totp", status: "verified" };
const unverified = { id: "f2", factor_type: "totp", status: "unverified" };

/**
 * Two-step sign-in's one decision: may this session go on, or must it pass
 * the second step first? The guard in proxy.ts and the second-step page both
 * ask it, so each case below is a way the two could otherwise disagree.
 */
describe("needsSecondStep", () => {
  it("lets a person with no authenticator through on the email link alone", () => {
    expect(needsSecondStep([], token({ aal: "aal1" }))).toBe(false);
    expect(needsSecondStep(undefined, token({ aal: "aal1" }))).toBe(false);
  });

  it("stops a first-step session when the person has a verified authenticator", () => {
    expect(needsSecondStep([verified], token({ aal: "aal1" }))).toBe(true);
  });

  it("lets a session through once it has passed the second step", () => {
    expect(needsSecondStep([verified], token({ aal: "aal2" }))).toBe(false);
  });

  it("ignores an authenticator whose set-up was abandoned", () => {
    // Otherwise starting set-up and closing the tab would lock a person out.
    expect(needsSecondStep([unverified], token({ aal: "aal1" }))).toBe(false);
  });

  it("treats a token with no readable aal claim as first-step, the safe direction", () => {
    expect(needsSecondStep([verified], token({}))).toBe(true);
    expect(needsSecondStep([verified], "not-a-token")).toBe(true);
    expect(needsSecondStep([verified], null)).toBe(true);
  });

  it("counts only authenticator-app factors", () => {
    expect(needsSecondStep([{ id: "p", factor_type: "phone", status: "verified" }], token({ aal: "aal1" }))).toBe(false);
  });
});

describe("tokenAssurance", () => {
  it("reads aal1 and aal2, and nothing else", () => {
    expect(tokenAssurance(token({ aal: "aal1" }))).toBe("aal1");
    expect(tokenAssurance(token({ aal: "aal2" }))).toBe("aal2");
    expect(tokenAssurance(token({ aal: "aal3" }))).toBeNull();
    expect(tokenAssurance(undefined)).toBeNull();
  });

  it("reads base64url payloads that need padding", () => {
    for (const email of ["a@b.test", "ab@b.test", "abc@b.test"]) {
      expect(tokenAssurance(token({ aal: "aal2", email }))).toBe("aal2");
    }
  });
});

describe("verifiedAuthenticators", () => {
  it("keeps verified authenticator-app factors only", () => {
    expect(verifiedAuthenticators([verified, unverified]).map((f) => f.id)).toEqual(["f1"]);
  });
});

describe("totpCodeSchema", () => {
  it("accepts six digits, with the space authenticator apps show", () => {
    expect(totpCodeSchema.parse("123456")).toBe("123456");
    expect(totpCodeSchema.parse(" 123 456 ")).toBe("123456");
  });

  it("refuses anything else, in words", () => {
    const r = totpCodeSchema.safeParse("12345a");
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/six-digit code/);
    expect(totpCodeSchema.safeParse("1234567").success).toBe(false);
  });
});

describe("authenticatorNameSchema", () => {
  it("needs a short name", () => {
    expect(authenticatorNameSchema.parse("  Phone ")).toBe("Phone");
    expect(authenticatorNameSchema.safeParse("").success).toBe(false);
    expect(authenticatorNameSchema.safeParse("x".repeat(41)).success).toBe(false);
  });
});
