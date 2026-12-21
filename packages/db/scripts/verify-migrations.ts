/**
 * Executes every migration in packages/db/migrations against a real Postgres
 * (PGlite — Postgres compiled to WASM), then asserts the invariants the
 * schema is supposed to enforce.
 *
 * This exists because the dangerous failures in this schema are not syntax
 * errors. They are policies that silently match nothing, CHECK constraints
 * that permit the row they were written to forbid, and an enum whose
 * declaration order quietly inverts an authorization test. None of that is
 * visible by reading the file; all of it fails loudly here.
 *
 * Each subject lives in `verify-migrations/`. `harness.ts` builds the
 * database; the subjects then run one after another, in this order, because
 * they share that one database and later sections read what earlier ones left.
 *
 *   npm run test:migrations --workspace @huntloop/db
 */
import { report } from "./verify-migrations/harness.ts";

for (const subject of [
  "invariants",
  /* DB-002: first after the invariants, so it reads the migrations' own
     functions before any block creates test objects. */
  "anon-definer",
  "tenancy",
  "sending",
  "hardening-0049-0051",
  "engine",
  "learning-0010",
  "budgets-and-queue-0011-0058",
  "exchange-0059-0069",
  "passes-0070-0072",
  "memory-0089",
  "projects-0090",
  "erasure-0093",
  "projects-0094",
  "site-reads-0095",
  "company-cap-0096",
  "web-render-0097",
  "ai-spend-0098",
  "resolve-sweep-0099",
  "switch-gates-0100",
  "audit-actions-0101",
  "professional-profile-0102",
  "knowledge-network-0103",
  "kn-channels-0104",
  "consent-0105",
  "agent-access-0106",
  "people-merge-0107",
  "outbound-0108",
  "outcomes-0109",
  "notifications-0073",
  "saved-views-0075",
  "notification-email-0076",
  "mfa-0077",
  "mfa-0088",
  "drop-unused-0078-0080",
  "learning-experiments-0081",
  "learning-loop-0082",
  "pipeline-0011-0017",
  "research-0016-0027",
  "rls-0030-0032",
  "loop-0035-0044",
  "data-request",
  "restore-check",
]) {
  await import(`./verify-migrations/${subject}.ts`);
}

report();
