-- 0100 — the Exchange off switch in the database, the rest of the two-step
-- sweep, and external ids keyed by object type (pass 24: SEC-006, SEC-007,
-- CRM-105)
--
-- ── SEC-006: the Exchange is off until the operator turns it on ────────────
--
-- `HUNTLOOP_EXCHANGE` only hides the screens. Its tables and functions stayed
-- live through PostgREST, so a member holding their own session token could
-- post needs and offerings and request introductions to other workspaces
-- while the owner believed the feature was off, and before its legal basis
-- (EX-1…EX-10) is decided.
--
-- `exchange_policy.enabled`, false by default, is now the switch:
--
--   · every Exchange function a person calls refuses while it is off, with
--     one check injected at the top of each body (plpgsql) or one condition
--     in its WHERE (the two SQL ones, which then return nothing);
--   · restrictive policies refuse session inserts, updates and deletes on
--     every exchange_* table while it is off.
--
-- The engine (no `auth.uid()`) and the service role are not affected: the
-- expiry and pruning sweeps keep running on whatever data exists.
--
-- To turn the Exchange on, both are needed: `HUNTLOOP_EXCHANGE=on` in the
-- deployment, and in SQL
--   update public.exchange_policy set enabled = true, updated_at = now();
--
-- ── SEC-007: the five definer gates 0088 did not reach ─────────────────────
--
-- co_member_ids (behind the profiles read policy), check_quota,
-- backlog_state_for_org, org_seats and consume_rate_limit check membership by
-- reading `memberships` directly, so a first-step (aal1) session of somebody
-- with an authenticator could list colleagues' names and emails and burn
-- workspace rate limits. Each now also requires `mfa_satisfied()`. Bodies
-- are copied from their latest definitions (0007, 0009, 0010, 0067, 0071);
-- `create or replace` keeps the existing grants.
--
-- ── CRM-105: one provider id per object type ───────────────────────────────
--
-- `external_ids` was unique on (org, provider, provider_id), so a HubSpot
-- company 123 and a HubSpot contact 123 overwrote each other's mapping. The
-- key now includes entity_type. Every writer's onConflict names the new key
-- in the same commit.

-- ── SEC-006 ────────────────────────────────────────────────────────────────

alter table public.exchange_policy
  add column if not exists enabled boolean not null default false;

comment on column public.exchange_policy.enabled is
  'The Exchange switch (0100). Off: every Exchange function a person calls refuses and sessions cannot write exchange_* tables. The app flag HUNTLOOP_EXCHANGE only shows the screens.';

-- True for the engine and the service role, and for a person only while the
-- Exchange is switched on.
create or replace function public.exchange_open()
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select auth.uid() is null
      or exists (select 1 from public.exchange_policy where enabled)
$$;

create or replace function public.exchange_require_open()
returns void
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.exchange_open() then
    raise exception 'The Exchange is switched off' using errcode = '42501';
  end if;
end;
$$;

-- The plpgsql functions a person calls: one line after the body's first
-- `begin`. Read from the catalogue rather than copied by hand, so eighteen
-- bodies are not restated; a body that does not take the line fails the
-- migration. (Some bodies were written with CRLF line ends, hence the \r.)
do $$
declare
  v_name text;
  v_oid  oid;
  v_def  text;
  v_new  text;
begin
  foreach v_name in array array[
    'exchange_attention', 'exchange_confirm_need', 'exchange_decide_intro',
    'exchange_intro_detail', 'exchange_intro_list', 'exchange_mark_intro_read',
    'exchange_mark_notification_read', 'exchange_mark_notifications_read',
    'exchange_market_demand', 'exchange_matched_cards', 'exchange_my_reports',
    'exchange_report', 'exchange_report_outcome', 'exchange_request_intro',
    'exchange_send_message', 'exchange_set_match_state', 'exchange_share_contact',
    'exchange_withdraw_intro'
  ] loop
    for v_oid in
      select p.oid from pg_proc p
       where p.pronamespace = 'public'::regnamespace and p.proname = v_name
    loop
      v_def := pg_get_functiondef(v_oid);
      if position('exchange_require_open' in v_def) > 0 then
        continue;
      end if;
      v_new := regexp_replace(
        v_def,
        '(\n[ \t\r]*begin[ \t\r]*\n)',
        '\1  perform public.exchange_require_open(); -- 0100: the Exchange switch' || chr(10),
        'i'
      );
      if v_new = v_def then
        raise exception '0100: % has no body to guard', v_name;
      end if;
      execute v_new;
    end loop;
    if not exists (
      select 1 from pg_proc p
       where p.pronamespace = 'public'::regnamespace and p.proname = v_name
    ) then
      raise exception '0100: % does not exist', v_name;
    end if;
  end loop;
end
$$;

