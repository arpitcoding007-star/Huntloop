/**
 * Read-only checks for a restored database — ML-31, the restore drill.
 *
 *   DATABASE_URL=postgres://… node --experimental-strip-types packages/db/scripts/restore-check.ts
 *
 * Run it against the throwaway project a backup was restored into (the
 * runbook is docs/operations/restore-drill.md). It changes nothing: every
 * statement runs in a read-only transaction (`default_transaction_read_only`),
 * so pointing it at production by mistake costs a few counts and no writes.
 *
 * ── What it asks ─────────────────────────────────────────────────────────
 *
 * "Must" checks are the ones a restore can silently break and the app would
 * not notice until a tenant saw another tenant's data or a screen 503'd:
 * the schema reaching the newest migration, row-level security on every
 * tenant table, views that run as the caller, and rows whose parent sits in
 * a different workspace. Any failure exits 1.
 *
 * "Count" lines are for comparing with the same lines taken from production
 * just before the drill: a restore that returns fewer workspaces than the
 * backup should hold is a failed restore even when every invariant holds.
 *
 * Runs `psql`, like `migrate.ts`, rather than adding a driver. The checks are
 * exported so the migration suite runs them against a freshly migrated
 * database (verify-migrations/restore-check.ts): a check that fails on a
 * correct schema would make the drill cry wolf.
 */
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface RestoreCheck {
  id: string;
  /** must: a non-zero answer fails the drill. count: reported, compared by a person. */
  kind: "must" | "count";
  what: string;
  /** One number. For "must", the number of violations. */
  sql: string;
}

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

/** The newest migration's number, from the files — the same source the app's LATEST_MIGRATION follows. */
export function latestMigration(dir = migrationsDir): string {
  const files = readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  return files.at(-1)!.slice(0, 4);
}

/** Tenant child → parent pairs whose org_id must agree. */
const SAME_ORG: [child: string, fk: string, parent: string][] = [
  ["opportunities", "company_id", "companies"],
  ["people", "company_id", "companies"],
  ["contact_points", "person_id", "people"],
  ["company_triggers", "company_id", "companies"],
  ["enrollments", "campaign_id", "campaigns"],
  ["enrollments", "opportunity_id", "opportunities"],
  ["messages", "mailbox_id", "mailboxes"],
  ["source_documents", "source_id", "sources"],
];

const COUNTED = ["organizations", "memberships", "companies", "opportunities", "evidence", "people", "messages", "job_executions"];

export function restoreChecks(latest = latestMigration()): RestoreCheck[] {
  return [
    {
      id: "schema-latest",
      kind: "must",
      what: `the schema reaches migration ${latest} (its marker function exists)`,
      sql: `select case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.proname = 'migration_${latest}_applied') then 0 else 1 end`,
    },
    {
      id: "rls-on",
      kind: "must",
      what: "every public table with an org_id has row-level security on",
      sql: `select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
              and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)`,
    },
    {
      id: "views-invoker",
      kind: "must",
      what: "every public view with an org_id runs as the caller (security_invoker)",
      sql: `select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'v'
              and not coalesce(c.reloptions @> array['security_invoker=true'], false)
              and not coalesce(c.reloptions @> array['security_invoker=on'], false)
              and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)`,
    },
    ...SAME_ORG.map(([child, fk, parent]) => ({
      id: `same-org:${child}.${fk}`,
      kind: "must" as const,
      what: `${child} and their ${parent} are in the same workspace`,
      sql: `select count(*) from public.${child} x join public.${parent} y on y.id = x.${fk} where x.org_id <> y.org_id`,
    })),
    {
      id: "orphan-memberships",
      kind: "must",
      what: "every membership's workspace exists",
      sql: `select count(*) from public.memberships m where not exists (select 1 from public.organizations o where o.id = m.org_id)`,
    },
    ...COUNTED.map((table) => ({
      id: `count:${table}`,
      kind: "count" as const,
      what: `rows in ${table}`,
      sql: `select count(*) from public.${table}`,
    })),
  ];
}

export interface CheckResult {
  check: RestoreCheck;
  value: number | null;
  error: string | null;
  ok: boolean;
}

/** Runs every check through `scalar`; a check that errors is a failure, never a pass. */
export async function runRestoreChecks(scalar: (sql: string) => Promise<number>, checks = restoreChecks()): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  for (const check of checks) {
    try {
      const value = await scalar(check.sql);
      out.push({ check, value, error: null, ok: check.kind === "count" || value === 0 });
    } catch (e) {
      out.push({ check, value: null, error: e instanceof Error ? e.message.split("\n")[0]! : String(e), ok: false });
    }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("DATABASE_URL is not set. Point it at the database to check; nothing is written (docs/operations/restore-drill.md).");
    process.exit(1);
  }
  const scalar = async (sql: string) => {
    const text = execFileSync("psql", [url, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], {
      encoding: "utf8",
      env: { ...process.env, PGOPTIONS: "-c default_transaction_read_only=on" },
    });
    return Number(text.trim());
  };
  const results = await runRestoreChecks(scalar);
  for (const r of results) {
    const mark = r.check.kind === "count" ? "  count" : r.ok ? "  ok   " : "  FAIL ";
    console.log(`${mark} ${r.check.id.padEnd(34)} ${r.error ?? r.value}  — ${r.check.what}`);
  }
  const failed = results.filter((r) => !r.ok);
  console.log(failed.length ? `\n${failed.length} check(s) failed.` : "\nEvery invariant holds. Compare the counts with production's.");
  process.exit(failed.length ? 1 : 0);
}
