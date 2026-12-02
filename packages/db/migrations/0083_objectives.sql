-- ============================================================================
-- 0083 — Objectives: what a person wants Huntloop for, as many as they like
--
-- Redesign (design/redesign/SPEC.md §3, screens 07–08). Onboarding now asks
-- one multi-select question, "What do you want to do?", instead of a single
-- first job (K1) followed by at most two goals (0024, 0044). The answer only
-- orders Home, the Onboarding Hub and the starting actions; it never hides a
-- feature.
--
-- `goals` stays, and stays capped at two: the scheduler and older readers
-- read it. The app derives it from the objectives (the first two that map to
-- a loop stage) and writes both, so the two never disagree.
--
-- NOT APPLIED. Written for the owner to apply (project rule). The app reads
-- and writes `objectives` defensively and falls back to `goals` until this
-- runs.
-- ============================================================================

alter table public.profiles
  add column if not exists objectives text[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_objectives_known;
alter table public.profiles
  add constraint profiles_objectives_known check (
    cardinality(objectives) <= 8
    and objectives <@ array[
      'find_customers', 'research', 'work_list', 'find_contacts',
      'write_outreach', 'whats_working', 'buy', 'sell'
    ]::text[]
  );

comment on column public.profiles.objectives is
  'What this person wants Huntloop for (0083). Orders Home and the Hub. profiles.goals is derived from it (top two loop stages).';

alter table public.organizations
  add column if not exists objectives text[] not null default '{}';

alter table public.organizations drop constraint if exists organizations_objectives_known;
alter table public.organizations
  add constraint organizations_objectives_known check (
    cardinality(objectives) <= 8
    and objectives <@ array[
      'find_customers', 'research', 'work_list', 'find_contacts',
      'write_outreach', 'whats_working', 'buy', 'sell'
    ]::text[]
  );

comment on column public.organizations.objectives is
  'The creator''s objectives when the workspace was made (0083). organizations.goals stays what the scheduler reads.';

create or replace function public.migration_0083_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
