import { must } from "./read.ts";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { supabasePublishableKey, supabaseUrl } from "./env.ts";

/**
 * The client every request path should use.
 *
 * It carries the caller's session, so every query runs as that user and RLS
 * applies. It is the *only* client that should appear in a route handler,
 * server component, or job handler — the admin client in `./admin` bypasses
 * the tenant boundary and exists for a short list of exceptions.
 *
 * Cookie plumbing is injected rather than imported from `next/headers`, so
 * this package stays framework-agnostic and remains testable without a
 * request context.
 */
export interface CookieStore {
  getAll(): { name: string; value: string }[];
  setAll(
    cookies: { name: string; value: string; options?: CookieOptions }[],
  ): void;
}

/**
 * The session cookies are HttpOnly (pass 23, A12).
 *
 * `@supabase/ssr` leaves them readable by page scripts so that a browser
 * client can use them. Huntloop has none: sign-in, the second step and every
 * read and write run on the server. Readable, they offered any injected
 * script a refresh token good for as long as the token chain lives, and
 * bought nothing. `apps/web/proxy.ts` sets the same, because it writes
 * these cookies too and a refresh there would otherwise drop the flag.
 *
 * Secure (SEC-008) whenever the site is served over HTTPS, so the session is
 * never sent over plain HTTP. Not on an http:// site (local development and
 * the test suites), where a Secure cookie would not be sent back at all.
 */
export function sessionCookieOptions(
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" : undefined),
) {
  return { httpOnly: true, sameSite: "lax", path: "/", secure: isHttpsSite(siteUrl) } as const;
}

/** True for an https:// site URL. Shared with `apps/web/proxy.ts`. */
export function isHttpsSite(siteUrl: string | undefined): boolean {
  return (siteUrl ?? "").trim().toLowerCase().startsWith("https://");
}

export function createTenantClient(cookies: CookieStore) {
  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => cookies.getAll(),
      setAll: (all: { name: string; value: string; options?: CookieOptions }[]) => {
        try {
          cookies.setAll(all);
        } catch {
          // Server Components cannot set cookies. Next's middleware refreshes
          // the session instead, so swallowing here is correct rather than
          // lazy — throwing would break every read-only page render.
        }
      },
    },
  });
}

/**
 * Nobody: the public key, no session, and no way to read or write a cookie.
 *
 * For callers that are not signed-in people and whose authority is an
 * argument the database checks itself (an assistant's token, 0106). RLS sees
 * an anonymous visitor, so this reaches only what anybody could.
 */
export function createAnonymousClient() {
  return createClient(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type TenantClient = ReturnType<typeof createTenantClient>;

/**
 * Resolves the caller's membership of one org.
 *
 * Returns null when the user is not a member — which is indistinguishable, by
 * design, from the org not existing. Telling an outsider "that org exists but
 * you can't see it" leaks the customer list.
 */
export async function resolveMembership(
  db: TenantClient,
  orgSlug: string,
): Promise<{ orgId: string; role: string } | null> {
  const { data: user } = await db.auth.getUser();
  if (!user?.user) return null;

  /* Throws when it could not be read: null means "not a member", and sent a
     member to a not-found page for their own workspace. */
  const { data } = await must(
    db
      .from("organizations")
      .select("id, memberships!inner(role, user_id)")
      .eq("slug", orgSlug)
      .eq("memberships.user_id", user.user.id)
      .is("deleted_at", null)
      .maybeSingle(),
    "this workspace",
  );

  if (!data) return null;

  const membership = (data.memberships as { role: string }[] | null)?.[0];
  if (!membership) return null;

  return { orgId: data.id as string, role: membership.role };
}
