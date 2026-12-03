import { describe, expect, it } from "vitest";
import { hasSessionCookie, signOutCookies } from "./sign-out";

describe("signOutCookies", () => {
  it("takes the session, its chunks, the PKCE verifier and the remembered workspace", () => {
    expect(
      signOutCookies([
        "sb-abcd-auth-token",
        "sb-abcd-auth-token.0",
        "sb-abcd-auth-token.1",
        "sb-abcd-auth-token-code-verifier",
        "huntloop.org",
      ]),
    ).toHaveLength(5);
  });

  it("leaves cookies that are not the account's", () => {
    expect(signOutCookies(["theme", "sb-other", "huntloop.org.x", "_vercel_jwt"])).toEqual([]);
  });
});

describe("hasSessionCookie", () => {
  it("sees the token and its chunks", () => {
    expect(hasSessionCookie(["sb-abcd-auth-token"])).toBe(true);
    expect(hasSessionCookie(["theme", "sb-abcd-auth-token.0"])).toBe(true);
  });

  it("does not count the PKCE verifier or other cookies as a session", () => {
    expect(hasSessionCookie(["sb-abcd-auth-token-code-verifier", "huntloop.org"])).toBe(false);
    expect(hasSessionCookie([])).toBe(false);
  });
});
