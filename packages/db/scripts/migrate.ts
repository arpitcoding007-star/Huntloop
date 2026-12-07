/**
 * Apply the repository's migrations to a database, once each, in order (P1-6).
 *
 *   DATABASE_URL=postgres://… node --experimental-strip-types scripts/migrate.ts
 *
 * Migrations were applied by hand in the Supabase SQL editor, which is how
 * production ended up two migrations behind the code that needed them. This
 * keeps a ledger, `public.schema_migrations`, and applies only what is not in
 * it — each file and its ledger row in one transaction, so a failed migration
 * leaves no row and is retried next time, and a passed one is never re-run.
 *
 * ── An existing database ─────────────────────────────────────────────────
 *
 * A database migrated by hand has tables and no ledger. Applying from 0001 to
 * it would fail on the first `create table`, so the first run refuses until
 * `MIGRATIONS_BASELINE=NNNN` says which migrations it already has; those are
 * recorded without being run. `npm run db:doctor` reports the right number.
 *
 * ── Applied files are immutable (DB-004) ─────────────────────────────────
 *
 * Each ledger row keeps the SHA-256 of the file it applied (line endings
 * normalised, so a Windows checkout hashes like CI). A file edited after it
 * was applied is refused, loudly, instead of being skipped as "up to date"
 * while production drifts from the repository. A fix to an applied
 * migration goes in a new migration. A row from before checksums is
 * adopted: its file's hash is recorded on the next run.
 * `MIGRATIONS_ACCEPT_EDITED=0090_projects.sql,…` records the new hash of a
 * named file without running it, for the rare edit that changes nothing a
 * database would see (a comment), after someone has checked that it does not.
 *
 * Runs `psql`, which every CI runner has, rather than adding a driver.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface Executor {
  /** Run SQL and return the first column of each row, as text. */
  column(sql: string): Promise<string[]>;
  /** Run one migration file and record it with its checksum, in a single transaction. */
  apply(file: string, sql: string, checksum: string): Promise<void>;
}

const MIGRATION_FILE = /^\d{4}_.+\.sql$/;
const LEDGER = `create table if not exists public.schema_migrations (
  filename   text primary key,
  applied_at timestamptz not null default now()
)`;
const LEDGER_CHECKSUM = `alter table public.schema_migrations add column if not exists checksum text`;

/** SHA-256 of a migration's text, line endings normalised. */
export function checksum(sql: string): string {
  return createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
}

export class MigrationEdited extends Error {}

export async function listMigrations(dir: string): Promise<string[]> {
  return (await readdir(dir)).filter((f) => MIGRATION_FILE.test(f)).sort();
}

export class BaselineRequired extends Error {}

export async function plan(
  exec: Executor,
  files: string[],
  baseline: number | null,
  hashes: Map<string, string> = new Map(),
  acceptEdited: Set<string> = new Set(),
): Promise<string[]> {
  const hadTables = (await exec.column(`select to_regclass('public.organizations')::text`))[0];
  await exec.column(LEDGER);
  await exec.column(LEDGER_CHECKSUM);
  let applied = new Set(await exec.column(`select filename from public.schema_migrations`));

  /* DB-004: every applied file must still be the file that was applied. */
  if (applied.size && hashes.size) {
    const recorded = new Map(
      (await exec.column(`select filename || ':' || coalesce(checksum, '') from public.schema_migrations`)).map((line) => {
        const at = line.lastIndexOf(":");
        return [line.slice(0, at), line.slice(at + 1)] as const;
      }),
    );
    const edited: string[] = [];
    for (const [file, stored] of recorded) {
      const now = hashes.get(file);
      if (!now) continue;
      if (!stored || acceptEdited.has(file)) {
        await exec.column(`update public.schema_migrations set checksum = ${literal(now)} where filename = ${literal(file)}`);
      } else if (stored !== now) {
        edited.push(file);
      }
    }
    if (edited.length) {
      throw new MigrationEdited(
        `${edited.join(", ")} changed after ${edited.length === 1 ? "it was" : "they were"} applied. ` +
          "An applied migration is never edited: put the change in a new migration. If the edit changes " +
          "nothing a database sees (a comment), set MIGRATIONS_ACCEPT_EDITED to the file name to record its new checksum.",
      );
    }
  }

  if (applied.size === 0 && hadTables) {
    if (baseline === null) {
      throw new BaselineRequired(
        "This database has tables and no migration ledger: it was migrated by hand. " +
          "Set MIGRATIONS_BASELINE to the last migration it already has (npm run db:doctor reports it).",
      );
    }
    const known = files.filter((f) => Number(f.slice(0, 4)) <= baseline);
    for (const f of known) {
      const hash = hashes.get(f);
      await exec.column(
        `insert into public.schema_migrations (filename, checksum) values (${literal(f)}, ${hash ? literal(hash) : "null"}) on conflict do nothing`,
      );
    }
    applied = new Set(known);
  }

  return files.filter((f) => !applied.has(f));
}

export async function migrate(
  exec: Executor,
  dir: string,
  baseline: number | null,
  log: (line: string) => void = console.log,
  acceptEdited: Set<string> = new Set(),
): Promise<string[]> {
  const files = await listMigrations(dir);
  const texts = new Map<string, string>();
  for (const file of files) texts.set(file, await readFile(path.join(dir, file), "utf8"));
  const hashes = new Map([...texts].map(([file, sql]) => [file, checksum(sql)]));
  const todo = await plan(exec, files, baseline, hashes, acceptEdited);
  for (const file of todo) {
    log(`applying ${file}`);
    await exec.apply(file, texts.get(file)!, hashes.get(file)!);
  }
  log(todo.length ? `applied ${todo.length}` : "up to date");
  return todo;
}

export function literal(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function psql(url: string, dir: string): Executor {
  const run = (args: string[]) =>
    execFileSync("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", ...args], { encoding: "utf8" });
  return {
    async column(sql) {
      return run(["-At", "-c", sql]).split("\n").filter((l) => l.length > 0);
    },
    async apply(file, _sql, hash) {
      run([
        "--single-transaction",
        "-f", path.join(dir, file),
        "-c", `insert into public.schema_migrations (filename, checksum) values (${literal(file)}, ${literal(hash)})`,
      ]);
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");
  const raw = process.env.MIGRATIONS_BASELINE?.trim();
  const accept = new Set((process.env.MIGRATIONS_ACCEPT_EDITED ?? "").split(",").map((f) => f.trim()).filter(Boolean));
  try {
    await migrate(psql(url, dir), dir, raw ? Number(raw) : null, console.log, accept);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
