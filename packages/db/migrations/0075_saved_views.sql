-- 0075 — saved views for Opportunities and Companies (ML-25)
--
-- A saved view is a person's own named filter on one table screen: the
-- priority, product, search, stale toggle and sort they keep returning to.
-- It belongs to one person in one workspace. Sharing views with the team is
-- a later decision; nothing here reads another person's rows.
--
-- `state` is the screen's filter state, validated by the app before it is
-- written (`savedViewStateSchema` in apps/web/lib/validation.ts) and bounded
-- here by size, so a hand-made request cannot park a megabyte in it. Applying
-- a view only ever selects among values the screen already renders.
--
-- Not kept in auth user_metadata: that travels in every session token, and
-- a dozen views would bloat each request.

create table if not exists public.saved_views (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  page        text not null check (page in ('opportunities', 'companies')),
  name        text not null check (length(btrim(name)) between 1 and 60),
  state       jsonb not null default '{}'::jsonb
                check (jsonb_typeof(state) = 'object' and pg_column_size(state) <= 2048),
  created_at  timestamptz not null default now(),
  unique (user_id, org_id, page, name)
);

comment on table public.saved_views is
  'A person''s named filters on the Opportunities and Companies screens (0075, ML-25). Own rows only.';

create index if not exists saved_views_org_fk_idx on public.saved_views (org_id);

alter table public.saved_views enable row level security;

drop policy if exists saved_views_own_read on public.saved_views;
create policy saved_views_own_read on public.saved_views
  for select using (user_id = auth.uid() and org_id in (select public.user_org_ids()));

drop policy if exists saved_views_own_insert on public.saved_views;
create policy saved_views_own_insert on public.saved_views
  for insert with check (user_id = auth.uid() and org_id in (select public.user_org_ids()));

drop policy if exists saved_views_own_delete on public.saved_views;
create policy saved_views_own_delete on public.saved_views
  for delete using (user_id = auth.uid() and org_id in (select public.user_org_ids()));

-- No update policy: a view is saved again under its name or deleted.

-- Twenty views per person per screen. Counted in the database so two tabs
-- saving at once cannot pass a check made in the app.
create or replace function public.saved_views_cap()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if (select count(*) from public.saved_views
       where user_id = new.user_id and org_id = new.org_id and page = new.page) >= 20 then
    raise exception 'saved_views: at most 20 views per screen' using errcode = '23514';
  end if;
  return new;
end
$$;

drop trigger if exists saved_views_cap on public.saved_views;
create trigger saved_views_cap before insert on public.saved_views
  for each row execute function public.saved_views_cap();

revoke all on function public.saved_views_cap() from public;

create or replace function public.migration_0075_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
