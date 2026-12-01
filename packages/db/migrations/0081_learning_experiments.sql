-- ============================================================================
-- 0081 — Learning experiments: every learned change is a tested hypothesis
--
-- `0010` built the first half of the learning loop: an analysis proposes
-- findings, a person approves one, and it becomes a scoring rule or a note in
-- memory. Nothing then asked whether the change worked. A rule that cost deals
-- and a rule that won them looked the same a month later, and the next
-- analysis could propose the same mistake again.
--
-- This migration is the second half.
--
--   1. `learning_experiments` — one per learned change: the hypothesis, the
--      metric it predicts will move and in which direction, a holdout share,
--      and a verdict. A rule or memory approved from a finding is never simply
--      "on"; it is on for most opportunities and held back from a random,
--      stable share of them, so its effect can be measured rather than assumed.
--   2. `experiment_exposures` — which opportunity was in which arm, recorded
--      by the engine the first time the change could have touched it. Arms are
--      decided by a deterministic hash in the engine (`packages/db/src/
--      experiments.ts`), so a rescore never moves a company between arms.
--   3. `experiment_counts()` — the measurement: per arm, how many matured
--      exposures there are and how many reached the metric's outcome inside the
--      observation window. Only exposures old enough to have had the whole
--      window are counted, so a young experiment is not judged on deals that
--      have not had time to reply.
--   4. State follows the subject. Activating a rule that has a pending
--      experiment starts it; deactivating or deleting the rule (or pausing the
--      memory) closes it as reverted or cancelled. The verdict cannot claim a
--      change is live when it is not.
--   5. A verdict notifies the owners and admins (the 0073 feed).
--
-- ── What a verdict compares ─────────────────────────────────────────────────
--
-- Two designs, because a scoring rule and a writing note make different claims.
--
--   segment  A scoring rule claims "companies matching this convert better (or
--            worse) than the rest". The held-out arm is that segment scored
--            without the rule, so its conversion is the segment's own; the
--            baseline arm is everything the rule did not match in the same
--            period. Comparing treatment with control would only measure that
--            boosted companies get worked more, which is true by construction.
--   ab       A note about writing claims "drafts that follow this get more
--            replies". Treatment (drafted with it) against control (drafted
--            without it) is the direct test.
--
-- The statistics live in TypeScript (`packages/db/src/experiments.ts`), pure
-- and unit-tested, because they are read by the job, the screen and the tests;
-- the database stores the counts and the decision.
-- ============================================================================

