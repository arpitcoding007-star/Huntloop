-- 0074 — read one Exchange notification (design/navigation/PLAN.md §5.6)
--
-- 0064 gave sessions one way to change `exchange_notifications`:
-- `exchange_mark_notifications_read(p_org)`, which reads every row a person
-- has in a workspace. That was right for the Exchange's own Updates page,
-- which marked everything read on a visit. The bell now lists Exchange rows
-- beside every other notification, and opening one should read that one,
-- not the rest: a decision still waiting must not lose its unread mark
-- because a message about something else was opened.
--
-- One function, the same shape as `notifications_mark_read` (0073): the
-- caller's own rows only, in a workspace they belong to; it returns how many
-- changed. The table keeps its select-only policy.

create or replace function public.exchange_mark_notification_read(p_org uuid, p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_count integer;
begin
  if auth.uid() is null or p_org not in (select public.user_org_ids()) then
    raise exception 'Not a member of this workspace.' using errcode = '42501';
  end if;
  update public.exchange_notifications
     set read_at = now()
   where user_id = auth.uid() and org_id = p_org and read_at is null
     and id = any (p_ids);
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

comment on function public.exchange_mark_notification_read(uuid, uuid[]) is
  'Marks the caller''s own Exchange notifications read, by id (0074). The whole-feed version is exchange_mark_notifications_read (0064).';

-- Signed-in sessions only; the function checks the caller and the workspace.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.exchange_mark_notification_read(uuid, uuid[]) from anon;
  end if;
end
$$;

create or replace function public.migration_0074_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
