import { NextResponse } from "next/server";

/**
 * What the Outreach page says after a mailbox connection, carried in a cookie
 * only this server can write.
 *
 * It travelled in the address (`?mailbox_error=…`), so anyone could send a
 * member a Huntloop link that put their own words in a Huntloop notice, and
 * the connected address was left in browser history and server logs.
 */
export const MAILBOX_NOTICE_COOKIE = "hl_mailbox_notice";
/** The address says only that there is something to read. */
export const MAILBOX_NOTICE_PARAM = "mailbox";

export type MailboxNotice = { ok: true; message: string } | { ok: false; error: string };

export function redirectWithMailboxNotice(origin: string, path: string, notice: MailboxNotice): NextResponse {
  const url = new URL(path, origin);
  url.searchParams.set(MAILBOX_NOTICE_PARAM, notice.ok ? "connected" : "failed");
  const response = NextResponse.redirect(url);
  response.cookies.set(MAILBOX_NOTICE_COOKIE, JSON.stringify(notice), {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 60,
  });
  return response;
}

/** The notice, when the address asks for one and the cookie holds it. */
export function readMailboxNotice(param: string | string[] | undefined, cookie: string | undefined): MailboxNotice | null {
  if ((param !== "connected" && param !== "failed") || !cookie) return null;
  try {
    const n = JSON.parse(cookie) as Partial<{ ok: boolean; message: string; error: string }>;
    if (n.ok === true && typeof n.message === "string") return { ok: true, message: n.message };
    if (n.ok === false && typeof n.error === "string") return { ok: false, error: n.error };
  } catch {
    // Not ours, or cut short: say nothing.
  }
  return null;
}
