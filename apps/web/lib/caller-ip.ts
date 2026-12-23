import { headers } from "next/headers";

/**
 * The caller's address, as far as the platform will say.
 *
 * `x-forwarded-for` is set by Vercel's edge and is the first hop we can
 * believe; a header a client can forge is only ever a hint, which is why this
 * is a *rate-limit* input and never an authorization one. The fallback string
 * groups every unidentifiable caller together, so an unknown source is limited
 * as if it were one visitor rather than being exempt.
 */
export async function callerIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return store.get("x-real-ip") ?? "unknown";
}