create table if not exists public.learning_experiments (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations(id) on delete cascade,
  -- The finding that proposed it. Null for an experiment a person started on a
  -- rule they wrote themselves.
  finding_id       uuid references public.learning_findings(id) on delete set null,

  -- What is being tested. Not a foreign key: it names a row in one of two
  -- tables. The triggers below keep the experiment's state in step with it.
  subject_type     text not null check (subject_type in ('scoring_rule', 'memory')),
  subject_id       uuid not null,
  -- The rule or note as it was when the experiment was created, so the
  -- ledger still says what was tested after the rule is edited or deleted.
  subject_snapshot jsonb not null default '{}'::jsonb,

  design           text not null check (design in ('segment', 'ab')),
  hypothesis       text not null check (length(hypothesis) between 1 and 600),
  -- The outcome that counts as converting: the first of these kinds or later.
  metric           text not null default 'positive'
                   check (metric in ('reply', 'positive', 'meeting', 'won')),
  predicted_direction text not null check (predicted_direction in ('up', 'down')),

  -- The share of matching opportunities the change is held back from. Also
  -- Huntloop's exploration budget: a suppressing rule never fully stops the
  -- product from seeing the segment it suppresses.
  holdout_pct      integer not null check (holdout_pct between 5 and 50),
  min_per_arm      integer not null default 20 check (min_per_arm between 5 and 1000),
  observation_days integer not null default 30 check (observation_days between 7 and 180),
  max_days         integer not null default 120 check (max_days between 14 and 365),

  --   pending       approved, waiting for the rule to be activated
  --   running       live, collecting exposures
  --   supported     the data agrees with the prediction; a person decides
  --   harmful       the data contradicts it; reverted automatically unless
  --                 the workspace turned automatic reverts off
  --   inconclusive  ran to max_days without a clear answer; a person decides
  --   kept          a person kept it; the holdout ends and it applies to all
  --   reverted      switched off, by a person or by the guardrail
  --   cancelled     closed before it could be judged
  status           text not null default 'pending' check (status in (
                     'pending', 'running', 'supported', 'harmful',
                     'inconclusive', 'kept', 'reverted', 'cancelled')),
  -- The latest measurement, written by `evaluate_experiments`: per-arm counts,
  -- rates, intervals, the difference and the p-value.
  result           jsonb,
  started_at       timestamptz,
  evaluated_at     timestamptz,
  decided_at       timestamptz,
  -- Null on a decided experiment means the engine decided it (a guardrail
  -- revert, or a cancellation because the subject went away).
  decided_by       uuid references auth.users(id) on delete set null,
  decision_note    text check (decision_note is null or length(decision_note) <= 600),

  created_by       uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint learning_experiments_started check (
    status in ('pending', 'cancelled') or started_at is not null
  ),
  constraint learning_experiments_decided check (
    (status in ('kept', 'reverted', 'cancelled')) = (decided_at is not null)
  ),
  constraint learning_experiments_design_fits check (
    (subject_type = 'scoring_rule' and design = 'segment')
    or (subject_type = 'memory' and design = 'ab')
  )
);

comment on table public.learning_experiments is
  'One per learned change (0081): hypothesis, prediction, holdout, verdict. The learning ledger.';

-- One open experiment per subject. A second approval of the same rule must not
-- split its traffic three ways.
create unique index if not exists learning_experiments_one_open
  on public.learning_experiments (org_id, subject_type, subject_id)
  where status in ('pending', 'running', 'supported', 'harmful', 'inconclusive');

create index if not exists learning_experiments_org_idx
  on public.learning_experiments (org_id, status, created_at desc);
-- The evaluator's sweep: every live experiment, across tenants.
create index if not exists learning_experiments_live_idx
  on public.learning_experiments (started_at)
  where status in ('running', 'supported', 'harmful', 'inconclusive');
create index if not exists learning_experiments_finding_fk_idx on public.learning_experiments (finding_id);
create index if not exists learning_experiments_decided_by_fk_idx on public.learning_experiments (decided_by);
create index if not exists learning_experiments_created_by_fk_idx on public.learning_experiments (created_by);

drop trigger if exists learning_experiments_touch on public.learning_experiments;
create trigger learning_experiments_touch before update on public.learning_experiments
  for each row execute function public.touch_updated_at();

drop trigger if exists learning_experiments_same_org on public.learning_experiments;
create trigger learning_experiments_same_org before insert or update on public.learning_experiments
  for each row execute function public.enforce_same_org_refs('finding_id', 'learning_findings');

alter table public.learning_experiments enable row level security;
drop policy if exists tenant_read on public.learning_experiments;
create policy tenant_read on public.learning_experiments
  for select using (org_id in (select public.user_org_ids()));
-- Created when a member approves a finding (the same role that may approve it).
drop policy if exists tenant_insert on public.learning_experiments;
create policy tenant_insert on public.learning_experiments
  for insert with check (public.has_org_role(org_id, 'member'));
-- Deciding an experiment changes how every company is scored: admins only.
drop policy if exists admin_update on public.learning_experiments;
create policy admin_update on public.learning_experiments
  for update using (public.has_org_role(org_id, 'admin'))
  with check (public.has_org_role(org_id, 'admin'));
-- No delete policy: the ledger keeps what was tried, including what failed.

-- ── Exposures ───────────────────────────────────────────────────────────────

