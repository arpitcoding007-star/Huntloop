import { NextResponse } from "next/server";
import { VERSION } from "../../../lib/changelog.generated";
import { contactFormOpen } from "../../../lib/contact";
import { presentsCronSecret } from "../../../lib/cron-auth";
import { lastSweepSeconds, oldestDueSeconds } from "@huntloop/jobs";
import { localProductionRefusal, localRunAgainstProduction } from "@huntloop/db/production-guard";
import { LATEST_MIGRATION, isProductionDeployment, probeSchema, supabaseEnv } from "../../../lib/schema";
import {
  heartbeatBlocksHealth,
  heartbeatState,
  queueBlocksHealth,
  queueState,
  type HeartbeatState,
  type QueueState,
} from "../../../lib/queue-health";

/**
 * What this deployment is connected to, as booleans.
 *
 * Exists so "is huntloop.pro the real production?" is one request rather
 * than a dashboard tour: which commit is serving, whether the database is
 * configured and fully migrated, and which integrations have a key. The
 * go/no-go checklist in SETUP.md reads it.
 *
 * Never a value. Every field is `true`/`false` or a state name, except the
 * commit SHA and the Supabase host.
 *
 * PROD-007: the full report — which integrations and secrets are missing —
 * is a map of what is weak, so anyone else gets only `ok`, the version and
 * the commit. Send `Authorization: Bearer $CRON_SECRET` for the rest (the
 * production smoke check does).
 *
 * 200 when the core chain works (database migrated, jobs can authenticate,
 * site URL set, job queue moving), 503 otherwise — so an uptime monitor
 * pointed here alerts on a broken deployment, or a stopped engine, rather
 * than only on a dead one.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const has = (name: string) => Boolean(process.env[name]?.trim());

const DETAIL_HINT = "Send Authorization: Bearer $CRON_SECRET for the full report.";

export async function GET(request: Request) {
  const env = supabaseEnv();

  let database: "unconfigured" | "unreachable" | "none" | "partial" | "complete" =
    "unconfigured";
  if (env) {
    try {
      database = await probeSchema(env.url, env.key);
    } catch {
      database = "unreachable";
    }
  }

  const serviceKey = has("SUPABASE_SECRET_KEY") || has("SUPABASE_SERVICE_ROLE_KEY");

  /* Debt #19: a state, not the number, like every other field here. Probed
     only when there is a migrated database and a key to read it with; the
     missing pieces already fail the check on their own. Bounded at 3 s so a
     slow database makes the answer "unknown" rather than a hung monitor. */
  let queue: QueueState = "unchecked";
  /* V-15: the queue's lag cannot see ticks that stopped on a quiet queue, so
     the age of the last sweep is read beside it. Same bound, same reasoning. */
  let heartbeat: HeartbeatState = "unchecked";
  if (database === "complete" && serviceKey) {
    const [lag, since] = await Promise.all([
      withinProbeBudget(oldestDueSeconds()),
      withinProbeBudget(lastSweepSeconds()),
    ]);
    queue = queueState(lag);
    heartbeat = heartbeatState(since);
  }

  /* PROD-010: say so, loudly, when a local process is reading the production
     database. The engine routes refuse to run in this state; health is where
     a developer notices why. */
  const localAgainstProduction = localRunAgainstProduction();

  const report = {
    environment: process.env.VERCEL_ENV ?? "local",
    ...(localAgainstProduction
      ? { warning: localProductionRefusal("run the engine or seed from here") }
      : {}),
    version: VERSION,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || null,
    database: {
      host: env ? new URL(env.url).host : null,
      schema: database,
      requiredMigration: LATEST_MIGRATION,
      serviceKey,
    },
    jobs: {
      queue,
      heartbeat,
      cronSecret: has("CRON_SECRET"),
      inngest: has("INNGEST_SIGNING_KEY") && has("INNGEST_EVENT_KEY"),
    },
    credentialEncryption: has("MAILBOX_ENCRYPTION_KEY"),
    integrations: {
      anthropic: has("ANTHROPIC_API_KEY"),
      apollo: has("APOLLO_API_KEY"),
      enrichment: has("ENRICHMENT_API_KEY"),
      emailVerification: has("EMAIL_VERIFICATION_API_KEY"),
      pageRendering: has("FIRECRAWL_API_KEY"),
      webSearch: has("EXA_API_KEY"),
      gmail: has("GOOGLE_CLIENT_ID") && has("GOOGLE_CLIENT_SECRET"),
      outlook: has("MICROSOFT_CLIENT_ID") && has("MICROSOFT_CLIENT_SECRET"),
      sentry: has("SENTRY_DSN") && has("NEXT_PUBLIC_SENTRY_DSN"),
      posthog: has("NEXT_PUBLIC_POSTHOG_KEY"),
      // Product email (invitations, join requests, the daily digest). Both are needed.
      email: has("RESEND_API_KEY") && has("EMAIL_FROM"),
      // The public contact form: an inbox to send to, and the email above to carry it.
      contactForm: contactFormOpen(),
    },
  };

  const ok =
    !localAgainstProduction &&
    database === "complete" &&
    report.database.serviceKey &&
    report.jobs.cronSecret &&
    !queueBlocksHealth(queue) &&
    !heartbeatBlocksHealth(heartbeat) &&
    report.credentialEncryption &&
    Boolean(report.siteUrl);

  const body = presentsCronSecret(request.headers.get("authorization"))
    ? { ok, production: isProductionDeployment(), ...report }
    : { ok, production: isProductionDeployment(), version: report.version, commit: report.commit, detail: DETAIL_HINT };
  return NextResponse.json(body, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}

/** A probe that has not answered in 3 s reads as unknown (null), never as healthy. */
function withinProbeBudget<T>(probe: Promise<T>): Promise<T | null> {
  return Promise.race([
    probe.catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
  ]);
}
