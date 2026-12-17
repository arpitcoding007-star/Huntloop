import { NextResponse, type NextRequest } from "next/server";
import { cronSecret, sweep, tick, TICK_DEFAULTS } from "@huntloop/jobs";
import { localProductionRefusal, localRunAgainstProduction } from "@huntloop/db/production-guard";
import { monitorEngineTick } from "../../../../lib/engine-monitor";
/* `===` on a secret leaks its prefix through timing; see lib/cron-auth.ts. */
import { safeEquals } from "../../../../lib/cron-auth";

/**
 * The heartbeat.
 *
 * A scheduler calls this: today the GitHub workflow `tick.yml`, because
 * `vercel.json` has no `crons` on the Hobby plan (see docs/operations/
 * heartbeat.md for the drivers). It claims a few
 * jobs from `job_executions`, runs them, and reports. Nothing about the work
 * lives here — this is the thing that *starts* a tick, and the queue is in
 * Postgres either way. That separation is what lets the same engine be driven
 * by Inngest instead without changing a handler.
 *
 * ── Why the secret is not optional ───────────────────────────────────────
 *
 * This endpoint runs work for every tenant. An unauthenticated version of it
 * is a way for anyone on the internet to make this deployment fetch arbitrary
 * URLs and spend its Anthropic budget, at whatever rate they can issue
 * requests. So a missing `CRON_SECRET` fails the request rather than skipping
 * the check: the alternative is a deployment that looks like it is working
 * and is wide open, which is the worst of the two failure modes because
 * nothing about it looks wrong.
 *
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically when
 * the variable is set on the project, so no configuration beyond the variable
 * itself is needed.
 *
 * ── Why it answers 200 on a job failure ──────────────────────────────────
 *
 * Because the *tick* succeeded. A cron platform reads the status code to
 * decide whether to alert, and a 500 for "one source's feed timed out" trains
 * people to ignore the alert — which is worse than no alert. Job failures are
 * in the body, and in `job_executions.error`, which is where a failure that
 * needs a human is actually looked for.
 */

/* Node, not Edge: the runner reaches `node:dns` and `node:net` to keep a scan
   from being pointed at a private address, and neither exists on Edge. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/**
 * Vercel's cap for a Hobby-plan function is 60s and for Pro is 300s. Asking
 * for 60 is the value that works on both; the runner's own deadline is set
 * from it below, so it stops claiming before the platform stops it.
 */
export const maxDuration = 60;

async function run(request: NextRequest) {
  const secret = cronSecret();
  if (!secret) {
    /* The reason goes to the server log, not the response: this route is
       public, and "which secret is missing" is configuration a stranger has
       no business reading (the same rule as /api/health, PROD-007). Still a
       503, so a scheduler pointed here fails visibly. */
    console.error(
      "[jobs/tick] CRON_SECRET is not set on this deployment, so the job runner cannot " +
        "authenticate its caller and refuses to run. Set it in the project's environment " +
        "variables: Vercel Cron then sends it automatically.",
    );
    return NextResponse.json(
      { error: "unavailable" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const presented = request.headers.get("authorization") ?? "";
  if (!safeEquals(presented, `Bearer ${secret}`)) {
    /* 404, not 401. A 401 confirms the endpoint exists and is worth guessing
       at, which is the same reasoning the org membership guard uses for its
       404-not-403 decision. */
    return new NextResponse("Not found", { status: 404 });
  }

  /* PROD-010: a laptop whose .env.local names the production project must not
     run the engine against real customers' data. After the secret check, so
     an unauthenticated caller still learns nothing about the deployment. */
  if (localRunAgainstProduction()) {
    return NextResponse.json(
      { error: localProductionRefusal("run the engine") },
      { status: 409, headers: { "cache-control": "no-store" } },
    );
  }

  /* The sweepers, enqueued rather than called. They are jobs like any other,
     so they are claimed, timed, retried and recorded in `job_executions` — and
     the idempotency keys mean a sweep still running from the last tick is not
     started again. See `sweep()` for why this is not inside `tick()`. */
  /* V-15: inside the engine monitor, so Sentry alerts when ticks stop arriving. */
  const report = await monitorEngineTick(async () => {
    await sweep();
    return tick({
      ...TICK_DEFAULTS,
      limit: tickLimit(request.nextUrl.searchParams.get("limit")),
      // A margin under `maxDuration`, so the runner declines to start a job it
      // cannot finish rather than being killed holding the lock on it.
      deadline: new Date(Date.now() + (maxDuration - 5) * 1000),
      worker: `vercel-${process.env.VERCEL_REGION ?? "local"}`,
    });
  });

  return NextResponse.json(report, {
    // Never cached, at any layer. A cached tick is a tick that did not happen.
    headers: { "cache-control": "no-store" },
  });
}

/** `?limit=` is caller-supplied: anything but a whole number from 1 to 25 falls back to the default. */
function tickLimit(raw: string | null): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 25 ? n : TICK_DEFAULTS.limit;
}

export const GET = run;
export const POST = run;

