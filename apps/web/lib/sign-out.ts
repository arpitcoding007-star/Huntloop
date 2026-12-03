/**
 * Which cookies signing out deletes (pass 23, A4).
 *
 * Supabase's session lives in `sb-<project>-auth-token`, split into `.0`,
 * `.1`… chunks when it is long, beside the PKCE `-code-verifier`. All of them
 * go, whatever the auth server said about the sign-out. So does the
 * remembered workspace (`huntloop.org`): it grants nothing, but on a shared
 * computer the next person's workspace picker should not mark somebody
 * else's workspace "Last used" (A19).
 *
 * Theme and other preferences are not the account's, and stay.
 */
export function signOutCookies(names: readonly string[]): string[] {
  return names.filter((n) => n === "huntloop.org" || /^sb-.+-auth-token(?:-code-verifier)?(?:\.\d+)?$/.test(n));
}
