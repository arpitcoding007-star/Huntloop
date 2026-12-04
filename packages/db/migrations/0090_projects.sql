-- ============================================================================
-- 0090 — Projects: a layer inside a workspace
--
-- A project groups the work for one line of business, client or market:
-- its products, who buys them, the sources and searches that find them, the
-- opportunities found, the campaigns that reach them, its lists, saved views,
-- competitors and assistant conversations, and its own AI memory.
--
-- What stays workspace-wide, on purpose: companies and people (one record per
-- real company, so the dedupe and the do-not-contact list hold), mailboxes,
-- suppressions, sending lanes, the team, billing, usage and the audit log.
--
-- Every workspace gets a default project ("Main") and every existing row is
-- moved into it, so nothing changes for anyone until they make a second one.
-- New rows that name no project are filled in by `fill_project_id`: from the
-- row's ICP, product, campaign or opportunity if it has one, otherwise the
-- default. A background job that knows nothing about projects therefore
-- still files its work in the right place.
--
-- Access (phase 5 of the projects plan): a project is open to the whole
-- workspace, or to its members only. That is enforced here, by one
-- RESTRICTIVE policy per project table, so no screen or job has to remember
-- to check it. Owners and admins see every project.
--
-- Memory: a `project` scope. Its `scope_id` is the project; the resolver
-- gives a project's notes only to that project's work.
--
-- NOT APPLIED. Written for the owner to apply (project rule).
-- ============================================================================

-- Not used as an enum literal anywhere in this file (it runs in one
-- transaction, where a new enum value cannot be used yet): policies compare
-- `scope::text`.
alter type memory_scope add value if not exists 'project';

create table if not exists public.projects (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 60),
  description  text check (description is null or length(description) <= 500),
  color        text not null default 'blue'
                 check (color in ('blue', 'teal', 'green', 'amber', 'red', 'violet', 'slate')),
  is_default   boolean not null default false,
  visibility   text not null default 'workspace' check (visibility in ('workspace', 'members')),
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  archived_at  timestamptz,
  -- The default project is where unlabelled work lands; hiding or archiving
  -- it would hide that work.
  constraint projects_default_open check (not is_default or (visibility = 'workspace' and archived_at is null))
);

comment on table public.projects is
  'A layer inside a workspace (0090): its products, ICPs, opportunities, campaigns, lists and memory. One default project per workspace.';

create unique index if not exists projects_one_default on public.projects (org_id) where is_default;
create unique index if not exists projects_name_unique on public.projects (org_id, lower(name)) where archived_at is null;
create index if not exists projects_org_idx on public.projects (org_id, created_at);
create index if not exists projects_created_by_fk_idx on public.projects (created_by) where created_by is not null;

create table if not exists public.project_members (
  project_id  uuid not null references public.projects(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  org_id      uuid not null references public.organizations(id) on delete cascade,
  added_by    uuid references auth.users(id) on delete set null,
  added_at    timestamptz not null default now(),
  primary key (project_id, user_id)
);

comment on table public.project_members is
  'Who may see a members-only project (0090). Owners and admins see every project without a row here.';

create index if not exists project_members_user_fk_idx on public.project_members (user_id);
create index if not exists project_members_org_idx on public.project_members (org_id);
create index if not exists project_members_added_by_fk_idx on public.project_members (added_by) where added_by is not null;

-- ── Which projects the caller may see ─────────────────────────────────────
-- A set, evaluated once per statement (like `user_org_ids`), so a policy
-- written as `project_id in (select …)` costs one lookup, not one per row.
create or replace function public.accessible_project_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select p.id
  from public.projects p
  where p.org_id in (select public.user_org_ids())
    and (
      p.visibility = 'workspace'
      or public.has_org_role(p.org_id, 'admin')
      or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid())
    )
$$;

do $$
begin
  revoke execute on function public.accessible_project_ids() from public, anon;
  grant execute on function public.accessible_project_ids() to authenticated, service_role;
exception when undefined_object or undefined_function then null;
end $$;

