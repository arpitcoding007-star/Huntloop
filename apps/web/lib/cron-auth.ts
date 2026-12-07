import { cronSecret } from "@huntloop/jobs";

/** Constant-time string comparison, so a wrong secret takes as long as a right one. */
export function safeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** True when the request carries `Authorization: Bearer $CRON_SECRET` and the secret is set. */
export function presentsCronSecret(authorization: string | null): boolean {
  const secret = cronSecret();
  return Boolean(secret) && safeEquals(authorization ?? "", `Bearer ${secret}`);
}