-- The two SQL ones return nothing while the switch is off.
create or replace function public.exchange_my_suspension(p_org uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select s.reason from public.exchange_suspensions s
   where s.org_id = p_org and s.lifted_at is null and p_org in (select public.user_org_ids())
     and public.exchange_open()
$$;

create or replace function public.exchange_quotas(p_org uuid)
returns table(metric text, used bigint, quota bigint)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select m, public.exchange_quota_used(p_org, m), public.usage_limit(p_org, m)
    from unnest(array['intro_requests', 'needs_open']) m
   where p_org in (select public.user_org_ids())
     and public.usage_limit(p_org, m) is not null
     and public.exchange_open()
$$;

-- Session writes to every exchange_* table, refused while off. Restrictive,
-- so they narrow the existing permissive policies rather than widen them.
do $$
declare
  v_table text;
begin
  for v_table in
    select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace
       and c.relkind = 'r'
       and c.relname like 'exchange\_%'
       and c.relname <> 'exchange_policy'
  loop
    execute format('drop policy if exists exchange_switch_insert on public.%I', v_table);
    execute format('drop policy if exists exchange_switch_update on public.%I', v_table);
    execute format('drop policy if exists exchange_switch_delete on public.%I', v_table);
    execute format('create policy exchange_switch_insert on public.%I as restrictive for insert with check (public.exchange_open())', v_table);
    execute format('create policy exchange_switch_update on public.%I as restrictive for update using (public.exchange_open())', v_table);
    execute format('create policy exchange_switch_delete on public.%I as restrictive for delete using (public.exchange_open())', v_table);
  end loop;
end
$$;

-- ── SEC-007 ────────────────────────────────────────────────────────────────

create or replace function public.co_member_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select distinct m.user_id
  from public.memberships m
  where m.deleted_at is null
    and public.mfa_satisfied()  -- 0100
    and m.org_id in (
      select org_id from public.memberships
      where user_id = auth.uid() and deleted_at is null
    )
$$;

create or replace function public.check_quota(p_org uuid, p_metric text)
returns table(used bigint, quota bigint, allowed boolean)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select q.used, q.quota, q.allowed
  from public.check_quota_internal(p_org, p_metric) q
  where public.mfa_satisfied()  -- 0100
    and exists (
      select 1 from public.memberships m
      where m.org_id = p_org and m.user_id = auth.uid() and m.deleted_at is null
    )
$$;

create or replace function public.backlog_state_for_org(p_org uuid)
returns table(open_count bigint, cap bigint, saturated boolean)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select b.open_count, b.cap, b.saturated
  from public.backlog_state(p_org) b
  where public.mfa_satisfied()  -- 0100
    and exists (
      select 1 from public.memberships m
      where m.org_id = p_org and m.user_id = auth.uid() and m.deleted_at is null
    )
$$;

create or replace function public.org_seats(p_org uuid)
returns table(used bigint, quota bigint, allowed boolean)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with n as (
    select (select count(*) from public.memberships m where m.org_id = p_org and m.deleted_at is null)
         + (select count(*) from public.invitations i
             where i.org_id = p_org and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()) as used,
           public.usage_limit(p_org, 'seats') as quota
  )
  select n.used, n.quota, (n.quota is null or n.used < n.quota)
    from n
   where public.mfa_satisfied()  -- 0100
     and exists (select 1 from public.memberships m
                  where m.org_id = p_org and m.user_id = auth.uid() and m.deleted_at is null)
$$;

create or replace function public.consume_rate_limit(
  p_org uuid,
  p_action text,
  p_limit integer,
  p_window_seconds integer,
  p_per_user boolean default true
)
returns table(allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user   uuid := auth.uid();
  v_start  timestamptz;
  v_count  integer;
begin
  if v_user is null then
    raise exception 'consume_rate_limit requires an authenticated caller';
  end if;
  -- 0100: a first-step session of somebody with an authenticator cannot
  -- spend the workspace's allowance.
  if not public.mfa_satisfied() then
    raise exception 'consume_rate_limit: finish two-step sign-in first' using errcode = '42501';
  end if;
  -- Not a member → not entitled to this org's quota. Same reasoning as
  -- resolveMembership(): do not distinguish "no such org" from "not yours".
  if not exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = v_user and m.deleted_at is null
  ) then
    raise exception 'not a member of the requested organisation';
  end if;
  -- Floor to the window, so the window size is a free parameter.
  v_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  -- Two statements, not one with a CASE: ON CONFLICT can use a partial index
  -- as its arbiter only when the inserted row satisfies its predicate (0005).
  if p_per_user then
    insert into public.rate_limits (org_id, user_id, action, window_start, count)
    values (p_org, v_user, p_action, v_start, 1)
    on conflict (org_id, user_id, action, window_start) where user_id is not null
    do update set count = public.rate_limits.count + 1
    returning public.rate_limits.count into v_count;
  else
    insert into public.rate_limits (org_id, user_id, action, window_start, count)
    values (p_org, null, p_action, v_start, 1)
    on conflict (org_id, action, window_start) where user_id is null
    do update set count = public.rate_limits.count + 1
    returning public.rate_limits.count into v_count;
  end if;
  return query select
    v_count <= p_limit,
    greatest(p_limit - v_count, 0),
    v_start + make_interval(secs => p_window_seconds);
end;
$$;

-- ── CRM-105 ────────────────────────────────────────────────────────────────

alter table public.external_ids
  drop constraint if exists external_ids_org_id_provider_provider_id_key;
alter table public.external_ids
  drop constraint if exists external_ids_org_provider_type_id_key;
alter table public.external_ids
  add constraint external_ids_org_provider_type_id_key
  unique (org_id, provider, entity_type, provider_id);

-- ── Grants for the two new helpers ─────────────────────────────────────────
-- A signed-in session needs exchange_open() for the policies above; nobody
-- signed out has anything to ask it.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated')
     or not exists (select 1 from pg_roles where rolname = 'anon') then
    return;
  end if;
  revoke all on function public.exchange_open() from public, anon;
  revoke all on function public.exchange_require_open() from public, anon;
  grant execute on function public.exchange_open() to authenticated;
  grant execute on function public.exchange_require_open() to authenticated;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.exchange_open() to service_role;
    grant execute on function public.exchange_require_open() to service_role;
  end if;
end
$$;

create or replace function public.migration_0100_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
