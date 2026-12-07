-- 0097 · Page rendering is a provider capability with its own allowance,
--        and company.signals can record its credential status
--
-- The web-reading plan's phase 4 and 5 (docs/decisions/web-reading.md;
-- corrections in audit/pass-24/08_WEB_READING.md).
--
-- ── provider_accounts.capability ─────────────────────────────────────────
--
-- 0011 listed five capabilities and nothing since widened it, so
-- `verifyCredentials()` failed its upsert for `company.signals` on every
-- check and only logged a warning: Apollo's signals credential status was
-- never recorded. The check now lists every capability in
-- `packages/providers/src/contract.ts`: the six, plus `web.render`
-- (a JavaScript page rendered by a vendor's browser) and `web.search`
-- (reserved for semantic company search; no adapter yet).
--
-- ── A plan allowance per kind of credit ──────────────────────────────────
--
-- Every provider's monthly ceiling came from the plan's `enrich` allowance
-- (0033, 0047). A rendered page is not an enrichment and is priced
-- differently, so a renderer now reads the plan's `render` allowance
-- instead. The two-argument `provider_budget_state` and the three-argument
-- `reserve_provider_credit` are unchanged (they mean `enrich`); a four-
-- argument `reserve_provider_credit` takes the metric. They are overloads
-- with no shared defaults, so PostgREST can always tell them apart by their
-- named arguments.
--
-- The plan numbers below are starting points the owner may change in
-- `plans.limits`: an operator edit, no migration. A plan without the key
-- falls back to 25 a month, the same floor as `enrich`.

-- ── capability check ────────────────────────────────────────────────────────
alter table public.provider_accounts
  drop constraint if exists provider_accounts_capability_check;

alter table public.provider_accounts
  add constraint provider_accounts_capability_check check (capability in (
    'company.search', 'company.enrich', 'person.search', 'person.match',
    'email.verify', 'company.signals', 'web.render', 'web.search'
  ));

-- ── budget by metric ────────────────────────────────────────────────────────
create or replace function public.provider_budget_state(
  p_org      uuid,
  p_provider text,
  p_metric   text
)
returns table (used bigint, "limit" bigint, remaining bigint, allowed boolean)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with counter as (
    select u.used
    from public.usage_counters u
    where u.org_id = p_org
      and u.period = to_char(now(), 'YYYY-MM')
      and u.metric = 'provider_credits:' || p_provider
  ),
  account_cap as (
    select min(a.monthly_credit_limit) as lim
    from public.provider_accounts a
    where a.org_id = p_org
      and a.provider = p_provider
      and a.deleted_at is null
      and a.monthly_credit_limit is not null
  ),
  plan_cap as (
    select coalesce(public.usage_limit(p_org, coalesce(nullif(p_metric, ''), 'enrich')), 25) as lim
  ),
  cap as (
    -- 0047's rule: an admin's account limit can only lower the plan's ceiling.
    select least(coalesce((select lim from account_cap), (select lim from plan_cap)),
                 (select lim from plan_cap)) as lim
  )
  select
    coalesce((select used from counter), 0)::bigint,
    (select lim from cap)::bigint,
    greatest((select lim from cap) - coalesce((select used from counter), 0), 0)::bigint,
    coalesce((select used from counter), 0) < (select lim from cap);
$$;

create or replace function public.reserve_provider_credit(
  p_org      uuid,
  p_provider text,
  p_credits  integer,
  p_metric   text
)
returns table (used bigint, "limit" bigint, remaining bigint, allowed boolean)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_state record;
  v_cost  integer := greatest(coalesce(p_credits, 1), 1);
  v_ok    boolean;
begin
  -- The same lock as the three-argument version: one counter per provider.
  perform pg_advisory_xact_lock(hashtext('provider_credits:' || p_org::text || ':' || p_provider));

  select s.used, s."limit", s.remaining, s.allowed
    into v_state
    from public.provider_budget_state(p_org, p_provider, p_metric) s;

  v_ok := coalesce(v_state.allowed, false)
          and (v_state."limit" is null or coalesce(v_state.remaining, 0) >= v_cost);

  if v_ok then
    insert into public.usage_counters (org_id, period, metric, used)
    values (p_org, to_char(now(), 'YYYY-MM'), 'provider_credits:' || p_provider, v_cost)
    on conflict (org_id, period, metric)
      do update set used = public.usage_counters.used + v_cost,
                    updated_at = now();
  end if;

  return query select v_state.used::bigint, v_state."limit"::bigint,
                      v_state.remaining::bigint, v_ok;
end;
$$;

revoke execute on function public.provider_budget_state(uuid, text, text) from public;
revoke execute on function public.reserve_provider_credit(uuid, text, integer, text) from public;
do $$
begin
  revoke execute on function public.provider_budget_state(uuid, text, text) from anon, authenticated;
  revoke execute on function public.reserve_provider_credit(uuid, text, integer, text) from anon, authenticated;
  grant execute on function public.provider_budget_state(uuid, text, text) to service_role;
  grant execute on function public.reserve_provider_credit(uuid, text, integer, text) to service_role;
exception when undefined_object then null;
end $$;

-- ── starting allowances (owner may change) ──────────────────────────────────
-- Rendered pages per month. Only plans that have no `render` key yet, so an
-- operator's own number is never overwritten by re-running this.
update public.plans set limits = limits || '{"render": 50}'::jsonb
  where id = 'free' and not (limits ? 'render');
update public.plans set limits = limits || '{"render": 2000}'::jsonb
  where id = 'growth' and not (limits ? 'render');
update public.plans set limits = limits || '{"render": 20000}'::jsonb
  where id = 'scale' and not (limits ? 'render');
-- Plain-language web searches per month (`web.search`), same rule.
update public.plans set limits = limits || '{"search": 50}'::jsonb
  where id = 'free' and not (limits ? 'search');
update public.plans set limits = limits || '{"search": 1000}'::jsonb
  where id = 'growth' and not (limits ? 'search');
update public.plans set limits = limits || '{"search": 10000}'::jsonb
  where id = 'scale' and not (limits ? 'search');

create or replace function public.migration_0097_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
