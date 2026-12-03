import { describe, expect, it } from "vitest";
import { callbackFailure, CONTINUE_PATH, emailLinkParams, exchangeFailure, postSignInPath } from "./auth-callback";

describe("callbackFailure", () => {
  it("is nothing when Supabase sent no error", () => {
    expect(callbackFailure({})).toBeNull();
  });

  it("calls an expired or used email link what it is", () => {
    expect(callbackFailure({ error: "access_denied", errorCode: "otp_expired" })).toBe("invalid_link");
  });

  it("does not call a cancelled Google sign-in a cut-off link", () => {
    expect(callbackFailure({ error: "access_denied" })).toBe("incomplete");
  });
});

describe("exchangeFailure", () => {
  it("tells a link opened in another browser apart from an expired one", () => {
    expect(exchangeFailure("pkce_code_verifier_not_found")).toBe("other_device");
    expect(exchangeFailure("flow_state_expired")).toBe("invalid_link");
    expect(exchangeFailure(undefined)).toBe("invalid_link");
  });
});

describe("postSignInPath", () => {
  it("honours an explicit destination", () => {
    expect(postSignInPath("/acme/inbox", false)).toBe("/acme/inbox");
  });

  it("asks the resolver when there is none", () => {
    expect(postSignInPath("/", false)).toBeNull();
  });

  it("sends a session that owes the second step there first, then to the resolver", () => {
    expect(postSignInPath("/", true)).toBe(`/login/verify?next=${encodeURIComponent(CONTINUE_PATH)}`);
    expect(postSignInPath("/acme/inbox", true)).toBe(`/login/verify?next=${encodeURIComponent("/acme/inbox")}`);
  });
});

describe("emailLinkParams", () => {
  it("accepts a token hash and a known type", () => {
    expect(emailLinkParams("pkce_0123456789abcdef", "email")).toEqual({ tokenHash: "pkce_0123456789abcdef", type: "email" });
  });

  it("refuses unknown types and odd hashes", () => {
    expect(emailLinkParams("pkce_0123456789abcdef", "recovery")).toBeNull();
    expect(emailLinkParams("short", "email")).toBeNull();
    expect(emailLinkParams("has spaces in it ok", "email")).toBeNull();
    expect(emailLinkParams(null, "email")).toBeNull();
  });
});
