/**
 * Report which migrations a live Supabase project has actually had applied.
 *
 *   node --experimental-strip-types packages/db/scripts/doctor.ts
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 *
 * `isSchemaApplied()` in the app probes one table — `organizations` — and that
 * is the right check for the question it asks ("is this a fresh project or a
 * migrated one?"). It is the wrong check for "is the schema complete", and the
 * difference is not hypothetical: this project was found with 0001–0004
 * applied and 0005 missing, which reports as fully live on every screen while
 * every model call refuses, because `consume_rate_limit()` does not exist.
 *
 * Migrations here are applied by hand in the Supabase SQL editor (SETUP.md
 * step 3), so there is no `schema_migrations` table to consult. This infers
 * the state from what each file creates, which is less precise than a ledger
 * and needs no privileges the app does not already have.
 *
 * Exit code is 1 when anything is missing, so it can gate a deploy script.
 */

import { readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { isProductionDatabase, runsOutsideVercel } from "../src/production-guard.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, "..", "migrations");
const repoRoot = path.resolve(here, "..", "..", "..");

function loadEnvLocal(): void {
  try {
    const text = readFileSync(
      path.join(repoRoot, "apps", "web", ".env.local"),
      "utf8",
    );
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
      if (!match?.[1]) continue;
      const value = (match[2] ?? "").trim().replace(/^["']|["']$/g, "");
      if (value && process.env[match[1]] === undefined) process.env[match[1]] = value;
    }
  } catch {
    // Absent is fine — the variables may already be exported.
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error(
    "\n✗ No Supabase credentials.\n" +
      "  Fill in NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY at\n" +
      "  apps/web/.env.local — see docs/developer/setup.md.\n",
  );
  process.exit(1);
}

/**
 * One representative object per migration — the last thing each file creates,
 * so a half-run file reports as missing rather than as applied.
 *
 * When a migration is added, add its row here and bump `LATEST_MIGRATION` in
 * apps/web/lib/schema.ts: that is what a production deployment checks before
 * it agrees to serve the app instead of a 503. `scripts/audit.mjs` (SCHEMA-01)
 * fails the build when either is missing.
 */
const MIGRATIONS: { file: string; probe: string; kind: "table" | "rpc" }[] = [
  { file: "0001_identity.sql", probe: "audit_logs", kind: "table" },
  { file: "0002_icp_sources_evidence.sql", probe: "source_events", kind: "table" },
  { file: "0003_companies_opportunities.sql", probe: "opportunity_scores", kind: "table" },
  { file: "0004_outreach_memory_learning.sql", probe: "outcomes", kind: "table" },
  { file: "0005_rate_limits.sql", probe: "consume_rate_limit", kind: "rpc" },
  { file: "0007_profiles_invites_accounting.sql", probe: "invitations", kind: "table" },
  { file: "0008_engine_columns.sql", probe: "requeue_stalled_jobs", kind: "rpc" },
  { file: "0009_service_role_surface.sql", probe: "check_quota_internal", kind: "rpc" },
  { file: "0010_learning_loop.sql", probe: "learning_findings", kind: "table" },
  { file: "0011_providers.sql", probe: "provider_breakers", kind: "table" },
  { file: "0012_entity_identity.sql", probe: "merge_candidates", kind: "table" },
  { file: "0013_icp_v2.sql", probe: "icp_versions", kind: "table" },
  { file: "0014_discovery.sql", probe: "discovery_results", kind: "table" },
  { file: "0015_competitors.sql", probe: "company_competitor_signals", kind: "table" },
  { file: "0016_contacts_scoring_v2.sql", probe: "human_overrides", kind: "table" },
  { file: "0017_outreach_safety.sql", probe: "contact_frequency", kind: "table" },
  { file: "0018_learning_targets.sql", probe: "discovery_performance", kind: "table" },
  { file: "0019_ops_views.sql", probe: "queue_pressure", kind: "table" },
  { file: "0020_evidence_v2.sql", probe: "flag_contradictions", kind: "rpc" },
  { file: "0022_evidence_dedupe.sql", probe: "evidence_citations", kind: "table" },
  { file: "0023_score_recompute.sql", probe: "score_recompute_requests", kind: "table" },
  { file: "0024_onboarding.sql", probe: "advance_onboarding", kind: "rpc" },
  { file: "0025_anonymous_research.sql", probe: "public_research", kind: "table" },
  { file: "0027_org_directory.sql", probe: "join_requests", kind: "table" },
  { file: "0028_signals_and_crm.sql", probe: "hubspot_connections", kind: "table" },
  { file: "0029_data_rights.sql", probe: "delete_own_account", kind: "rpc" },
  { file: "0030_create_organization.sql", probe: "create_organization", kind: "rpc" },
  { file: "0031_tenant_write_hardening.sql", probe: "migration_0031_applied", kind: "rpc" },
  { file: "0032_evidence_keys_and_provenance.sql", probe: "migration_0032_applied", kind: "rpc" },
  { file: "0033_send_claim_and_provider_ceiling.sql", probe: "migration_0033_applied", kind: "rpc" },
  { file: "0034_followup_requests.sql", probe: "migration_0034_applied", kind: "rpc" },
  { file: "0035_one_message_per_step.sql", probe: "migration_0035_applied", kind: "rpc" },
  { file: "0036_research_requests.sql", probe: "migration_0036_applied", kind: "rpc" },
  { file: "0037_daily_loop.sql", probe: "migration_0037_applied", kind: "rpc" },
  { file: "0038_discovery_backpressure.sql", probe: "migration_0038_applied", kind: "rpc" },
  { file: "0039_competitor_requests.sql", probe: "migration_0039_applied", kind: "rpc" },
  { file: "0040_brief_value_notifications.sql", probe: "notification_preferences", kind: "table" },
  { file: "0041_workspace_assistant.sql", probe: "migration_0041_applied", kind: "rpc" },
  { file: "0042_demand_intelligence.sql", probe: "demand_themes", kind: "table" },
  { file: "0043_learning_competitors_demand.sql", probe: "migration_0043_applied", kind: "rpc" },
  { file: "0044_personal_learning.sql", probe: "migration_0044_applied", kind: "rpc" },
  { file: "0045_assistant_conversations.sql", probe: "migration_0045_applied", kind: "rpc" },
  { file: "0046_usage_limit_privileges.sql", probe: "migration_0046_applied", kind: "rpc" },
  { file: "0047_security_leads.sql", probe: "migration_0047_applied", kind: "rpc" },
  { file: "0048_mailbox_readiness.sql", probe: "migration_0048_applied", kind: "rpc" },
  { file: "0049_soft_delete_propagation.sql", probe: "migration_0049_applied", kind: "rpc" },
  { file: "0050_atomic_spend_and_send_lanes.sql", probe: "migration_0050_applied", kind: "rpc" },
  { file: "0051_safety_record_integrity.sql", probe: "migration_0051_applied", kind: "rpc" },
  { file: "0052_reserve_cost_inbox_indexes_verified_domain.sql", probe: "migration_0052_applied", kind: "rpc" },
  { file: "0053_platform_pauses.sql", probe: "migration_0053_applied", kind: "rpc" },
  { file: "0054_fk_indexes_why_now_date_activation.sql", probe: "migration_0054_applied", kind: "rpc" },
  { file: "0055_status_checks.sql", probe: "migration_0055_applied", kind: "rpc" },
  { file: "0056_fair_claiming.sql", probe: "migration_0056_applied", kind: "rpc" },
  { file: "0057_icp_retires_discovery.sql", probe: "migration_0057_applied", kind: "rpc" },
  { file: "0058_activation_counts_real_replies.sql", probe: "migration_0058_applied", kind: "rpc" },
  { file: "0059_exchange_firewall.sql", probe: "migration_0059_applied", kind: "rpc" },
  { file: "0060_exchange_core.sql", probe: "migration_0060_applied", kind: "rpc" },
  { file: "0061_exchange_category_seed.sql", probe: "migration_0061_applied", kind: "rpc" },
  { file: "0062_exchange_phase2.sql", probe: "migration_0062_applied", kind: "rpc" },
  { file: "0063_exchange_intros.sql", probe: "migration_0063_applied", kind: "rpc" },
  { file: "0064_exchange_notifications.sql", probe: "migration_0064_applied", kind: "rpc" },
  { file: "0065_exchange_trust.sql", probe: "migration_0065_applied", kind: "rpc" },
  { file: "0066_exchange_audit_fixes.sql", probe: "migration_0066_applied", kind: "rpc" },
  { file: "0067_exchange_completion.sql", probe: "migration_0067_applied", kind: "rpc" },
  { file: "0068_exchange_scale.sql", probe: "migration_0068_applied", kind: "rpc" },
  { file: "0069_exchange_quotas.sql", probe: "migration_0069_applied", kind: "rpc" },
  { file: "0070_pass21_integrity.sql", probe: "migration_0070_applied", kind: "rpc" },
  { file: "0071_pass22_gaps.sql", probe: "migration_0071_applied", kind: "rpc" },
  { file: "0072_profile_picture.sql", probe: "migration_0072_applied", kind: "rpc" },
  { file: "0073_notifications.sql", probe: "migration_0073_applied", kind: "rpc" },
  { file: "0074_exchange_notification_read.sql", probe: "migration_0074_applied", kind: "rpc" },
  { file: "0075_saved_views.sql", probe: "migration_0075_applied", kind: "rpc" },
  { file: "0076_notification_email.sql", probe: "migration_0076_applied", kind: "rpc" },
  { file: "0077_mfa_enforcement.sql", probe: "migration_0077_applied", kind: "rpc" },
  { file: "0078_drop_unused_views.sql", probe: "migration_0078_applied", kind: "rpc" },
  { file: "0079_drop_provider_budget_for_org.sql", probe: "migration_0079_applied", kind: "rpc" },
  { file: "0080_drop_company_gaps.sql", probe: "migration_0080_applied", kind: "rpc" },
  { file: "0081_learning_experiments.sql", probe: "migration_0081_applied", kind: "rpc" },
  { file: "0082_learning_guardrails_drift_habits.sql", probe: "migration_0082_applied", kind: "rpc" },
  { file: "0083_objectives.sql", probe: "migration_0083_applied", kind: "rpc" },
  { file: "0084_assistant_runs_and_ui_state.sql", probe: "migration_0084_applied", kind: "rpc" },
  { file: "0085_profile_provenance.sql", probe: "migration_0085_applied", kind: "rpc" },
  { file: "0086_saved_lists.sql", probe: "migration_0086_applied", kind: "rpc" },
  { file: "0087_assistant_instructions.sql", probe: "migration_0087_applied", kind: "rpc" },
  { file: "0088_mfa_remaining_gates.sql", probe: "migration_0088_applied", kind: "rpc" },
  { file: "0089_ai_memory_controls.sql", probe: "migration_0089_applied", kind: "rpc" },
  { file: "0090_projects.sql", probe: "migration_0090_applied", kind: "rpc" },
  { file: "0091_product_profiles.sql", probe: "migration_0091_applied", kind: "rpc" },
  { file: "0092_project_refs_same_org.sql", probe: "migration_0092_applied", kind: "rpc" },
  { file: "0093_erasure_drops_plaintext_suppression.sql", probe: "migration_0093_applied", kind: "rpc" },
  { file: "0094_project_privacy.sql", probe: "migration_0094_applied", kind: "rpc" },
  { file: "0095_site_reads.sql", probe: "migration_0095_applied", kind: "rpc" },
  { file: "0096_company_cap_and_model_priority.sql", probe: "migration_0096_applied", kind: "rpc" },
  { file: "0097_web_render_capability.sql", probe: "migration_0097_applied", kind: "rpc" },
  { file: "0098_ai_spend_ceiling.sql", probe: "migration_0098_applied", kind: "rpc" },
  { file: "0099_resolve_sweep.sql", probe: "migration_0099_applied", kind: "rpc" },
  { file: "0100_exchange_switch_mfa_gates_external_key.sql", probe: "migration_0100_applied", kind: "rpc" },
  { file: "0101_audit_log_actions.sql", probe: "migration_0101_applied", kind: "rpc" },
  { file: "0102_professional_profile.sql", probe: "migration_0102_applied", kind: "rpc" },
  { file: "0103_knowledge_network_core.sql", probe: "migration_0103_applied", kind: "rpc" },
  { file: "0104_kn_documents_channels.sql", probe: "migration_0104_applied", kind: "rpc" },
  { file: "0105_consent_and_contribution.sql", probe: "migration_0105_applied", kind: "rpc" },
  { file: "0106_agent_access.sql", probe: "migration_0106_applied", kind: "rpc" },
  { file: "0107_people_merge.sql", probe: "migration_0107_applied", kind: "rpc" },
  { file: "0108_outbound_alerts.sql", probe: "migration_0108_applied", kind: "rpc" },
  { file: "0109_one_outcome_per_deal.sql", probe: "migration_0109_applied", kind: "rpc" },
];

/**
 * The list above must cover every file in `migrations/`, minus the ones that
 * create nothing PostgREST can see.
 *
 * Checked rather than trusted, because the failure is silent and this script
 * exists to prevent exactly that class of thing. For most of this project's
 * life the list stopped at `0005` while `0006`–`0010` existed, so
 * `db:doctor` printed "All 5 migrations applied" against a database missing
 * half its schema — a green tick asserting something nobody had checked, which
 * is the §7 failure this tool is supposed to catch in others.
 */
const UNPROBEABLE = new Set([
  "0006_prune_schedule.sql",
  "0021_competitor_evidence.sql",
  "0026_product_research.sql",
]);

/**
 * PostgREST publishes an OpenAPI document listing every table and function it
 * can see. One request answers the whole question, and it needs no rows.
 */
const response = await fetch(`${url}/rest/v1/`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});

/*
 * `process.exitCode` rather than `process.exit()` from here on. Node's HTTP
 * pool still holds a keep-alive socket at this point, and forcing exit on
 * Windows aborts inside libuv with an assertion instead of returning a status.
 * Setting the code and letting the script end does the same job calmly.
 */
if (!response.ok) {
  console.error(`\n✗ Could not reach the project: HTTP ${response.status}\n`);
  process.exitCode = 1;
}

const doc = response.ok
  ? ((await response.json()) as { paths?: Record<string, unknown> })
  : { paths: {} };

const exposed = new Set(
  Object.keys(doc.paths ?? {})
    .filter((p) => p !== "/")
    .map((p) => p.replace(/^\/(rpc\/)?/, "")),
);

console.log(`\nProject: ${new URL(url).host}\n`);
/* PROD-010: reading production from a laptop is allowed (this report only
   reads), but it should never be a surprise. */
if (runsOutsideVercel() && isProductionDatabase(url)) {
  console.log(
    "  ⚠ This is the PRODUCTION project, read from a local machine. The seed\n" +
      "    and the engine refuse to run here. Point apps/web/.env.local at a\n" +
      "    development project for everyday work.\n",
  );
}

let missing = 0;
/* Printed in file order rather than list order, so a reader comparing this
   output against the directory sees the same sequence. */
for (const m of [...MIGRATIONS].sort((a, b) => a.file.localeCompare(b.file))) {
  const applied = exposed.has(m.probe);
  if (!applied) missing++;
  console.log(
    `  [${(applied ? "ok" : "MISSING").padEnd(7)}] ${m.file.padEnd(34)} ` +
      `${m.kind === "rpc" ? "function" : "table"} ${m.probe}`,
  );
}

/*
 * Engine-only functions a session role can execute (0066). Asked of the live
 * database because the revokes run only where Supabase's roles exist, so no
 * test against a fresh Postgres can answer it.
 */
if (exposed.has("engine_only_exposed")) {
  const answer = await fetch(`${url}/rest/v1/rpc/engine_only_exposed`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: "{}",
  });
  const rows = answer.ok ? ((await answer.json()) as { function_name: string; role_name: string }[]) : null;
  if (rows === null) {
    console.log(`\n✗ Could not read function permissions: HTTP ${answer.status}\n`);
    process.exitCode = 1;
  } else if (rows.length) {
    console.log(`\n✗ Engine-only functions a session can execute:`);
    for (const r of rows) console.log(`    ${r.function_name}  →  ${r.role_name}`);
    console.log("");
    process.exitCode = 1;
  } else {
    console.log(`\n  [ok     ] no engine-only function is executable by anon or authenticated`);
  }
}

/*
 * 0006 is not in the list above, and cannot be. It creates no table and no
 * function of its own — it schedules `prune_rate_limits()` with pg_cron, and
 * `cron.job` is not reachable through PostgREST. `select * from cron.job` in
 * the SQL editor is the check; see the migration's own header.
 */
console.log(
  `  [${"?".padEnd(7)}] ${"0006_prune_schedule.sql".padEnd(34)} not visible here — run\n` +
    `            "select * from cron.job" in the SQL editor to confirm`,
);

/*
 * A migration on disk with no entry above would be invisible here — reported
 * as neither applied nor missing, which is the worst of the three answers.
 */
const onDisk = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql"));
const covered = new Set([...MIGRATIONS.map((m) => m.file), ...UNPROBEABLE]);
const unlisted = onDisk.filter((f) => !covered.has(f));
if (unlisted.length) {
  console.log(
    `\n✗ ${unlisted.length} migration${unlisted.length === 1 ? "" : "s"} on disk ` +
      `that this script does not check: ${unlisted.join(", ")}.\n` +
      `  Add an entry to MIGRATIONS in packages/db/scripts/doctor.ts, naming\n` +
      `  the last object the file creates. A tool that reports "all applied"\n` +
      `  while ignoring half the directory is worse than no tool.\n`,
  );
  process.exitCode = 1;
}

if (missing > 0) {
  console.log(
    `\n${missing} migration${missing === 1 ? "" : "s"} not applied.\n\n` +
      `Apply the missing files in order, in the Supabase SQL editor —\n` +
      `docs/developer/setup.md. Until 0005 is applied every model call refuses, and\n` +
      `says so as a limit rather than a failure.\n`,
  );
  if (process.argv.includes("--bundle")) await writeBundle();
  else console.log(`Run \`npm run db:doctor -- --bundle\` to get them as one paste.\n`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${MIGRATIONS.length} migrations applied.\n`);
}

/**
 * `--bundle`: every migration from the first missing one to the last, as one
 * file, in one transaction — so applying the backlog is one paste into the
 * SQL editor instead of seventeen, and cannot stop halfway.
 *
 * From the first *missing* file onward rather than only the missing ones:
 * the unprobeable files (0021, 0026) sit between probeable ones and depend on
 * them, and a file after a gap is not safely "applied" just because its probe
 * object exists. Every migration here is additive and was written to be
 * re-runnable against the state before it, which `test:migrations` checks.
 *
 * Written to `packages/db/pending-migrations.sql`, which is gitignored: it is
 * a snapshot of one database's state, not part of the schema.
 */
async function writeBundle(): Promise<void> {
  const { writeFile } = await import("node:fs/promises");
  const ordered = onDisk.filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  const firstMissing = [...MIGRATIONS]
    .sort((a, b) => a.file.localeCompare(b.file))
    .find((m) => !exposed.has(m.probe))?.file;
  if (!firstMissing) return;
  const files = ordered.slice(ordered.indexOf(firstMissing));

  const parts = files.map(
    (f) =>
      `\n-- ${"=".repeat(74)}\n-- ${f}\n-- ${"=".repeat(74)}\n\n` +
      readFileSync(path.join(migrationsDir, f), "utf8").trim() +
      "\n",
  );
  const out = path.join(here, "..", "pending-migrations.sql");
  await writeFile(
    out,
    `-- Huntloop — pending migrations for ${new URL(url!).host}\n` +
      `-- ${files[0]} through ${files[files.length - 1]} (${files.length} files).\n` +
      `-- Generated by \`npm run db:doctor -- --bundle\`. Paste into the Supabase\n` +
      `-- SQL editor and run once. One transaction: it applies completely or not\n` +
      `-- at all. Then run \`npm run db:doctor\` again to confirm.\n\n` +
      `begin;\n${parts.join("")}\ncommit;\n`,
  );
  console.log(`Wrote ${path.relative(repoRoot, out)} — ${files.length} files, ${files[0]} onward.\n`);
}
