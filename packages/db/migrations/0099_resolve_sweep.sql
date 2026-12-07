-- 0099 · Every company gets the duplicate check, whatever created it
--        (audit pass 24, FLOW-003).
--
-- `resolve_entity` (the fuzzy second pass that proposes merges) was enqueued
-- by `discover_companies` only. Companies created by scans, CSV import,
-- Analyze, competitor prospecting or Exchange introductions never got it, so
-- their duplicates were scored and contacted twice. Server Actions do not
-- write `job_executions` (see apps/web/lib/data/engine.ts), so the fix is a
-- marker and a sweeper rather than an enqueue at each write:
--
--   · `resolve_checked_at` is stamped by `resolve_entity` when it has run;
--   · `schedule_resolutions` enqueues it for companies without the stamp,
--     oldest first, a bounded number per tick. Existing companies are swept
--     too, over the following ticks: they never had the check either.

alter table public.companies
  add column if not exists resolve_checked_at timestamptz;

create index if not exists companies_resolve_due_idx
  on public.companies (created_at)
  where resolve_checked_at is null and deleted_at is null and merged_into_id is null;

create or replace function public.migration_0099_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
