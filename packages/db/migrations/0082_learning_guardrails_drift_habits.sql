-- ============================================================================
-- 0082 — The learning loop, finished: guardrails, hand-written rules under
-- test, score drift, and personal habits under test
--
-- 0081 made every change Huntloop learns a tested hypothesis. It left four
-- gaps, each named in docs/architecture/learning-loop.md:
--
--   1. Guardrails. A verdict read one metric. A writing note that lifts
--      replies by sounding pushier, or a rule that floods the queue with
--      addresses that bounce, could pass its test while it damaged the sending
--      domain. `experiment_guardrails()` counts, per arm, the contacted
--      opportunities that bounced, unsubscribed or complained, and the
--      evaluator reverts a change that raises them, whatever its primary
--      result says.
--   2. Hand-written rules. Only a rule an analysis proposed could be tested.
--      A person may now put any rule under test from Settings → Scoring
--      (`finding_id` was already nullable for this). Editing a rule's
--      condition or effect while it is under test cancels the test: the
--      result would describe a rule that no longer exists.
--   3. Drift. Nothing noticed when scores stopped predicting replies (a new
--      source, a shifted market, a stale profile). `score_calibration()`
--      returns, per score, how many scored opportunities converted, the daily
--      job turns that into how well scores rank converters above
--      non-converters (the AUC), and `score_health` keeps each check. A check
--      that finds drift notifies the owners and admins.
--      The same check also asks whether scores have shifted uniformly up or
--      down while replies did not follow ('miscalibrated'): a ranking can
--      stay right while every company drifts into "high".
--   4. Personal habits. `learn_preferences` turns a person's own edits into
--      habits ("keeps drafts under 90 words") and applies them untested. One
--      person rarely sends enough to test one alone, so a habit is tested
--      once per workspace, pooled across everyone it was learned for:
--      subject_type 'habit', identified by the memory key. A habit the data
--      says hurts is paused for everyone and is not learned again. A habit
--      the pool keeps is still checked person by person: anyone it clearly
--      hurts gets their own copy paused and is told
--      (`experiment_habit_exception()`).
-- ============================================================================

-- ── 4. Habits as a subject ──────────────────────────────────────────────────

alter table public.learning_experiments add column if not exists subject_key text;
alter table public.learning_experiments alter column subject_id drop not null;

alter table public.learning_experiments drop constraint if exists learning_experiments_subject_type_check;
alter table public.learning_experiments add constraint learning_experiments_subject_type_check
  check (subject_type in ('scoring_rule', 'memory', 'habit'));

alter table public.learning_experiments drop constraint if exists learning_experiments_design_fits;
alter table public.learning_experiments add constraint learning_experiments_design_fits check (
  (subject_type = 'scoring_rule' and design = 'segment')
  or (subject_type in ('memory', 'habit') and design = 'ab')
);

-- A rule or note is named by its row; a habit by its key, because the same
-- habit is a different memory row for each person it was learned for.
alter table public.learning_experiments drop constraint if exists learning_experiments_subject_named;
alter table public.learning_experiments add constraint learning_experiments_subject_named check (
  case when subject_type = 'habit'
       then subject_key is not null and length(subject_key) between 1 and 200 and subject_id is null
       else subject_id is not null and subject_key is null
  end
);

create unique index if not exists learning_experiments_one_open_habit
  on public.learning_experiments (org_id, subject_key)
  where subject_type = 'habit'
    and status in ('pending', 'running', 'supported', 'harmful', 'inconclusive');

comment on column public.learning_experiments.subject_key is
  'For a habit (0082): the memory key it is learned under, pooled across everyone in the workspace.';

/* A reverted habit is paused for everyone it was learned for. A trigger, not
   the caller, because a person's habit is their own row and an admin's session
   cannot write it; the decision to revert is the admin's, the consequence is
   the database's. Only learned copies: a habit a person stated in their own
   words stays theirs. */
create or replace function public.experiments_revert_habit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if new.subject_type = 'habit' and new.status = 'reverted' and old.status is distinct from 'reverted' then
    update public.memories
       set status = 'paused'
     where org_id = new.org_id
       and key = new.subject_key
       and scope = 'user'
       and origin = 'learned'
       and status = 'active'
       and deleted_at is null;
  end if;
  return new;
end;
$$;

drop trigger if exists learning_experiments_revert_habit on public.learning_experiments;
create trigger learning_experiments_revert_habit after update of status on public.learning_experiments
  for each row execute function public.experiments_revert_habit();

/* Whose habit an exposure was. A pooled test is decided on everyone, then
   checked per person; this column is what makes the second look possible.
   Null for rules and notes, which belong to the workspace. */