create table if not exists public.experiment_exposures (
  experiment_id    uuid not null references public.learning_experiments(id) on delete cascade,
  opportunity_id   uuid not null references public.opportunities(id) on delete cascade,
  org_id           uuid not null references public.organizations(id) on delete cascade,
  --   treatment  the change applied
  --   control    the change would have applied and was held back
  --   baseline   the change did not match (segment design only)
  arm              text not null check (arm in ('treatment', 'control', 'baseline')),
  -- First exposure wins. A company whose facts change on a rescore keeps its
  -- first arm, so assignment never depends on anything that happened after it.
  first_exposed_at timestamptz not null default now(),
  primary key (experiment_id, opportunity_id)
);

comment on table public.experiment_exposures is
  'Which opportunity was in which arm of a learning experiment (0081). Written by the engine only.';

create index if not exists experiment_exposures_opportunity_fk_idx on public.experiment_exposures (opportunity_id);
create index if not exists experiment_exposures_org_idx on public.experiment_exposures (org_id, experiment_id);

alter table public.experiment_exposures enable row level security;
drop policy if exists tenant_read on public.experiment_exposures;
create policy tenant_read on public.experiment_exposures
  for select using (org_id in (select public.user_org_ids()));
-- No write policy: only the engine (service role) records exposures.

-- ── Measurement ─────────────────────────────────────────────────────────────

/* The outcome kinds that count as reaching each metric. A meeting is also a
   positive reply and a reply; a win is all of them. */
create or replace function public.experiment_metric_kinds(p_metric text)
returns text[]
language sql
immutable
set search_path = public, pg_catalog
as $$
  select case p_metric
    when 'reply'    then array['reply', 'positive', 'meeting', 'proposal', 'won']
    when 'positive' then array['positive', 'meeting', 'proposal', 'won']
    when 'meeting'  then array['meeting', 'proposal', 'won']
    when 'won'      then array['won']
    else array[]::text[]
  end
$$;

/* Per arm: matured exposures, and how many of them converted inside the
   observation window. An exposure has matured once a whole window has passed
   since it, so every counted unit had the same chance to convert. */
create or replace function public.experiment_counts(p_experiment uuid, p_as_of timestamptz default now())
returns table (arm text, exposed integer, converted integer, pending integer)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with e as (
    select x.id, x.org_id, x.metric, x.observation_days
      from public.learning_experiments x
     where x.id = p_experiment
  ),
  units as (
    select ex.arm, ex.opportunity_id, ex.first_exposed_at,
           ex.first_exposed_at <= p_as_of - make_interval(days => e.observation_days) as matured,
           e.metric, e.observation_days, e.org_id
      from public.experiment_exposures ex
      join e on e.id = ex.experiment_id
  )
  select u.arm,
         count(*) filter (where u.matured)::integer as exposed,
         count(*) filter (where u.matured and exists (
           select 1 from public.outcomes o
            where o.org_id = u.org_id
              and o.opportunity_id = u.opportunity_id
              and o.kind = any (public.experiment_metric_kinds(u.metric))
              and o.occurred_at >= u.first_exposed_at
              and o.occurred_at <  u.first_exposed_at + make_interval(days => u.observation_days)
         ))::integer as converted,
         count(*) filter (where not u.matured)::integer as pending
    from units u
   group by u.arm
$$;

-- ── State follows the subject ───────────────────────────────────────────────

/* A scoring rule switched on starts its pending experiment; switched off or
   deleted, it closes the open one. Closing records who did it: a person's
   session, or null for the engine. */
create or replace function public.experiments_follow_rule()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_live boolean := new.is_active and new.deleted_at is null;
  v_was  boolean := old.is_active and old.deleted_at is null;
begin
  if v_live and not v_was then
    update public.learning_experiments
       set status = 'running', started_at = now()
     where org_id = new.org_id and subject_type = 'scoring_rule' and subject_id = new.id
       and status = 'pending';
  elsif v_was and not v_live then
    update public.learning_experiments
       set status = case when status = 'running' then 'cancelled' else 'reverted' end,
           decided_at = now(),
           decided_by = auth.uid(),
           decision_note = coalesce(decision_note, 'The rule was switched off.')
     where org_id = new.org_id and subject_type = 'scoring_rule' and subject_id = new.id
       and status in ('running', 'supported', 'harmful', 'inconclusive');
  end if;
  return new;
