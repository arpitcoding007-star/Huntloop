-- ============================================================================
-- 0089 — AI memory controls
--
-- What every AI feature may remember, decided in one place
-- (`packages/db/src/ai-context.ts`) from three layers, the most restrictive
-- winning:
--
--   ai_memory_settings, user_id null   The workspace's limit, set by an admin.
--                                      Per task, with a default.
--   ai_memory_settings, user_id set    A person's own choice, never above
--                                      the workspace's limit.
--   the request itself                 "Don't use memory for this one."
--
-- Modes, most to least: workspace > product > conversation > off.
--   workspace     everything that applies: the workspace's notes, the
--                 person's own, the account's, the deal's, the product's.
--   product       only the chosen product's notes, the person's own style
--                 and the deal in hand; the workspace-wide notes stay out.
--   conversation  nothing stored; a chat still reads its own thread.
--   off           nothing stored and no thread: each request stands alone.
--
-- Also:
--   memory_scope 'product'   a memory about one product (scope_id =
--                            products.id). The read policy from 0044 already
--                            covers it: every non-personal scope is readable
--                            by members of the workspace.
--   ai_runs.applied_memory_ids / memory_mode
--                            which memories a run was given and under which
--                            mode, so "why did it write that?" has an answer
--                            for every AI feature, not only drafts (0044 put
--                            the same column on messages and
--                            conversation_messages).
--
-- NOT APPLIED. Written for the owner to apply (project rule). Until it runs
-- the app reads every mode as "workspace" (today's behaviour), saves nothing
-- on the settings page, and records no provenance on ai_runs.
-- ============================================================================

alter type public.memory_scope add value if not exists 'product';

create table if not exists public.ai_memory_settings (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete cascade,
  policy      jsonb not null default '{}'::jsonb,
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now(),
  constraint ai_memory_settings_policy_shape check (
    jsonb_typeof(policy) = 'object' and pg_column_size(policy) <= 2048
  )
);

comment on table public.ai_memory_settings is
  'What AI features may remember (0089). user_id null = the workspace limit, admins only; user_id set = that person''s choice, never above the limit.';

create unique index if not exists ai_memory_settings_one_per_scope
  on public.ai_memory_settings (org_id, coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists ai_memory_settings_user_fk_idx
  on public.ai_memory_settings (user_id) where user_id is not null;
create index if not exists ai_memory_settings_updated_by_fk_idx
  on public.ai_memory_settings (updated_by) where updated_by is not null;

alter table public.ai_memory_settings enable row level security;

/* Everyone in the workspace reads the workspace limit (the settings page
   shows it, and every AI call applies it); a person's own row is theirs. */
drop policy if exists ai_memory_settings_read on public.ai_memory_settings;
create policy ai_memory_settings_read on public.ai_memory_settings
  for select using (
    org_id in (select public.user_org_ids()) and (user_id is null or user_id = auth.uid())
  );

drop policy if exists ai_memory_settings_write_own on public.ai_memory_settings;
create policy ai_memory_settings_write_own on public.ai_memory_settings
  for all using (user_id = auth.uid() and org_id in (select public.user_org_ids()))
  with check (user_id = auth.uid() and org_id in (select public.user_org_ids()));

drop policy if exists ai_memory_settings_write_workspace on public.ai_memory_settings;
create policy ai_memory_settings_write_workspace on public.ai_memory_settings
  for all using (user_id is null and public.has_org_role(org_id, 'admin'))
  with check (user_id is null and public.has_org_role(org_id, 'admin'));

alter table public.ai_runs
  add column if not exists applied_memory_ids uuid[] not null default '{}',
  add column if not exists memory_mode text;

alter table public.ai_runs drop constraint if exists ai_runs_memory_mode_known;
alter table public.ai_runs
  add constraint ai_runs_memory_mode_known check (
    memory_mode is null or memory_mode in ('workspace', 'product', 'conversation', 'off')
  );

comment on column public.ai_runs.applied_memory_ids is
  'The memories this run was given (0089). Empty when none applied or memory was off.';
comment on column public.ai_runs.memory_mode is
  'The memory mode the run ran under (0089): workspace, product, conversation or off. Null for runs from before 0089 and for tasks that read no memory.';

create or replace function public.migration_0089_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
