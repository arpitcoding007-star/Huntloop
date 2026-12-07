/**
 * Is this process a laptop pointed at the production database?
 *
 * PROD-010 (audit pass 24): `apps/web/.env.local` held the production
 * project's URL and service key, and it was the only environment with a cron
 * secret. So the first engine run against real customers' data could have come
 * from a developer's machine, and any local seed, test or experiment would
 * have landed in that database. The seed already refused (since pass 15); the
 * engine did not.
 *
 * The real fix is a separate development project for `.env.local`. This is
 * the seatbelt for until then, and for the day someone pastes the wrong
 * values again: anything that writes in bulk (the seed, the engine tick, the
 * Inngest driver) asks `localRunAgainstProduction()` first and refuses.
 *
 * Pure apart from reading `process.env` by default, so it is tested without a
 * database (`verify-pure.ts`).
 */

/** Supabase project refs that real customers use. */
export const PRODUCTION_PROJECT_REFS: ReadonlySet<string> = new Set(["hnoycsbdddpmsivtmrws"]);

/**
 * The deliberate override, for the rare run that must happen locally against
 * production (a supervised first live run, say). Named to be typed on purpose,
 * never left in a file by accident.
 */
export const LOCAL_PRODUCTION_OVERRIDE = "HUNTLOOP_I_KNOW_THIS_IS_PRODUCTION";

type Env = Record<string, string | undefined>;

/** "hnoycsbdddpmsivtmrws" from "https://hnoycsbdddpmsivtmrws.supabase.co", else null. */
export function supabaseProjectRef(url: string | undefined | null): string | null {
  if (!url) return null;
  return /^https:\/\/([a-z0-9]+)\.supabase\.co(?:[/:]|$)/i.exec(url.trim())?.[1]?.toLowerCase() ?? null;
}

/** True when the URL names a production project. */
export function isProductionDatabase(url: string | undefined | null): boolean {
  const ref = supabaseProjectRef(url);
  return ref !== null && PRODUCTION_PROJECT_REFS.has(ref);
}

/**
 * Outside Vercel. Vercel sets `VERCEL_ENV` on every deployment (production,
 * preview, development builds it runs); a laptop, a CI runner and a script do
 * not. `NODE_ENV` cannot answer this: `next start` sets it to "production"
 * on a laptop too.
 */
export function runsOutsideVercel(env: Env = process.env): boolean {
  return !env.VERCEL_ENV;
}

/**
 * A local process whose Supabase URL is a production project, without the
 * deliberate override. Callers that write in bulk refuse when this is true.
 */
export function localRunAgainstProduction(env: Env = process.env): boolean {
  if (!runsOutsideVercel(env)) return false;
  if (env[LOCAL_PRODUCTION_OVERRIDE] === "1") return false;
  return isProductionDatabase(env.NEXT_PUBLIC_SUPABASE_URL);
}

/** One sentence for a refusal, naming the fix rather than the rule. */
export function localProductionRefusal(what: string): string {
  return (
    `Refusing to ${what}: this is a local process and NEXT_PUBLIC_SUPABASE_URL ` +
    `names the production Supabase project. Point apps/web/.env.local at a ` +
    `development project instead. To run it against production on purpose, ` +
    `set ${LOCAL_PRODUCTION_OVERRIDE}=1 for that one command.`
  );
}