end;
$$;

drop trigger if exists scoring_rules_experiments on public.scoring_rules;
create trigger scoring_rules_experiments after update of is_active, deleted_at on public.scoring_rules
  for each row execute function public.experiments_follow_rule();

/* A note paused, rejected or deleted closes its experiment the same way. */
create or replace function public.experiments_follow_memory()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if (old.status = 'active' and old.deleted_at is null)
     and (new.status <> 'active' or new.deleted_at is not null) then
    update public.learning_experiments
       set status = case when status = 'running' then 'cancelled' else 'reverted' end,
           decided_at = now(),
           decided_by = auth.uid(),
           decision_note = coalesce(decision_note, 'The note was paused or removed.')
     where org_id = new.org_id and subject_type = 'memory' and subject_id = new.id
       and status in ('running', 'supported', 'harmful', 'inconclusive');
  end if;
  return new;
end;
$$;

drop trigger if exists memories_experiments on public.memories;
create trigger memories_experiments after update of status, deleted_at on public.memories
  for each row execute function public.experiments_follow_memory();

-- ── Notifying the people who decide ─────────────────────────────────────────

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('join_requested', 'reply_received', 'hot_opportunity', 'assigned',
   'member_joined', 'quota_warning', 'quota_reached', 'experiment_verdict'));
alter table public.notifications drop constraint if exists notifications_subject_type_check;
alter table public.notifications add constraint notifications_subject_type_check check (
  subject_type is null or subject_type in
  ('join_request', 'thread', 'opportunity', 'membership', 'usage', 'experiment'));

create or replace function public.notify_experiment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_title text;
  v_priority text := 'action';
  v_user uuid;
  v_name text := coalesce(nullif(new.subject_snapshot ->> 'name', ''), 'A learned change');
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'supported' then
    v_title := v_name || ': the data supports it. Keep it?';
  elsif new.status = 'harmful' then
    v_title := v_name || ': the data says it hurts. Revert it?';
  elsif new.status = 'inconclusive' then
    v_title := v_name || ': no clear answer after ' || new.max_days || ' days. Keep or revert?';
  elsif new.status = 'reverted' and new.decided_by is null and new.result ->> 'verdict' = 'harmful' then
    v_title := v_name || ' was reverted automatically: it made results worse.';
    v_priority := 'important';
  else
    return new;
  end if;

  for v_user in select public.org_admin_ids(new.org_id) loop
    perform public.notify(
      new.org_id, v_user, 'experiment_verdict', 'system', v_priority,
      v_title, left(new.hypothesis, 600),
      '/' || public.org_slug(new.org_id) || '/learn#experiments',
      'experiment', new.id, 'experiment:' || new.id,
      'experiment:' || new.id || ':' || new.status || ':' || v_user, null
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists learning_experiments_notify on public.learning_experiments;
create trigger learning_experiments_notify after update of status on public.learning_experiments
  for each row execute function public.notify_experiment();

-- ── Grants ──────────────────────────────────────────────────────────────────

-- Engine only. Supabase grants new functions to anon and authenticated by
-- default, so each revoke names them; the role checks (0073's pattern) keep a
-- database without those roles working, without an exception handler that
-- would silently undo the revokes along with a failed grant.
do $$
declare
  v_fn text;
begin
  for v_fn in
    select p.oid::regprocedure::text from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('experiment_counts', 'experiments_follow_rule',
                         'experiments_follow_memory', 'notify_experiment')
  loop
    execute format('revoke all on function %s from public', v_fn);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from anon', v_fn);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on function %s from authenticated', v_fn);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.experiment_counts(uuid, timestamptz) to service_role;
  end if;
end $$;

create or replace function public.migration_0081_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
