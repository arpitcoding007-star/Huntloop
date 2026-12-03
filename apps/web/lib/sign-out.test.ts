import { describe, expect, it } from "vitest";
import { signOutCookies } from "./sign-out";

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
