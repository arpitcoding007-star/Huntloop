/**
 * Builds the database every subject file tests: a PGlite with Supabase's
 * `auth` stubs, every migration applied in order, and the shared fixtures.
 * The checks' bookkeeping lives here too.
 */
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, "..", "..", "migrations");

/**
 * Supabase supplies `auth.users` and `auth.uid()`; PGlite does not. These are
 * the minimum stubs the migrations reference. `auth.uid()` reads a GUC so a
 * test can impersonate a user, which is exactly how PostgREST does it.
 */
const SUPABASE_STUBS = `
create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  -- Supabase sets this once the address is proven (magic link, OAuth). A
  -- fixture user is a confirmed one unless a test says otherwise.
  email_confirmed_at timestamptz default now()
);
create table if not exists auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, factor_type text not null default 'totp', status text not null default 'unverified', created_at timestamptz not null default now());
create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
`;

let failures = 0;
let checks = 0;

export function ok(name: string) {
  checks++;
  console.log(`  ✓ ${name}`);
}

export function fail(name: string, detail: unknown) {
  checks++;
  failures++;
  console.error(`  ✗ ${name}\n      ${String(detail).split("\n")[0]}`);
}

/** Asserts the statement is rejected — used for every CHECK constraint. */
export async function expectReject(db: PGlite, name: string, sql: string, params: unknown[] = []) {
  try {
    await db.query(sql, params);
    fail(name, "statement was ACCEPTED but should have been rejected");
  } catch {
    ok(name);
  }
}

/**
 * The same assertion, inside an open transaction.
 *
 * A raised error aborts the surrounding transaction, so every statement after
 * a plain `expectReject` fails with 25P02 rather than testing anything. That
 * turns one deliberate refusal into a cascade of false failures further down
 * the block. A savepoint scopes the abort to the statement being tested.
 */
export async function expectRejectTx(db: PGlite, name: string, sql: string, params: unknown[] = []) {
  await db.exec("savepoint expect_reject");
  try {
    await db.query(sql, params);
    fail(name, "statement was ACCEPTED but should have been rejected");
    await db.exec("release savepoint expect_reject");
  } catch {
    ok(name);
    await db.exec("rollback to savepoint expect_reject");
  }
}

export async function expectAccept(db: PGlite, name: string, sql: string, params: unknown[] = []) {
  try {
    await db.query(sql, params);
    ok(name);
  } catch (e) {
    fail(name, e);
  }
}

export const db = new PGlite();
await db.exec(SUPABASE_STUBS);

/**
 * A migration is a file named `NNNN_something.sql`. Nothing else is.
 *
 * The pattern is a filter rather than a convention nobody enforces: a file
 * beside the migrations that is not one (the directory once held a combined
 * paste of 0024–0027) must never be applied as if it were.
 */
const MIGRATION_FILE = /^\d{4}_.+\.sql$/;

// ── Run the migrations in order ────────────────────────────────────────────
const files = (await readdir(migrationsDir)).filter((f) => MIGRATION_FILE.test(f)).sort();
console.log(`\nRunning ${files.length} migrations`);
for (const f of files) {
  const sql = await readFile(path.join(migrationsDir, f), "utf8");
  try {
    await db.exec(sql);
    ok(f);
  } catch (e) {
    fail(f, e);
    console.error("\nMigrations failed; stopping.\n");
    process.exit(1);
  }
}

/* The shared fixtures put more people in a free workspace than its plan sells
   (0067 enforces that). The 0067 block sets its own limit. */
await db.query(`update plans set limits = limits || '{"seats": 1000}'::jsonb where id = 'free'`);

/* PERF-302's ratchet (asserted in the 0054 block). Counted here, on the
   migrations alone, because later blocks create test tables of their own. */
export const unindexedFkAfterMigrations = Number(
  (
    await db.query<{ n: number }>(
      `select count(*)::int as n
         from pg_constraint c
        where c.contype = 'f' and array_length(c.conkey, 1) = 1
          and c.connamespace = 'public'::regnamespace
          and not exists (select 1 from pg_index i
                           where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])`,
    )
  ).rows[0]?.n,
);

// ── Fixtures ───────────────────────────────────────────────────────────────
console.log("\nSeeding fixtures");
await db.exec(`
  insert into auth.users (id, email) values
    ('11111111-1111-1111-1111-111111111111', 'owner@a.test'),
    ('22222222-2222-2222-2222-222222222222', 'viewer@a.test'),
    ('33333333-3333-3333-3333-333333333333', 'owner@b.test');

  insert into organizations (id, name, slug) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Org A', 'org-a'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Org B', 'org-b');

  insert into memberships (org_id, user_id, role) values
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'owner'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'viewer'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '33333333-3333-3333-3333-333333333333', 'owner');

  insert into companies (id, org_id, canonical_domain, name) values
    ('c0000000-0000-0000-0000-00000000000a', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alphio.ai', 'Alphio AI'),
    ('c0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'northwind.co', 'Northwind');

  insert into opportunities (id, org_id, company_id, priority, priority_reason) values
    ('0bbbbbbb-0000-0000-0000-00000000000a', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
     'c0000000-0000-0000-0000-00000000000a', 'hot', 'Funding trigger 3 days old.'),
    ('0bbbbbbb-0000-0000-0000-00000000000b', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     'c0000000-0000-0000-0000-00000000000b', 'warm', 'Hiring signal.');
`);
ok("fixtures");

/* Shared by most subject files. */
export const ORG_A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
export const SUBJ = "c0000000-0000-0000-0000-00000000000a";

/** The closing line, and the exit code the suite reports. */
export function report(): never {
  console.log(
    `\n${failures === 0 ? "PASS" : "FAIL"} — ${checks - failures}/${checks} checks passed\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}
