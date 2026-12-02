-- ============================================================================
-- 0084 — Assistant runs (approvals recorded server-side) and per-person UI state
--
-- Redesign (SPEC §6.3, §4.2, screens 31–34, 13–14).
--
--   assistant_runs   One row per tool the assistant proposes that spends,
--                    sends or changes something. It records the estimate, the
--                    cap the person approved, who approved it and when, and
--                    the result. A long run survives navigation because its
--                    state is here, not in the browser. Conversations are NOT
--                    duplicated: `conversation_id` points at the existing
--                    `conversations` table (0004, 0041, 0045), which both the
--                    top-bar panel and Learn → AI Assistant read.
--
--   profiles.ui      Small per-person UI state: Hub expanded / collapsed /
--                    dismissed, assistant panel width and open state. Until
--                    this runs the app keeps the same state in localStorage.
--
-- NOT APPLIED. Written for the owner to apply (project rule).
-- ============================================================================

create table if not exists public.assistant_runs (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  conversation_id  uuid references public.conversations(id) on delete set null,
  tool             text not null check (length(tool) between 1 and 64),
  input            jsonb not null default '{}'::jsonb
                     check (jsonb_typeof(input) = 'object' and pg_column_size(input) <= 8192),
  estimate         jsonb not null default '{}'::jsonb
                     check (jsonb_typeof(estimate) = 'object'),
  cap              integer check (cap is null or cap >= 0),
  status           text not null default 'proposed'
                     check (status in ('proposed', 'approved', 'declined', 'running', 'done', 'failed', 'cancelled')),
  approved_by      uuid references auth.users(id) on delete set null,
  approved_at      timestamptz,
  result_ref       text,
  error            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check ((status in ('approved', 'running', 'done')) = (approved_at is not null) or status in ('failed', 'cancelled'))
);

comment on table public.assistant_runs is
  'Assistant tool runs that spend, send or change something, with the approval behind each (0084). Own rows only.';

create index if not exists assistant_runs_owner_idx
  on public.assistant_runs (org_id, user_id, created_at desc);
create index if not exists assistant_runs_conversation_idx
  on public.assistant_runs (conversation_id) where conversation_id is not null;
create index if not exists assistant_runs_user_fk_idx on public.assistant_runs (user_id);
create index if not exists assistant_runs_approved_by_fk_idx
  on public.assistant_runs (approved_by) where approved_by is not null;

-- A run may only point at a conversation in its own workspace (the 0047 guard).
drop trigger if exists assistant_runs_same_org on public.assistant_runs;
create trigger assistant_runs_same_org before insert or update on public.assistant_runs
  for each row execute function public.enforce_same_org_refs('conversation_id', 'conversations');

alter table public.assistant_runs enable row level security;

drop policy if exists assistant_runs_own_read on public.assistant_runs;
create policy assistant_runs_own_read on public.assistant_runs
  for select using (user_id = auth.uid() and org_id in (select public.user_org_ids()));

drop policy if exists assistant_runs_own_insert on public.assistant_runs;
create policy assistant_runs_own_insert on public.assistant_runs
  for insert with check (user_id = auth.uid() and public.has_org_role(org_id, 'member'));

-- Approving is the person's own act. The server action re-checks the plan
-- quota and the per-run cap before it moves a run to 'running'.
drop policy if exists assistant_runs_own_update on public.assistant_runs;
create policy assistant_runs_own_update on public.assistant_runs
  for update using (user_id = auth.uid() and org_id in (select public.user_org_ids()))
  with check (user_id = auth.uid() and org_id in (select public.user_org_ids()));
-- No delete policy: the record of what was approved is kept.

alter table public.profiles
  add column if not exists ui jsonb not null default '{}'::jsonb;

alter table public.profiles drop constraint if exists profiles_ui_small;
alter table public.profiles
  add constraint profiles_ui_small check (jsonb_typeof(ui) = 'object' and pg_column_size(ui) <= 4096);

comment on column public.profiles.ui is
  'Per-person UI state (0084): onboarding hub state, assistant panel width and open state. Never read by the server for decisions.';

create or replace function public.migration_0084_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