-- The workspace's default project, made if it is missing (a workspace created
-- between this migration and its trigger, or by a restore).
create or replace function public.default_project_id(p_org uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_id uuid;
begin
  select id into v_id from public.projects where org_id = p_org and is_default;
  if v_id is null then
    insert into public.projects (org_id, name, is_default)
    values (p_org, 'Main', true)
    on conflict do nothing;
    select id into v_id from public.projects where org_id = p_org and is_default;
  end if;
  return v_id;
end;
$$;

do $$
begin
  revoke execute on function public.default_project_id(uuid) from public, anon, authenticated;
  grant execute on function public.default_project_id(uuid) to service_role;
exception when undefined_object or undefined_function then null;
end $$;

insert into public.projects (org_id, name, is_default)
select o.id, 'Main', true
from public.organizations o
where not exists (select 1 from public.projects p where p.org_id = o.id and p.is_default);

create or replace function public.organizations_default_project()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  perform public.default_project_id(new.id);
  return new;
end;
$$;

drop trigger if exists organizations_default_project on public.organizations;
create trigger organizations_default_project after insert on public.organizations
  for each row execute function public.organizations_default_project();

-- ── Filling and checking project_id ───────────────────────────────────────
-- From the row's ICP, product, campaign or opportunity when it names one,
-- else the default project. Then: the project must be in the row's
-- workspace, whoever is writing (the service role included).
create or replace function public.fill_project_id()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  r   jsonb := to_jsonb(new);
  pid uuid  := new.project_id;
begin
  if pid is null and r ->> 'icp_id' is not null then
    select project_id into pid from public.icps where id = (r ->> 'icp_id')::uuid and org_id = new.org_id;
  end if;
  if pid is null and r ->> 'product_id' is not null then
    select project_id into pid from public.products where id = (r ->> 'product_id')::uuid and org_id = new.org_id;
  end if;
  if pid is null and r ->> 'campaign_id' is not null then
    select project_id into pid from public.campaigns where id = (r ->> 'campaign_id')::uuid and org_id = new.org_id;
  end if;
  if pid is null and r ->> 'opportunity_id' is not null then
    select project_id into pid from public.opportunities where id = (r ->> 'opportunity_id')::uuid and org_id = new.org_id;
  end if;
  if pid is null then
    pid := public.default_project_id(new.org_id);
  end if;
  if not exists (select 1 from public.projects p where p.id = pid and p.org_id = new.org_id) then
    raise exception '%.project_id refers to a project in another workspace', tg_table_name using errcode = '42501';
  end if;
  new.project_id := pid;
  return new;
end;
$$;

-- ── project_id on every project table ─────────────────────────────────────
-- Order matters for the backfill: parents first, so a child copies its
-- parent's project (all "Main" today, but the rule is the rule).
do $$
declare
  t text;
begin
  foreach t in array array[
    'products', 'icps', 'opportunities', 'sources', 'discovery_queries',
    'campaigns', 'sequences', 'conversations', 'competitors', 'lists', 'saved_views'
  ] loop
    execute format('alter table public.%I add column if not exists project_id uuid references public.projects(id) on delete restrict', t);
    execute format(
      'update public.%I x set project_id = p.id from public.projects p where p.org_id = x.org_id and p.is_default and x.project_id is null', t);
    execute format('alter table public.%I alter column project_id set not null', t);
    execute format('create index if not exists %I on public.%I (project_id)', t || '_project_idx', t);

    execute format('drop trigger if exists %I on public.%I', t || '_fill_project', t);
    execute format(
      'create trigger %I before insert or update of project_id, org_id on public.%I for each row execute function public.fill_project_id()',
      t || '_fill_project', t);

    -- RESTRICTIVE: ANDed with the table's existing policies. A members-only
    -- project's rows are invisible, and unwritable, to anyone else.
    execute format('drop policy if exists %I on public.%I', t || '_project_access', t);
    execute format(
      'create policy %I on public.%I as restrictive for all using (project_id in (select public.accessible_project_ids())) with check (project_id in (select public.accessible_project_ids()))',
      t || '_project_access', t);
  end loop;
end $$;

-- A competitor is per project now: two projects may each track "Outreach".
drop index if exists public.competitors_name_idx;
create unique index if not exists competitors_name_idx
  on public.competitors (org_id, project_id, lower(name)) where deleted_at is null;
drop index if exists public.competitors_domain_idx;
create unique index if not exists competitors_domain_idx
  on public.competitors (org_id, project_id, domain) where domain is not null and deleted_at is null;

-- ── Memory ────────────────────────────────────────────────────────────────
-- A project note is readable and writable only by those who can see the
-- project. `scope::text` because the enum value is new in this transaction.
drop policy if exists memories_project_access on public.memories;
create policy memories_project_access on public.memories
  as restrictive for all
  using (scope::text <> 'project' or scope_id in (select public.accessible_project_ids()))
  with check (scope::text <> 'project' or scope_id in (select public.accessible_project_ids()));

-- ── Runs ──────────────────────────────────────────────────────────────────
alter table public.ai_runs
  add column if not exists project_id uuid references public.projects(id) on delete set null;
create index if not exists ai_runs_project_idx on public.ai_runs (project_id) where project_id is not null;

alter table public.ai_runs drop constraint if exists ai_runs_memory_mode_known;
alter table public.ai_runs
  add constraint ai_runs_memory_mode_known check (
    memory_mode is null or memory_mode in ('workspace', 'project', 'product', 'conversation', 'off')
  );

comment on column public.ai_runs.project_id is
  'The project the run worked in (0090), for spend by project. Null for runs outside a project.';

-- ── RLS on the new tables ─────────────────────────────────────────────────
alter table public.projects enable row level security;
alter table public.project_members enable row level security;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects
  for select using (id in (select public.accessible_project_ids()));

drop policy if exists projects_member_insert on public.projects;
create policy projects_member_insert on public.projects
  for insert with check (
    created_by = auth.uid() and not is_default and public.has_org_role(org_id, 'member')
  );

drop policy if exists projects_manage on public.projects;
create policy projects_manage on public.projects
  for update using (
    id in (select public.accessible_project_ids())
    and (created_by = auth.uid() or public.has_org_role(org_id, 'admin'))
  )
  with check (org_id in (select public.user_org_ids()));

-- No delete policy: `delete_project` moves the work out first.

drop policy if exists project_members_read on public.project_members;
create policy project_members_read on public.project_members
  for select using (project_id in (select public.accessible_project_ids()));

drop policy if exists project_members_manage on public.project_members;
create policy project_members_manage on public.project_members
  for all using (
    public.has_org_role(org_id, 'admin')
    or exists (select 1 from public.projects p where p.id = project_id and p.created_by = auth.uid())
  )
  with check (
    (public.has_org_role(org_id, 'admin')
      or exists (select 1 from public.projects p where p.id = project_id and p.created_by = auth.uid()))
    and exists (select 1 from public.projects p where p.id = project_id and p.org_id = project_members.org_id)
    and exists (select 1 from public.memberships m where m.org_id = project_members.org_id and m.user_id = project_members.user_id and m.deleted_at is null)
  );

-- One project's `default` flag and workspace cannot be changed by an update.
create or replace function public.projects_guard()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  if new.org_id is distinct from old.org_id or new.is_default is distinct from old.is_default then
    raise exception 'a project cannot change workspace or default' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists projects_guard on public.projects;
create trigger projects_guard before update on public.projects
  for each row execute function public.projects_guard();

-- ── Deleting a project ────────────────────────────────────────────────────
-- Its work moves to another project of the same workspace (the default when
-- none is named), then the project goes. Owners and admins only.
create or replace function public.delete_project(p_project uuid, p_move_to uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_org     uuid;
  v_default boolean;
  v_target  uuid;
  t         text;
begin
  select org_id, is_default into v_org, v_default from public.projects where id = p_project;
  if v_org is null then
    raise exception 'no such project' using errcode = 'P0002';
  end if;
  if not public.has_org_role(v_org, 'admin') then
    raise exception 'only an owner or admin can delete a project' using errcode = '42501';
  end if;
  if v_default then
    raise exception 'the default project cannot be deleted' using errcode = '42501';
  end if;
  v_target := coalesce(p_move_to, public.default_project_id(v_org));
  if v_target = p_project or not exists (select 1 from public.projects where id = v_target and org_id = v_org) then
    raise exception 'move the work to another project in this workspace' using errcode = '22023';
  end if;

  -- A competitor the target already tracks is merged away rather than
  -- refused by the per-project name index.
  update public.competitors c set deleted_at = now()
  where c.project_id = p_project and c.deleted_at is null
    and exists (
      select 1 from public.competitors d
      where d.project_id = v_target and d.deleted_at is null
        and (lower(d.name) = lower(c.name) or (c.domain is not null and d.domain = c.domain))
    );

  foreach t in array array[
    'products', 'icps', 'opportunities', 'sources', 'discovery_queries',
    'campaigns', 'sequences', 'conversations', 'competitors', 'lists', 'saved_views'
  ] loop
    execute format('update public.%I set project_id = $1 where project_id = $2', t) using v_target, p_project;
  end loop;
  update public.memories set scope_id = v_target where scope::text = 'project' and scope_id = p_project;
  delete from public.projects where id = p_project;
  return v_target;
end;
$$;

do $$
begin
  revoke execute on function public.delete_project(uuid, uuid) from public, anon;
  grant execute on function public.delete_project(uuid, uuid) to authenticated, service_role;
exception when undefined_object or undefined_function then null;
end $$;

create or replace function public.migration_0090_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
