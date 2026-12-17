/**
 * Does production answer? (TEST-103, audit pass 24)
 *
 *   node scripts/smoke-production.mjs https://huntloop.pro
 *
 * Run by .github/workflows/smoke.yml after every production deploy and every
 * hour. Exits 1, naming each problem, when:
 *   - the home page or the sign-in page does not answer 200;
 *   - /api/health does not answer with its JSON;
 *   - /api/health says the deployment is not healthy (ok: false). The parts
 *     that make it so are listed, so a red run says what to fix.
 *
 * Reads only public URLs and sends no credentials.
 */
/* global AbortSignal */
import { pathToFileURL } from "node:url";

/** What /api/health says is wrong, in words. Pure, for tests. */
export function healthProblems(body) {
  if (!body || typeof body !== "object" || typeof body.ok !== "boolean") return ["/api/health did not answer with its usual JSON"];
  if (body.ok) return [];
  /* PROD-007: without the secret, health says only ok/version/commit. */
  if (!body.jobs && !body.database) {
    return ["/api/health reports ok: false. Set the CRON_SECRET repository secret so this check can say why."];
  }
  const problems = [];
  const db = body.database ?? {};
  const jobs = body.jobs ?? {};
  if (body.warning) problems.push(String(body.warning));
  if (db.schema && db.schema !== "complete") problems.push(`the database schema is ${db.schema} (needs migration ${db.requiredMigration ?? "?"})`);
  if (db.serviceKey === false) problems.push("SUPABASE_SECRET_KEY is not set");
  if (jobs.cronSecret === false) problems.push("CRON_SECRET is not set, so the engine's tick is refused");
  if (jobs.heartbeat === "never") problems.push("the job engine has never run: no tick has reached production");
  else if (jobs.heartbeat && !["ok", "unchecked"].includes(jobs.heartbeat)) problems.push(`the job engine's heartbeat is ${jobs.heartbeat}`);
  if (jobs.queue && !["ok", "unchecked"].includes(jobs.queue)) problems.push(`the job queue is ${jobs.queue}`);
  if (body.credentialEncryption === false) problems.push("MAILBOX_ENCRYPTION_KEY is not set");
  if (!body.siteUrl) problems.push("NEXT_PUBLIC_SITE_URL is not set");
  if (problems.length === 0) problems.push("/api/health reports ok: false");
  return problems;
}

async function get(base, path, headers = {}) {
  const started = Date.now();
  try {
    const r = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "huntloop-smoke", ...headers } });
    const json = r.headers.get("content-type")?.includes("json") ? await r.json().catch(() => null) : null;
    return { status: r.status, ms: Date.now() - started, body: json };
  } catch (e) {
    return { status: 0, ms: Date.now() - started, body: null, error: e instanceof Error ? e.message : String(e) };
  }
}

async function main() {
  const base = (process.argv[2] || process.env.HUNTLOOP_URL || "").replace(/\/$/, "");
  if (!/^https?:\/\//.test(base)) {
    console.error("Usage: node scripts/smoke-production.mjs <origin>, e.g. https://huntloop.pro");
    process.exit(2);
  }
  const problems = [];
  for (const path of ["/", "/login"]) {
    const r = await get(base, path);
    console.log(`${path} → ${r.status} in ${r.ms} ms${r.error ? ` (${r.error})` : ""}`);
    if (r.status !== 200) problems.push(`${path} answered ${r.status || r.error}`);
  }
  const secret = process.env.CRON_SECRET?.trim();
  const health = await get(base, "/api/health", secret ? { authorization: `Bearer ${secret}` } : {});
  console.log(`/api/health → ${health.status} in ${health.ms} ms`);
  problems.push(...healthProblems(health.body));
  /* A public repository's Actions logs are public. The full health report and
     the named problems say which secrets and integrations are missing, which
     is exactly what PROD-007 keeps off the public endpoint, so a public log
     gets the count only. smoke.yml sets SMOKE_PUBLIC_LOG unless the
     repository is private; run this script locally for the detail. */
  const publicLog = process.env.SMOKE_PUBLIC_LOG === "true";
  if (health.body && !publicLog) console.log(JSON.stringify(health.body, null, 2).slice(0, 4000));
  if (problems.length) {
    if (publicLog) {
      console.log(
        `::error::Production is not healthy (${problems.length} problem${problems.length === 1 ? "" : "s"}). ` +
          `This log is public, so the detail is withheld: run node scripts/smoke-production.mjs ${base} locally with CRON_SECRET set.`,
      );
    } else {
      for (const p of problems) console.log(`::error::${p}`);
    }
    process.exit(1);
  }
  console.log("Production answers, and says it is healthy.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
