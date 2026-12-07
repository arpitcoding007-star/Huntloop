-- 0098 · A monthly ceiling on model spend, in money, checked atomically
--        (audit pass 24, AI-105).
--
-- The `ai_runs` quota counts runs. A research or qualification run at Opus
-- with page reading costs tens of cents and can reach a dollar or more, so
-- 3,000 runs on a $99 plan could cost several times the plan. And the run
-- quota was read, then the call made, then counted on success only: billed
-- failures were never counted, and parallel workers could all pass the same
-- read.
--
-- This adds a second meter beside `ai_runs`, in US cents:
--
--   · before a call, `reserve_ai_spend*` holds an estimate under a per-org
--     advisory lock, and refuses when the hold would pass the plan's
--     `ai_cost_cents` limit, so parallel calls cannot overshoot together;
--   · after it, `settle_ai_spend*` replaces the hold with what the call
--     actually cost, success or billed failure alike.
--
-- `ai_runs` stays as it is: it is what the usage screen shows as work done.
-- A plan with no `ai_cost_cents` key has no money ceiling (`usage_limit`
-- returns null), which is how every existing plan behaves until this seeds
-- one. `_internal` is the engine's (service_role); the plain names answer
-- only for an org the caller belongs to, like `check_quota` (0009).

create or replace function public.reserve_ai_spend_internal(p_org uuid, p_cents integer)
returns table (used bigint, "limit" bigint, allowed boolean)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_period text := to_char(now() at time zone 'utc', 'YYYY-MM');
  v_hold   bigint := greatest(coalesce(p_cents, 0), 0);
  v_used   bigint;
  v_limit  bigint;
  v_ok     boolean;
begin
  perform pg_advisory_xact_lock(hashtext('ai_cost_cents:' || p_org::text));

  v_limit := public.usage_limit(p_org, 'ai_cost_cents');
  select coalesce(c.used, 0) into v_used
    from public.usage_counters c
   where c.org_id = p_org and c.period = v_period and c.metric = 'ai_cost_cents';
  v_used := coalesce(v_used, 0);

  /* Refused only when the month is already at the ceiling or this hold
     would pass it. A plan without the key has no ceiling. */
  v_ok := v_limit is null or v_used + v_hold <= v_limit;

  if v_ok and v_hold > 0 then
    insert into public.usage_counters (org_id, period, metric, used)
    values (p_org, v_period, 'ai_cost_cents', v_hold)
    on conflict (org_id, period, metric)
      do update set used = public.usage_counters.used + v_hold, updated_at = now();
  end if;

  return query select v_used, v_limit, v_ok;
end;
$$;

-- The hold replaced by the real cost: `p_delta` = actual − held, negative
-- when the call cost less than the estimate. Never below zero.
create or replace function public.settle_ai_spend_internal(p_org uuid, p_delta integer)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_period text := to_char(now() at time zone 'utc', 'YYYY-MM');
begin
  if coalesce(p_delta, 0) = 0 then return; end if;
  perform pg_advisory_xact_lock(hashtext('ai_cost_cents:' || p_org::text));
  insert into public.usage_counters (org_id, period, metric, used)
  values (p_org, v_period, 'ai_cost_cents', greatest(p_delta, 0))
  on conflict (org_id, period, metric)
    do update set used = greatest(public.usage_counters.used + p_delta, 0), updated_at = now();
end;
$$;

-- The request path's versions: the same, for an org the caller belongs to.
create or replace function public.reserve_ai_spend(p_org uuid, p_cents integer)
returns table (used bigint, "limit" bigint, allowed boolean)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not exists (
    select 1 from public.memberships m
     where m.org_id = p_org and m.user_id = auth.uid() and m.deleted_at is null
  ) then
    return;
  end if;
  return query select * from public.reserve_ai_spend_internal(p_org, p_cents);
end;
$$;

create or replace function public.settle_ai_spend(p_org uuid, p_delta integer)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not exists (
    select 1 from public.memberships m
     where m.org_id = p_org and m.user_id = auth.uid() and m.deleted_at is null
  ) then
    return;
  end if;
  perform public.settle_ai_spend_internal(p_org, p_delta);
end;
$$;

revoke execute on function public.reserve_ai_spend_internal(uuid, integer) from public;
revoke execute on function public.settle_ai_spend_internal(uuid, integer) from public;
revoke execute on function public.reserve_ai_spend(uuid, integer) from public;
revoke execute on function public.settle_ai_spend(uuid, integer) from public;
do $$
begin
  revoke execute on function public.reserve_ai_spend_internal(uuid, integer) from anon, authenticated;
  revoke execute on function public.settle_ai_spend_internal(uuid, integer) from anon, authenticated;
  revoke execute on function public.reserve_ai_spend(uuid, integer) from anon;
  revoke execute on function public.settle_ai_spend(uuid, integer) from anon;
  grant execute on function public.reserve_ai_spend_internal(uuid, integer) to service_role;
  grant execute on function public.settle_ai_spend_internal(uuid, integer) to service_role;
  grant execute on function public.reserve_ai_spend(uuid, integer) to authenticated;
  grant execute on function public.settle_ai_spend(uuid, integer) to authenticated;
exception when undefined_object then null;
end $$;

-- ── starting ceilings (owner may change) ────────────────────────────────────
-- US cents of model cost per month: $5 on Free, $40 on Growth ($99), $120 on
-- Scale ($299). Only plans without the key, so an operator's number stays.
update public.plans set limits = limits || '{"ai_cost_cents": 500}'::jsonb
  where id = 'free' and not (limits ? 'ai_cost_cents');
update public.plans set limits = limits || '{"ai_cost_cents": 4000}'::jsonb
  where id = 'growth' and not (limits ? 'ai_cost_cents');
update public.plans set limits = limits || '{"ai_cost_cents": 12000}'::jsonb
  where id = 'scale' and not (limits ? 'ai_cost_cents');

create or replace function public.migration_0098_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
