-- 0078 — drop four reporting views nothing reads
--
-- 0018 and 0019 created views for the learning loop and operations screens.
-- The app later computed the same figures itself (`lib/performance/compute.ts`
-- for Performance, `lib/data/spend.ts` for AI spend), and these four were
-- left with no reader: not the app, not the engine, not another view,
-- function or policy. The project inventory of 26 Nov 2026 (section 6)
-- listed them; the owner asked for them to be dropped on 1 Dec 2026.
--
--   angle_performance     (0018)  outcomes by message angle
--   persona_performance   (0018)  outcomes by contact persona
--   spend_by_period       (0019)  provider spend by day, week and month
--   pipeline_throughput   (0019)  opportunities entering each stage per week
--
-- Kept: `discovery_performance` (0018). The Sources page reads it for "Led
-- to" under each saved search (ML-21, `lib/data/hunt-source.ts`).
--
-- Views hold no data; every row they showed is still in its base table.
-- `restrict` (the default) is spelled out: if anything did depend on one of
-- these, the migration fails instead of dropping it too.

drop view if exists public.angle_performance restrict;
drop view if exists public.persona_performance restrict;
drop view if exists public.spend_by_period restrict;
drop view if exists public.pipeline_throughput restrict;

create or replace function public.migration_0078_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