alter table public.experiment_exposures
  add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists experiment_exposures_user_idx
  on public.experiment_exposures (experiment_id, user_id) where user_id is not null;

/* experiment_counts, per person. Same maturity and window rules. */
create or replace function public.experiment_counts_by_user(p_experiment uuid, p_as_of timestamptz default now())
returns table (user_id uuid, arm text, exposed integer, converted integer, pending integer)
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
    select ex.user_id, ex.arm, ex.opportunity_id, ex.first_exposed_at,
           ex.first_exposed_at <= p_as_of - make_interval(days => e.observation_days) as matured,
           e.metric, e.observation_days, e.org_id
      from public.experiment_exposures ex
      join e on e.id = ex.experiment_id
     where ex.user_id is not null
  )
  select u.user_id, u.arm,
         count(*) filter (where u.matured)::integer,
         count(*) filter (where u.matured and exists (
           select 1 from public.outcomes o
            where o.org_id = u.org_id
              and o.opportunity_id = u.opportunity_id
              and o.kind = any (public.experiment_metric_kinds(u.metric))
              and o.occurred_at >= u.first_exposed_at
              and o.occurred_at <  u.first_exposed_at + make_interval(days => u.observation_days)
         ))::integer,
         count(*) filter (where not u.matured)::integer
    from units u
   group by u.user_id, u.arm
$$;

/* One person's exception to a habit the pool kept: their learned copy is
   paused and they are told why. A function, because the copy is their own
   row and the notice goes through notify(); the engine only decides. */
create or replace function public.experiment_habit_exception(p_experiment uuid, p_user uuid, p_reason text)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_exp public.learning_experiments%rowtype;
  v_paused integer;
begin
  select * into v_exp from public.learning_experiments where id = p_experiment;
  if v_exp.id is null or v_exp.subject_type <> 'habit' then
    return 0;
  end if;
  update public.memories
     set status = 'paused'
   where org_id = v_exp.org_id and key = v_exp.subject_key and scope = 'user'
     and scope_id = p_user and origin = 'learned' and status = 'active' and deleted_at is null;
  get diagnostics v_paused = row_count;
  if v_paused > 0 then
    perform public.notify(
      v_exp.org_id, p_user, 'experiment_verdict', 'system', 'important',
      left('"' || coalesce(nullif(v_exp.subject_snapshot ->> 'name', ''), 'A learned habit')
           || '" helps most people but not you, so it is paused for you.', 300),
      left(coalesce(p_reason, ''), 600),
      '/' || public.org_slug(v_exp.org_id) || '/memory',
      'experiment', v_exp.id, 'experiment:' || v_exp.id,
      'experiment:' || v_exp.id || ':exception:' || p_user, null
    );
  end if;
  return v_paused;
end;
$$;

-- ── 2. Editing a rule under test ends the test ──────────────────────────────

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

  /* 0082: a rule whose condition or effect changed is a different rule. Its
     exposures were assigned under the old one, so the test is cancelled
     rather than left to report on something that no longer exists. */
  if new.deleted_at is null and (
       new.expression is distinct from old.expression
       or new.effect is distinct from old.effect
       or new.weight is distinct from old.weight
       or new.floor_priority is distinct from old.floor_priority) then
    update public.learning_experiments
       set status = 'cancelled',
           decided_at = now(),
           decided_by = auth.uid(),
           decision_note = 'The rule was edited while under test, so the test no longer describes it.'
     where org_id = new.org_id and subject_type = 'scoring_rule' and subject_id = new.id
       and status in ('pending', 'running', 'supported', 'harmful', 'inconclusive');
  end if;
  return new;
end;
$$;

drop trigger if exists scoring_rules_experiments on public.scoring_rules;
create trigger scoring_rules_experiments
  after update of is_active, deleted_at, expression, effect, weight, floor_priority on public.scoring_rules
  for each row execute function public.experiments_follow_rule();

-- ── 1. Guardrails ───────────────────────────────────────────────────────────

/* Per arm, among matured exposures: how many were contacted inside the
   observation window, and how many of those had a bounce, an unsubscribe or a
   spam complaint on a message to them in the same window. The rate is per
   contacted opportunity, so an arm that is worked less is not credited with
   fewer incidents for being ignored. */
