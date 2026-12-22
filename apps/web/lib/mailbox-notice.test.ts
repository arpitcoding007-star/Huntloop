import { describe, expect, it } from "vitest";
import { MAILBOX_NOTICE_COOKIE, readMailboxNotice, redirectWithMailboxNotice } from "./mailbox-notice";

describe("the notice after connecting a mailbox", () => {
  it("puts neither the words nor the address in the link", () => {
    const res = redirectWithMailboxNotice("https://app.test", "/acme/outreach", { ok: true, message: "dana@acme.test is connected and can send." });
    expect(res.headers.get("location")).toBe("https://app.test/acme/outreach?mailbox=connected");
    const cookie = res.cookies.get(MAILBOX_NOTICE_COOKIE);
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 });
    expect(readMailboxNotice("connected", cookie?.value)).toEqual({ ok: true, message: "dana@acme.test is connected and can send." });
  });

  it("shows nothing a link alone asks for", () => {
    expect(readMailboxNotice("Your account is locked", undefined)).toBeNull();
    expect(readMailboxNotice("failed", undefined)).toBeNull();
    expect(readMailboxNotice("failed", "not json")).toBeNull();
    expect(readMailboxNotice(undefined, JSON.stringify({ ok: false, error: "x" }))).toBeNull();
  });
});
