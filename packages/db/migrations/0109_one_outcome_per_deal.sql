-- 0109 · One win per deal
--
-- A meeting, a proposal, a win and a loss happen to an opportunity once.
-- The app has asked "is there one already?" before writing since FLOW-006,
-- but two presses at once both hear "no", and the Exchange's outcome report
-- (0066) never asked. Two wins count twice on Performance, and the learning
-- loop learns the same lesson twice.
--
-- ── What this does ────────────────────────────────────────────────────────
--
-- 1. Removes the duplicates already there, keeping the one with a reason,
--    else the first, and the demand signals that came from the rest.
-- 2. A unique index, so two concurrent writes cannot both land.
-- 3. A trigger that turns a later repeat into nothing rather than an error,
--    so a caller that did not ask first (the Exchange report) still succeeds.
--    The index catches only the race the trigger cannot see.
--
-- Replies and disqualifications are not covered: one opportunity can have
-- many replies, and a disqualification may be recorded again after a deal
-- was reopened.

with ranked as (
  select id,
         row_number() over (
           partition by org_id, opportunity_id, kind
           order by (reason is not null or reason_category is not null) desc, created_at, id
         ) as rn
    from public.outcomes
   where opportunity_id is not null
     and kind in ('meeting', 'proposal', 'won', 'lost')
), gone as (
  delete from public.outcomes o
   using ranked r
   where o.id = r.id and r.rn > 1
  returning o.id, o.org_id
)
delete from public.demand_signals d
 using gone g
 where d.org_id = g.org_id and d.source_type = 'outcome' and d.source_id = g.id;

create unique index outcomes_once_per_deal
  on public.outcomes (org_id, opportunity_id, kind)
  where opportunity_id is not null and kind in ('meeting', 'proposal', 'won', 'lost');

create or replace function public.outcome_once()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if new.opportunity_id is not null
     and new.kind in ('meeting', 'proposal', 'won', 'lost')
     and exists (
       select 1 from public.outcomes o
        where o.org_id = new.org_id and o.opportunity_id = new.opportunity_id and o.kind = new.kind
     ) then
    return null;
  end if;
  return new;
end
$$;

do $$
begin
  revoke execute on function public.outcome_once() from public;
  begin
    revoke execute on function public.outcome_once() from anon, authenticated;
  exception when undefined_object then null;
  end;
end $$;

create trigger outcomes_once
  before insert on public.outcomes
  for each row execute function public.outcome_once();

create or replace function public.migration_0109_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