create or replace function public.experiment_guardrails(p_experiment uuid, p_as_of timestamptz default now())
returns table (arm text, contacted integer, incidents integer, bounced integer, unsubscribed integer, complained integer)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with e as (
    select x.id, x.org_id, x.observation_days
      from public.learning_experiments x
     where x.id = p_experiment
  ),
  units as (
    select ex.arm, ex.opportunity_id, ex.first_exposed_at, e.org_id,
           ex.first_exposed_at + make_interval(days => e.observation_days) as window_end
      from public.experiment_exposures ex
      join e on e.id = ex.experiment_id
     where ex.first_exposed_at <= p_as_of - make_interval(days => e.observation_days)
  ),
  per_unit as (
    select u.arm,
           exists (
             select 1 from public.messages m
              where m.org_id = u.org_id and m.opportunity_id = u.opportunity_id
                and m.direction = 'outbound' and m.sent_at is not null
                and m.sent_at >= u.first_exposed_at and m.sent_at < u.window_end
           ) as contacted,
           bool_or(ev.kind = 'bounced') as bounced,
           bool_or(ev.kind = 'unsubscribed') as unsubscribed,
           bool_or(ev.kind = 'complained') as complained
      from units u
      left join public.messages m
        on m.org_id = u.org_id and m.opportunity_id = u.opportunity_id
       and m.direction = 'outbound' and m.sent_at is not null
       and m.sent_at >= u.first_exposed_at and m.sent_at < u.window_end
      left join public.message_events ev
        on ev.org_id = u.org_id and ev.message_id = m.id
       and ev.kind in ('bounced', 'unsubscribed', 'complained')
       and ev.occurred_at < u.window_end
     group by u.arm, u.opportunity_id, u.org_id, u.first_exposed_at, u.window_end
  )
  select p.arm,
         count(*) filter (where p.contacted)::integer,
         count(*) filter (where p.contacted and (coalesce(p.bounced, false) or coalesce(p.unsubscribed, false) or coalesce(p.complained, false)))::integer,
         count(*) filter (where p.contacted and coalesce(p.bounced, false))::integer,
         count(*) filter (where p.contacted and coalesce(p.unsubscribed, false))::integer,
         count(*) filter (where p.contacted and coalesce(p.complained, false))::integer
    from per_unit p
   group by p.arm
$$;

-- ── 3. Score drift ──────────────────────────────────────────────────────────

/* Each opportunity's first score in a window, and whether it reached a
   positive reply within the observation window after it. Only scores old
   enough to have had the whole window. Aggregated by score (0–100), so the
   result is at most 101 rows however large the workspace is. */
create or replace function public.score_calibration(
  p_org uuid, p_from timestamptz, p_to timestamptz, p_observation_days integer, p_as_of timestamptz default now()
)
returns table (score integer, total integer, converted integer)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with first_score as (
    select distinct on (s.opportunity_id) s.opportunity_id, s.score, s.computed_at
      from public.opportunity_scores s
     where s.org_id = p_org
     order by s.opportunity_id, s.computed_at asc
  ),
  units as (
    select f.opportunity_id, f.score, f.computed_at
      from first_score f
     where f.computed_at >= p_from and f.computed_at < p_to
       and f.computed_at <= p_as_of - make_interval(days => p_observation_days)
  )
  select u.score,
         count(*)::integer,
         count(*) filter (where exists (
           select 1 from public.outcomes o
            where o.org_id = p_org and o.opportunity_id = u.opportunity_id
              and o.kind = any (public.experiment_metric_kinds('positive'))
              and o.occurred_at >= u.computed_at
              and o.occurred_at <  u.computed_at + make_interval(days => p_observation_days)
         ))::integer
    from units u
   group by u.score
$$;

create table if not exists public.score_health (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  checked_at    timestamptz not null default now(),
  --   healthy       scores still rank converters above the rest about as well
  --   insufficient  too few matured outcomes to say
  --   drifted       ranking is clearly worse than it was
  --   inverted      higher scores now convert less than lower ones
  --   miscalibrated the ranking holds, but scores moved up or down as a whole
  --                 and replies did not move with them
  status        text not null check (status in ('healthy', 'insufficient', 'drifted', 'inverted', 'miscalibrated')),
  auc_recent    numeric check (auc_recent is null or auc_recent between 0 and 1),
  auc_baseline  numeric check (auc_baseline is null or auc_baseline between 0 and 1),
  p             numeric check (p is null or p between 0 and 1),
  -- Counts per window, the windows themselves, and the sentence shown.
  details       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

comment on table public.score_health is
  'Score calibration checks (0082): how well scores rank opportunities that went on to reply, now against before.';

create index if not exists score_health_org_idx on public.score_health (org_id, checked_at desc);

alter table public.score_health enable row level security;
drop policy if exists tenant_read on public.score_health;
create policy tenant_read on public.score_health
  for select using (org_id in (select public.user_org_ids()));
-- No write policy: only the engine (service role) records a check.

-- ── Notifications ───────────────────────────────────────────────────────────

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('join_requested', 'reply_received', 'hot_opportunity', 'assigned',
   'member_joined', 'quota_warning', 'quota_reached', 'experiment_verdict', 'score_drift'));
