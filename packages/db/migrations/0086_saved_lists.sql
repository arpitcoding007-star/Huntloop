-- ============================================================================
-- 0086 — Saved lists of people or companies
--
-- Redesign (SPEC §7.2 #5, screen 58). Contacts → Saved lists. A list is either
--
--   static   a fixed set of members (an import, a hand-picked set), or
--   filter   a saved filter that is re-run when the list is opened.
--
-- Lists feed bulk drafting and export. Existing `saved_views` (0075) are
-- copied in as filter lists below; `saved_views` stays until the screens that
-- read it move over, so nothing anyone saved is lost.
--
-- Shared with the workspace by default (a list is team work), unlike saved
-- views, which were personal. Only the owner or an admin may change one.
--
-- NOT APPLIED. Written for the owner to apply (project rule).
-- ============================================================================

create table if not exists public.lists (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 80),
  entity      text not null check (entity in ('people', 'companies')),
  kind        text not null check (kind in ('static', 'filter')),
  filter      jsonb not null default '{}'::jsonb
                check (jsonb_typeof(filter) = 'object' and pg_column_size(filter) <= 4096),
  source      text check (source is null or source in ('import', 'saved_view', 'assistant', 'manual', 'inbox')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  check (kind = 'filter' or filter = '{}'::jsonb)
);

comment on table public.lists is
  'Named lists of people or companies, static or a saved filter (0086). Shared with the workspace.';

create unique index if not exists lists_name_unique
  on public.lists (org_id, lower(name)) where deleted_at is null;
create index if not exists lists_org_idx on public.lists (org_id, updated_at desc) where deleted_at is null;
create index if not exists lists_owner_fk_idx on public.lists (owner_id);

create table if not exists public.list_members (
  list_id     uuid not null references public.lists(id) on delete cascade,
  org_id      uuid not null references public.organizations(id) on delete cascade,
  person_id   uuid references public.people(id) on delete cascade,
  company_id  uuid references public.companies(id) on delete cascade,
  added_by    uuid references auth.users(id) on delete set null,
  added_at    timestamptz not null default now(),
  check ((person_id is null) <> (company_id is null))
);

create unique index if not exists list_members_person_unique
  on public.list_members (list_id, person_id) where person_id is not null;
create unique index if not exists list_members_company_unique
  on public.list_members (list_id, company_id) where company_id is not null;
create index if not exists list_members_org_idx on public.list_members (org_id, list_id);
create index if not exists list_members_person_fk_idx on public.list_members (person_id) where person_id is not null;
create index if not exists list_members_company_fk_idx on public.list_members (company_id) where company_id is not null;
create index if not exists list_members_added_by_fk_idx on public.list_members (added_by) where added_by is not null;

alter table public.lists enable row level security;
alter table public.list_members enable row level security;

drop policy if exists lists_tenant_read on public.lists;
create policy lists_tenant_read on public.lists
  for select using (org_id in (select public.user_org_ids()));
drop policy if exists lists_member_insert on public.lists;
create policy lists_member_insert on public.lists
  for insert with check (owner_id = auth.uid() and public.has_org_role(org_id, 'member'));
drop policy if exists lists_owner_update on public.lists;
create policy lists_owner_update on public.lists
  for update using (owner_id = auth.uid() or public.has_org_role(org_id, 'admin'))
  with check (org_id in (select public.user_org_ids()));

drop policy if exists list_members_tenant_read on public.list_members;
create policy list_members_tenant_read on public.list_members
  for select using (org_id in (select public.user_org_ids()));
drop policy if exists list_members_member_write on public.list_members;
create policy list_members_member_write on public.list_members
  for insert with check (public.has_org_role(org_id, 'member'));
drop policy if exists list_members_member_delete on public.list_members;
create policy list_members_member_delete on public.list_members
  for delete using (public.has_org_role(org_id, 'member'));

-- Members must belong to the list's workspace.
create or replace function public.list_members_same_org()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  if not exists (select 1 from public.lists l where l.id = new.list_id and l.org_id = new.org_id) then
    raise exception 'list member org mismatch';
  end if;
  if new.person_id is not null and not exists (select 1 from public.people p where p.id = new.person_id and p.org_id = new.org_id) then
    raise exception 'person not in this workspace';
  end if;
  if new.company_id is not null and not exists (select 1 from public.companies c where c.id = new.company_id and c.org_id = new.org_id) then
    raise exception 'company not in this workspace';
  end if;
  return new;
end $$;

-- Two triggers: the strict check above runs for every writer, the service
-- role included; the shared 0047 guard is the one verify-security-leads
-- looks for, so these references count as guarded like every other.
drop trigger if exists list_members_workspace_check on public.list_members;
create trigger list_members_workspace_check before insert or update on public.list_members
  for each row execute function public.list_members_same_org();
drop trigger if exists list_members_same_org on public.list_members;
create trigger list_members_same_org before insert or update on public.list_members
  for each row execute function public.enforce_same_org_refs(
    'list_id', 'lists', 'person_id', 'people', 'company_id', 'companies');

-- Saved views become filter lists of companies. Names are suffixed with the
-- page when two people used the same name.
insert into public.lists (org_id, owner_id, name, entity, kind, filter, source, created_at)
select v.org_id, v.user_id,
       left(v.name || case when count(*) over (partition by v.org_id, lower(v.name)) > 1
                           then ' (' || v.page || ', ' || substr(v.user_id::text, 1, 4) || ')' else '' end, 80),
       'companies', 'filter', v.state || jsonb_build_object('page', v.page), 'saved_view', v.created_at
from public.saved_views v
on conflict do nothing;

create or replace function public.migration_0086_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
