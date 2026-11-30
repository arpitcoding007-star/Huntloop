---
description: >-
  How to rehearse restoring the production database into a throwaway project,
  prove the copy is whole and isolated, and record how long it took.
---

# The restore drill

> **Layer:** operations · **Audience:** the owner, or whoever holds the Supabase account · **Checked:** 1 Dec 2026

{% hint style="warning" %}
**Not yet run (1 Dec 2026).** No restore has been rehearsed (audit pass 22,
V-20). This page and `packages/db/scripts/restore-check.ts` are ready; the
drill itself needs the Supabase account, so the owner runs it.
{% endhint %}

Untested backups are a belief about backups. The drill turns
[DB-02 in the operations runbook](../OPERATIONS.md)
into a measured capability: one restore, end to end, into a project nobody
uses, with a number for how long it took.

## Before you start

- Supabase plan, backup type and retention recorded in DB-02's table.
- `psql` on the machine you run the check from.
- A second, empty Supabase project to restore into. **Never restore over
  production for a drill**: Supabase restores in place and overwrites.

## 1. Take the comparison counts from production

Run the check against production first. It is read-only (every statement
runs with `default_transaction_read_only=on`), so this writes nothing:

```bash
DATABASE_URL="postgres://…production…" npm run db:restore-check
```

Keep the `count` lines. They are what the restored copy is compared with.
The `must` lines should all say `ok`; if one does not, that is a finding about
production, not about the drill — stop and fix it first.

## 2. Restore into the throwaway project

Start a timer. In the Supabase dashboard, restore the newest daily backup (or
a point in time, if PITR is on) into the throwaway project. Write down the
backup's timestamp: that is the recovery point.

## 3. Check the copy

```bash
DATABASE_URL="postgres://…throwaway…" npm run db:restore-check
```

It checks, and exits 1 if any fails:

| Check | What a failure means |
|---|---|
| `schema-latest` | The backup predates the newest migration. Apply the missing ones in order (`npm run migrate --workspace @huntloop/db` with `DATABASE_URL` set to the copy), then re-run |
| `rls-on` | A tenant table came back without row-level security: every member could read every workspace |
| `views-invoker` | A view runs as its owner, not the caller, and so ignores row-level security |
| `same-org:*` | A row's parent belongs to another workspace — data crossed tenants |
| `orphan-memberships` | A membership points at a workspace that is not there |

Then compare the `count` lines with step 1. Fewer rows than production had
at the recovery point is a failed restore, however green the checks are.
Rows created after the recovery point are expected to be missing — that gap
is the recovery point objective, made visible.

## 4. Prove isolation on the copy

`npm test` proves the SQL is right; it does not prove this project is
configured right. Point the app at the copy (a local `.env.local` with the
throwaway project's URL and keys) and sign in as two people from two
workspaces: each must see only their own. Confirm the app uses the
`authenticated` role, never the service role, for page reads.

## 5. Record the result

Stop the timer. In DB-02's rehearsal list, record:

- the date, the backup's timestamp and the time from "start restore" to
  "check passes" (the measured recovery time);
- the `restore-check` output (both runs);
- anything you had to do by hand, so the next drill does not have to
  discover it again.

Then delete the throwaway project.

## What this does not cover

- Environment variables (Vercel), which no database backup holds.
- Storage objects, which Supabase backs up separately.
- A restore under live traffic. In a real incident, stop writes first
  (DB-02, step 1).