alter table public.notifications drop constraint if exists notifications_subject_type_check;
alter table public.notifications add constraint notifications_subject_type_check check (
  subject_type is null or subject_type in
  ('join_request', 'thread', 'opportunity', 'membership', 'usage', 'experiment', 'score_health'));

/* Verdicts, as 0081, plus: a guardrail revert says which guardrail, and a
   habit's automatic decisions go to the people whose habit it is rather than
   to the admins. A habit kept automatically tells nobody: it was already
   applying, and now it is known to help. */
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
  v_auto boolean := new.decided_by is null and new.result ->> 'verdict' = 'harmful';
  v_guard boolean := coalesce((new.result -> 'guardrail' ->> 'breached')::boolean, false);
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.subject_type = 'habit' and new.status in ('supported', 'inconclusive', 'kept') then
    return new;
  end if;
  if new.status = 'supported' then
    v_title := v_name || ': the data supports it. Keep it?';
  elsif new.status = 'harmful' then
    v_title := v_name || case when v_guard
      then ': it raises bounces, unsubscribes or spam complaints. Revert it?'
      else ': the data says it hurts. Revert it?' end;
  elsif new.status = 'inconclusive' then
    v_title := v_name || ': no clear answer after ' || new.max_days || ' days. Keep or revert?';
  elsif new.status = 'reverted' and v_auto then
    v_title := v_name || case when v_guard
      then ' was reverted automatically: it raised bounces, unsubscribes or spam complaints.'
      else ' was reverted automatically: it made results worse.' end;
    v_priority := 'important';
  else
    return new;
  end if;

  if new.subject_type = 'habit' and new.status = 'reverted' then
    for v_user in
      select distinct m.scope_id from public.memories m
       where m.org_id = new.org_id and m.key = new.subject_key
         and m.scope = 'user' and m.origin = 'learned' and m.scope_id is not null
    loop
      perform public.notify(
        new.org_id, v_user, 'experiment_verdict', 'system', v_priority,
        v_title, left(new.hypothesis, 600),
        '/' || public.org_slug(new.org_id) || '/memory',
        'experiment', new.id, 'experiment:' || new.id,
        'experiment:' || new.id || ':' || new.status || ':' || v_user, null
      );
    end loop;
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

/* A check that finds drift notifies the owners and admins, once per change
   of state: a workspace that stays drifted is not told every week. */
create or replace function public.notify_score_drift()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid;
  v_previous text;
  v_title text;
begin
  if new.status not in ('drifted', 'inverted', 'miscalibrated') then
    return new;
  end if;
  select h.status into v_previous
    from public.score_health h
   where h.org_id = new.org_id and h.id <> new.id and h.status <> 'insufficient'
   order by h.checked_at desc
   limit 1;
  if v_previous is not distinct from new.status then
    return new;
  end if;
  v_title := case new.status
    when 'inverted' then 'Scores have stopped predicting replies: higher scores now reply less often.'
    when 'miscalibrated' then 'Scores have shifted as a whole, and replies have not followed. Worth a look.'
    else 'Scores predict replies less well than they did. Worth a look.'
  end;
  for v_user in select public.org_admin_ids(new.org_id) loop
    perform public.notify(
      new.org_id, v_user, 'score_drift', 'system', 'important',
      v_title, left(coalesce(new.details ->> 'reason', ''), 600),
      '/' || public.org_slug(new.org_id) || '/learn#score-health',
      'score_health', new.id, 'score_drift:' || new.org_id,
      'score_drift:' || new.id || ':' || v_user, null
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists score_health_notify on public.score_health;
create trigger score_health_notify after insert on public.score_health
  for each row execute function public.notify_score_drift();

-- ── Grants ──────────────────────────────────────────────────────────────────

do $$
declare
  v_fn text;
begin
  for v_fn in
    select p.oid::regprocedure::text from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('experiment_guardrails', 'score_calibration', 'experiments_revert_habit',
                         'experiment_counts_by_user', 'experiment_habit_exception',
                         'experiments_follow_rule', 'notify_experiment', 'notify_score_drift')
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
    grant execute on function public.experiment_guardrails(uuid, timestamptz) to service_role;
    grant execute on function public.score_calibration(uuid, timestamptz, timestamptz, integer, timestamptz) to service_role;
    grant execute on function public.experiment_counts_by_user(uuid, timestamptz) to service_role;
    grant execute on function public.experiment_habit_exception(uuid, uuid, text) to service_role;
  end if;
end $$;

create or replace function public.migration_0082_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
