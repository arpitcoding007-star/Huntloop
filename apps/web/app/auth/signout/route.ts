import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createTenantClient } from "@huntloop/db";
import { safeNextPath } from "../../../lib/safe-next";
import { signOutCookies } from "../../../lib/sign-out";

/**
 * Sign out.
 *
 * POST only. A GET sign-out can be triggered by any `<img src>` or prefetch on
 * any site, which turns logging the user out into a one-line cross-site
 * annoyance — and any state-changing action reachable by GET is a CSRF waiting
 * to happen.
 *
 * ── This device only, and always (pass 23, A4/A5) ────────────────────────
 *
 * `signOut()` with no argument is `scope: "global"`: it ended the person's
 * sessions on every device, which nobody had decided. Worse, when that server
 * call failed the SDK kept the local session and this route redirected to
 * the sign-in page anyway, so somebody on a shared computer was told they had
 * signed out while the cookies still worked. Now it signs out this session,
 * and every auth cookie is deleted whatever the server answered: the refresh
 * token is revoked when Supabase can be reached, and this browser holds
 * nothing either way.
 */
export async function POST(request: NextRequest) {
  const store = await cookies();
  const supabase = createTenantClient({
    getAll: () => store.getAll().map((c) => ({ name: c.name, value: c.value })),
    setAll: (all) => {
      for (const c of all) store.set(c.name, c.value, c.options);
    },
  });

  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("[auth] sign-out not confirmed by the server", error.code ?? "unknown", error.status ?? "");

  for (const name of signOutCookies(store.getAll().map((c) => c.name))) store.delete(name);

  /* An optional same-origin path to sign back in to — the invite page uses it
     so somebody signed in as the wrong address lands back on the invitation
     (M-16). Validated like every other `next`. */
  const form = await request.formData().catch(() => null);
  const raw = form?.get("next");
  const next = safeNextPath(typeof raw === "string" ? raw : null);
  /* "Use another account" on the sign-in and sign-up pages asks to go back to
     that page itself, which needs no `next` of its own. */
  if (next === "/login" || next === "/signup") {
    return NextResponse.redirect(new URL(next, request.nextUrl.origin), { status: 303 });
  }
  // An invitee usually has no account yet; /signup signs in either way.
  const login = new URL(next.startsWith("/invite/") ? "/signup" : "/login", request.nextUrl.origin);
  if (next !== "/") login.searchParams.set("next", next);
  return NextResponse.redirect(login, { status: 303 });
}
