-- 0108 · One signed webhook and one Slack channel (CRM study, build 11)
--
-- Two events leave: an opportunity turning hot, and the daily digest. The
-- database decides *that* something happened, because priority is set by the
-- scorer, by age and by people, and a trigger is the one place that sees all
-- three. The engine sends: it claims a delivery, builds the message from the
-- opportunity as it is then, posts it, and reports back.
--
-- ── What a delivery stores ────────────────────────────────────────────────
--
-- Ids, never the message. A copy of names and reasons here would outlive the
-- erasure of the person in it, and would send yesterday's version on a retry.
--
-- ── What never leaves ─────────────────────────────────────────────────────
--
-- Opportunities in a members-only project (0094): a channel has readers the
-- project does not. Exchange opportunities (0059). Both are checked when the
-- event happens and again when it is claimed.
--
-- The address is refused by the app when it points inside a private network;
-- the database holds only its ciphertext and cannot look.

create table public.outbound_endpoints (
  id                   uuid primary key default gen_random_uuid(),
  org_id               uuid not null references public.organizations(id) on delete cascade,
  kind                 text not null check (kind in ('webhook', 'slack')),

  -- Ciphertext (`encryptSecret`). A Slack webhook URL is a password in itself,
  -- and other services put a token in theirs, so both are sealed.
  target_enc           text not null check (target_enc like 'v1.%'),
  -- What the screen shows instead: "hooks.slack.com".
  target_host          text not null check (length(target_host) between 1 and 253),
  -- Signs the webhook's body, so the receiver can tell it came from here.
  secret_enc           text check (secret_enc is null or secret_enc like 'v1.%'),

  events               text[] not null
                       check (cardinality(events) > 0 and events <@ array['opportunity.hot', 'digest.daily']),
  is_enabled           boolean not null default true,

  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  last_delivered_at    timestamptz,
  last_error           text check (last_error is null or length(last_error) <= 500),
  -- Set when the engine switched it off, so the screen can say why.
  disabled_reason      text check (disabled_reason is null or length(disabled_reason) <= 300),

  created_by           uuid references auth.users(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  -- One of each. A second channel is a different feature: routing.
  unique (org_id, kind),
  constraint outbound_endpoints_webhook_signed check (kind <> 'webhook' or secret_enc is not null)
);

create index outbound_endpoints_created_by_idx on public.outbound_endpoints (created_by)
  where created_by is not null;

create trigger outbound_endpoints_touch before update on public.outbound_endpoints
  for each row execute function public.touch_updated_at();

create table public.outbound_deliveries (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organizations(id) on delete cascade,
  endpoint_id     uuid not null references public.outbound_endpoints(id) on delete cascade,
  event           text not null check (event in ('opportunity.hot', 'digest.daily')),
  opportunity_id  uuid references public.opportunities(id) on delete cascade,
  -- One event, one delivery, however many times the trigger or a sweep runs.
  dedupe_key      text not null check (length(dedupe_key) between 1 and 200),

  status          text not null default 'pending' check (status in ('pending', 'delivered', 'failed')),
  attempts        integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  response_status integer,
  error           text check (error is null or length(error) <= 500),
  created_at      timestamptz not null default now(),
  delivered_at    timestamptz,

  unique (endpoint_id, dedupe_key),
  constraint outbound_deliveries_subject check ((event = 'opportunity.hot') = (opportunity_id is not null))
);

create index outbound_deliveries_due_idx on public.outbound_deliveries (next_attempt_at)
  where status = 'pending';
create index outbound_deliveries_org_idx on public.outbound_deliveries (org_id, created_at desc);
create index outbound_deliveries_opportunity_idx on public.outbound_deliveries (opportunity_id)
  where opportunity_id is not null;

alter table public.outbound_endpoints enable row level security;
alter table public.outbound_deliveries enable row level security;

create policy tenant_read on public.outbound_endpoints
  for select using (public.has_org_role(org_id, 'admin'));
create policy tenant_write on public.outbound_endpoints
  for all
  using (public.has_org_role(org_id, 'admin'))
  with check (public.has_org_role(org_id, 'admin'));
-- Admins read what was sent. Only the trigger and the engine write it.
create policy tenant_read on public.outbound_deliveries
  for select using (public.has_org_role(org_id, 'admin'));

-- Whether an opportunity may be told to a channel the whole workspace reads.
create or replace function public.may_leave_workspace(p_opportunity uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1
      from public.opportunities o
      join public.projects p on p.id = o.project_id
     where o.id = p_opportunity
       and o.deleted_at is null
       and o.origin <> 'exchange'
       and o.status not in ('won', 'lost', 'archived')
       and p.visibility = 'workspace'
  )
$$;

create or replace function public.queue_hot_opportunity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if new.priority <> 'hot' then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    if old.priority = 'hot' then
      return null;
    end if;
  end if;
  insert into public.outbound_deliveries (org_id, endpoint_id, event, opportunity_id, dedupe_key)
  select new.org_id, e.id, 'opportunity.hot', new.id, 'hot:' || new.id || ':' || to_char(now(), 'YYYY-MM-DD')
    from public.outbound_endpoints e
   where e.org_id = new.org_id
     and e.is_enabled
     and 'opportunity.hot' = any (e.events)
     and public.may_leave_workspace(new.id)
     -- A score that wavers around the line is one piece of news, not several.
     and not exists (
       select 1 from public.outbound_deliveries d
        where d.endpoint_id = e.id and d.opportunity_id = new.id
          and d.created_at > now() - interval '30 days'
     )
  on conflict (endpoint_id, dedupe_key) do nothing;
  return null;
end
$$;

create trigger opportunities_outbound
  after insert or update of priority on public.opportunities
  for each row execute function public.queue_hot_opportunity();

-- The engine's half. Claiming pushes the next attempt out, so a worker that
-- dies mid-send is a retry and not a lost alert, and two workers never hold
-- the same one. After two days an alert is history: an endpoint switched back
-- on does not receive a month of them.
create or replace function public.claim_outbound_deliveries(p_limit integer default 20)
returns table (id uuid, org_id uuid, kind text, event text, opportunity_id uuid, dedupe_key text,
               attempts integer, target_enc text, secret_enc text)
language sql
security definer
set search_path = public, pg_catalog
as $$
  with due as (
    select d.id
      from public.outbound_deliveries d
      join public.outbound_endpoints e on e.id = d.endpoint_id and e.is_enabled
      join public.organizations o on o.id = d.org_id and o.deleted_at is null
     where d.status = 'pending'
       and d.attempts < 6
       and d.next_attempt_at <= now()
       and d.created_at > now() - interval '2 days'
       and (d.opportunity_id is null or public.may_leave_workspace(d.opportunity_id))
     order by d.next_attempt_at
     limit greatest(1, least(coalesce(p_limit, 20), 100))
     for update of d skip locked
  ), claimed as (
    update public.outbound_deliveries d
       set attempts = d.attempts + 1,
           -- 5, 10, 20, 40, 80 minutes; the sixth attempt is the last.
           next_attempt_at = now() + interval '5 minutes' * power(2, d.attempts)
      from due where d.id = due.id
    returning d.*
  )
  select c.id, c.org_id, e.kind, c.event, c.opportunity_id, c.dedupe_key, c.attempts, e.target_enc, e.secret_enc
    from claimed c join public.outbound_endpoints e on e.id = c.endpoint_id
$$;

create or replace function public.finish_outbound_delivery(
  p_id uuid, p_ok boolean, p_status integer default null, p_error text default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_row    public.outbound_deliveries%rowtype;
  v_result text;
begin
  select * into v_row from public.outbound_deliveries where id = p_id and status = 'pending' for update;
  if not found then
    return null;
  end if;
  v_result := case when p_ok then 'delivered' when v_row.attempts >= 6 then 'failed' else 'pending' end;

  update public.outbound_deliveries
     set status = v_result,
         response_status = p_status,
         error = case when p_ok then null else left(p_error, 500) end,
         delivered_at = case when p_ok then now() end
   where id = p_id;

  if p_ok then
    update public.outbound_endpoints
       set consecutive_failures = 0, last_delivered_at = now(), last_error = null
     where id = v_row.endpoint_id;
  else
    -- Only a delivery given up on counts: one slow minute is not a dead address.
    update public.outbound_endpoints
       set last_error = left(p_error, 500),
           consecutive_failures = consecutive_failures + (v_result = 'failed')::int,
           is_enabled = is_enabled and not (v_result = 'failed' and consecutive_failures >= 4),
           disabled_reason = case when v_result = 'failed' and consecutive_failures >= 4
             then 'Switched off after five alerts in a row could not be delivered.' else disabled_reason end
     where id = v_row.endpoint_id;
  end if;
  return v_result;
end
$$;

create or replace function public.prune_outbound_deliveries()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare v_n integer;
begin
  delete from public.outbound_deliveries where created_at < now() - interval '30 days';
  get diagnostics v_n = row_count;
  return v_n;
end
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'may_leave_workspace(uuid)', 'queue_hot_opportunity()', 'claim_outbound_deliveries(integer)',
    'finish_outbound_delivery(uuid, boolean, integer, text)', 'prune_outbound_deliveries()'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon, authenticated', f);
      execute format('grant execute on function public.%s to service_role', f);
    exception when undefined_object then null;
    end;
  end loop;
end $$;

create or replace function public.migration_0108_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
