import { describe, expect, it } from "vitest";
import { isHttpsSite, sessionCookieOptions } from "@huntloop/db";

/** SEC-008: the session cookie is Secure on an HTTPS site, and still HttpOnly. */
describe("sessionCookieOptions", () => {
  it("is Secure and HttpOnly on an https:// site", () => {
    expect(sessionCookieOptions("https://huntloop.pro")).toEqual({ httpOnly: true, sameSite: "lax", path: "/", secure: true });
  });

  it("is not Secure on an http:// site, where the browser would drop it", () => {
    expect(sessionCookieOptions("http://127.0.0.1:3103").secure).toBe(false);
    expect(isHttpsSite(undefined)).toBe(false);
  });
});
