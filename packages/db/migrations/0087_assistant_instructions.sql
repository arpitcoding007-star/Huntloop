-- ============================================================================
-- 0087 — Assistant instructions and permissions
--
-- Redesign (SPEC §6.5, screens 61–62). Learn → AI Assistant.
--
--   assistant_instructions   Standing instructions in a person's own words.
--                            user_id set: only that person. user_id null: the
--                            whole workspace, written by an admin. A person's
--                            own instruction wins where the two conflict.
--                            Learned preferences are NOT stored here: they stay
--                            in `memories` (0044), so nothing is held twice.
--
--   organizations.assistant_permissions
--                            What the assistant may do without asking. Sending
--                            and changing settings are never allowed without
--                            approval whatever this says: the server enforces
--                            that independently (lib/assistant/permissions.ts).
--
-- NOT APPLIED. Written for the owner to apply (project rule). Until it runs
-- the screens show the defaults and the instruction box is read-only.
-- ============================================================================

create table if not exists public.assistant_instructions (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete cascade,
  body        text not null check (length(btrim(body)) between 1 and 2000),
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now()
);

comment on table public.assistant_instructions is
  'Standing instructions for the assistant (0087). user_id null = workspace-wide, admins only.';

create unique index if not exists assistant_instructions_one_per_scope
  on public.assistant_instructions (org_id, coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists assistant_instructions_user_fk_idx
  on public.assistant_instructions (user_id) where user_id is not null;
create index if not exists assistant_instructions_updated_by_fk_idx
  on public.assistant_instructions (updated_by) where updated_by is not null;

alter table public.assistant_instructions enable row level security;

drop policy if exists assistant_instructions_read on public.assistant_instructions;
create policy assistant_instructions_read on public.assistant_instructions
  for select using (
    org_id in (select public.user_org_ids()) and (user_id is null or user_id = auth.uid())
  );

drop policy if exists assistant_instructions_write_own on public.assistant_instructions;
create policy assistant_instructions_write_own on public.assistant_instructions
  for all using (user_id = auth.uid() and org_id in (select public.user_org_ids()))
  with check (user_id = auth.uid() and org_id in (select public.user_org_ids()));

drop policy if exists assistant_instructions_write_workspace on public.assistant_instructions;
create policy assistant_instructions_write_workspace on public.assistant_instructions
  for all using (user_id is null and public.has_org_role(org_id, 'admin'))
  with check (user_id is null and public.has_org_role(org_id, 'admin'));

alter table public.organizations
  add column if not exists assistant_permissions jsonb not null
    default '{"spend_without_asking": 5, "draft": true, "organize": true}'::jsonb;

alter table public.organizations drop constraint if exists organizations_assistant_permissions_shape;
alter table public.organizations
  add constraint organizations_assistant_permissions_shape check (
    jsonb_typeof(assistant_permissions) = 'object' and pg_column_size(assistant_permissions) <= 1024
  );

comment on column public.organizations.assistant_permissions is
  'What the assistant may do without asking (0087). Sending and settings changes always ask, whatever this says.';

create or replace function public.migration_0087_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
