-- 0073 — notifications: one feed per person (design/navigation/PLAN.md §5.6, D-4)
--
-- A notification is an event addressed to one person. It is read or unread,
-- and it can be archived. A Needs-you item is work: it stays until it is
-- done. The two link to each other and never merge, so the bell does not
-- become a second queue.
--
-- Approved by the owner on 29 Nov 2026 with one change from the plan: the
-- Exchange keeps `exchange_notifications`. Its queue functions (0064, 0068),
-- the suspension trigger (0065) and the email digest all write and read that
-- table, and moving its rows behind a compatibility view would put every one
-- of them on the critical path of this migration. The app reads both tables
-- into one feed instead; the Exchange rows are the "exchange" category.
--
--   · `notifications`: one row per person per event, unique by `dedupe_key`,
--     so a writer that fires twice writes once.
--   · Rows are written by triggers on the tables where each event already
--     lands, so no code path can forget to notify:
--       join_requests insert              → owners and admins   (team, action)
--       inbound message insert            → the thread's assignee, else the
--                                           opportunity's owner, else owners
--                                           and admins          (replies, action
--                                           on a Hot opportunity, else important)
--       opportunity becomes Hot           → its owner, else owners and admins
--                                                               (opportunities, important)
--       opportunity assigned to someone   → them, unless they did it
--                                                               (for_you, important)
--       a member joins                    → owners and admins   (team, fyi)
--       a usage counter crosses 80%/100%  → owners and admins   (system,
--                                           important / action)
--   · Finishing the work reads the notification: deciding a join request
--     marks its notifications read.
--   · A person can mute a category (`notification_preferences.muted_categories`);
--     a muted category is not written at all.
--   · Sessions read their own rows (RLS) and change read and archived state
--     only through `notifications_mark_read` and `notifications_archive`.

-- ── The feed ────────────────────────────────────────────────────────────────

create table if not exists public.notifications (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  kind          text not null check (kind in
                  ('join_requested', 'reply_received', 'hot_opportunity', 'assigned',
                   'member_joined', 'quota_warning', 'quota_reached')),
  category      text not null check (category in
                  ('for_you', 'replies', 'opportunities', 'team', 'system')),
  priority      text not null check (priority in ('action', 'important', 'fyi')),
  title         text not null check (length(title) between 1 and 300),
  body          text check (body is null or length(body) <= 600),
  -- A path inside the app, e.g. /acme/inbox.
  href          text not null check (href ~ '^/'),
  subject_type  text check (subject_type is null or subject_type in
                  ('join_request', 'thread', 'opportunity', 'membership', 'usage')),
  subject_id    uuid,
  -- Rows that collapse into one in the feed ("3 replies on Acme").
  group_key     text,
  dedupe_key    text not null unique,
  actor_id      uuid references auth.users(id) on delete set null,
  read_at       timestamptz,
  archived_at   timestamptz,
  created_at    timestamptz not null default now()
);

comment on table public.notifications is
  'One row per person per event (0073): the in-app notification feed. The Exchange keeps exchange_notifications (0064).';

create index if not exists notifications_user_idx
  on public.notifications (user_id, org_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id, org_id, priority) where read_at is null and archived_at is null;
create index if not exists notifications_org_fk_idx on public.notifications (org_id);
create index if not exists notifications_actor_fk_idx on public.notifications (actor_id);
create index if not exists notifications_subject_idx on public.notifications (subject_type, subject_id);

alter table public.notifications enable row level security;
drop policy if exists notifications_own on public.notifications;
create policy notifications_own on public.notifications
  for select using (user_id = auth.uid() and org_id in (select public.user_org_ids()));
-- No write policy: rows come from the triggers below; state through the functions.

-- ── Muting ──────────────────────────────────────────────────────────────────

alter table public.notification_preferences
  add column if not exists muted_categories text[] not null default '{}';

-- ── Writing ─────────────────────────────────────────────────────────────────

/* One row, unless the person muted the category or already has this event.
   Not callable from a session: the triggers are its only callers. */
create or replace function public.notify(
  p_org uuid, p_user uuid, p_kind text, p_category text, p_priority text,
  p_title text, p_body text, p_href text, p_subject_type text, p_subject_id uuid,
  p_group_key text, p_dedupe_key text, p_actor uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_user is null then
    return;
  end if;
  if exists (
    select 1 from public.notification_preferences np
     where np.org_id = p_org and np.user_id = p_user and p_category = any (np.muted_categories)
  ) then
    return;
  end if;
  insert into public.notifications
    (org_id, user_id, kind, category, priority, title, body, href,
     subject_type, subject_id, group_key, dedupe_key, actor_id)
  values
    (p_org, p_user, p_kind, p_category, p_priority, left(p_title, 300), left(p_body, 600), p_href,
     p_subject_type, p_subject_id, p_group_key, p_dedupe_key, p_actor)
  on conflict (dedupe_key) do nothing;
end
$$;

/* The owners and admins of a workspace, live members only. */
create or replace function public.org_admin_ids(p_org uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select m.user_id from public.memberships m
   where m.org_id = p_org and m.deleted_at is null and m.role in ('owner', 'admin')
$$;

create or replace function public.org_slug(p_org uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select slug from public.organizations where id = p_org
$$;

-- Join requests: the admins hear; deciding reads it.
create or replace function public.notify_join_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_admin uuid;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    for v_admin in select public.org_admin_ids(new.org_id) loop
      perform public.notify(new.org_id, v_admin, 'join_requested', 'team', 'action',
        new.email || ' asked to join this workspace', null,
        '/' || public.org_slug(new.org_id) || '/team',
        'join_request', new.id, null, 'join:' || new.id || ':' || v_admin, new.user_id);
    end loop;
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status <> 'pending' then
    update public.notifications set read_at = coalesce(read_at, now())
     where subject_type = 'join_request' and subject_id = new.id;
  end if;
  return new;
end
$$;

drop trigger if exists join_requests_notify on public.join_requests;
create trigger join_requests_notify after insert or update of status on public.join_requests
  for each row execute function public.notify_join_request();

-- Replies: whoever owns the conversation hears.
create or replace function public.notify_reply()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_thread public.threads;
  v_opp public.opportunities;
  v_company text;
  v_user uuid;
  v_found boolean := false;
begin
  if new.direction <> 'inbound' or new.thread_id is null or new.deleted_at is not null then
    return new;
  end if;
  select * into v_thread from public.threads where id = new.thread_id;
  if v_thread.id is null then
    return new;
  end if;
  if v_thread.opportunity_id is not null then
    select * into v_opp from public.opportunities where id = v_thread.opportunity_id;
    select c.name into v_company from public.companies c where c.id = v_opp.company_id;
  end if;
  for v_user in
    select coalesce(v_thread.assignee_id, v_opp.owner_id) where coalesce(v_thread.assignee_id, v_opp.owner_id) is not null
    union
    select public.org_admin_ids(new.org_id) where coalesce(v_thread.assignee_id, v_opp.owner_id) is null
  loop
    v_found := true;
    perform public.notify(new.org_id, v_user, 'reply_received', 'replies',
      case when v_opp.priority = 'hot' then 'action' else 'important' end,
      'New reply' || coalesce(' from ' || v_company, ''),
      left(coalesce(nullif(new.subject, ''), v_thread.subject), 200),
      '/' || public.org_slug(new.org_id) || '/inbox',
      'thread', v_thread.id, 'thread:' || v_thread.id, 'reply:' || new.id || ':' || v_user, null);
  end loop;
  return new;
end
$$;

drop trigger if exists messages_notify_reply on public.messages;
create trigger messages_notify_reply after insert on public.messages
  for each row execute function public.notify_reply();

-- Opportunities: becoming Hot, and being assigned.
create or replace function public.notify_opportunity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_company text;
  v_user uuid;
  v_slug text;
begin
  if new.deleted_at is not null then
    return new;
  end if;
  select c.name into v_company from public.companies c where c.id = new.company_id;
  v_slug := public.org_slug(new.org_id);

  if new.priority = 'hot' and (tg_op = 'INSERT' or old.priority is distinct from 'hot') then
    for v_user in
      select new.owner_id where new.owner_id is not null
      union
      select public.org_admin_ids(new.org_id) where new.owner_id is null
    loop
      perform public.notify(new.org_id, v_user, 'hot_opportunity', 'opportunities', 'important',
        coalesce(v_company, 'An account') || ' is now Hot', left(new.priority_reason, 300),
        '/' || v_slug || '/opportunities/' || new.id,
        'opportunity', new.id, 'hot', 'hot:' || new.id || ':' || v_user || ':' || to_char(now(), 'YYYY-MM-DD'), null);
    end loop;
  end if;

  if tg_op = 'UPDATE' and new.owner_id is not null and new.owner_id is distinct from old.owner_id
     and new.owner_id is distinct from auth.uid() then
    perform public.notify(new.org_id, new.owner_id, 'assigned', 'for_you', 'important',
      coalesce(v_company, 'An opportunity') || ' was assigned to you', null,
      '/' || v_slug || '/opportunities/' || new.id,
      'opportunity', new.id, null, 'assigned:' || new.id || ':' || new.owner_id || ':' || extract(epoch from now())::bigint,
      auth.uid());
  end if;
  return new;
end
$$;

drop trigger if exists opportunities_notify on public.opportunities;
create trigger opportunities_notify after insert or update of priority, owner_id on public.opportunities
  for each row execute function public.notify_opportunity();

-- A member joins: the admins hear, as an FYI.
create or replace function public.notify_member_joined()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_admin uuid;
  v_name text;
begin
  if new.deleted_at is not null then
    return new;
  end if;
  select coalesce(nullif(p.full_name, ''), p.email) into v_name from public.profiles p where p.id = new.user_id;
  for v_admin in select public.org_admin_ids(new.org_id) loop
    if v_admin <> new.user_id then
      perform public.notify(new.org_id, v_admin, 'member_joined', 'team', 'fyi',
        coalesce(v_name, 'Someone') || ' joined as ' || new.role, null,
        '/' || public.org_slug(new.org_id) || '/team',
        'membership', new.id, 'joined', 'joined:' || new.id || ':' || v_admin, new.invited_by);
    end if;
  end loop;
  return new;
end
$$;

drop trigger if exists memberships_notify_joined on public.memberships;
create trigger memberships_notify_joined after insert on public.memberships
  for each row execute function public.notify_member_joined();

-- Quota: crossing four fifths, and reaching the limit.
create or replace function public.notify_quota()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_limit bigint;
  v_admin uuid;
  v_level text;
  v_label text;
begin
  select coalesce(new."limit", nullif(p.limits ->> new.metric, '')::bigint)
    into v_limit
    from public.organizations o left join public.plans p on p.id = o.plan_id
   where o.id = new.org_id;
  if v_limit is null or v_limit <= 0 then
    return new;
  end if;
  if new.used >= v_limit and coalesce(old.used, 0) < v_limit then
    v_level := 'reached';
  elsif new.used * 5 >= v_limit * 4 and coalesce(old.used, 0) * 5 < v_limit * 4 then
    v_level := 'warning';
  else
    return new;
  end if;
  v_label := case new.metric
    when 'ai_runs' then 'Model runs' when 'emails' then 'Emails sent'
    when 'enrichments' then 'Enrichments' when 'opportunities' then 'Qualified opportunities'
    else initcap(replace(new.metric, '_', ' ')) end;
  for v_admin in select public.org_admin_ids(new.org_id) loop
    perform public.notify(new.org_id, v_admin,
      case v_level when 'reached' then 'quota_reached' else 'quota_warning' end, 'system',
      case v_level when 'reached' then 'action' else 'important' end,
      case v_level when 'reached' then v_label || ': this month''s limit is reached'
                   else v_label || ': four fifths of this month''s limit is used' end,
      new.used || ' of ' || v_limit || ' this month',
      '/' || public.org_slug(new.org_id) || '/settings#usage',
      'usage', new.id, null, 'quota:' || new.id || ':' || v_level || ':' || v_admin, null);
  end loop;
  return new;
end
$$;

drop trigger if exists usage_counters_notify on public.usage_counters;
create trigger usage_counters_notify after insert or update of used on public.usage_counters
  for each row execute function public.notify_quota();

-- ── Read and archived state, for the person themselves ─────────────────────

/* Marks the caller's notifications read: the ids given, or all of them when
   p_ids is null. Returns how many changed. */
create or replace function public.notifications_mark_read(p_org uuid, p_ids uuid[] default null)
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
  update public.notifications
     set read_at = now()
   where user_id = auth.uid() and org_id = p_org and read_at is null
     and (p_ids is null or id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

/* Archives the caller's notifications (and reads them). Archived rows stay
   90 days under the Archived tab. */
create or replace function public.notifications_archive(p_org uuid, p_ids uuid[])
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
  update public.notifications
     set archived_at = now(), read_at = coalesce(read_at, now())
   where user_id = auth.uid() and org_id = p_org and archived_at is null and id = any (p_ids);
  get diagnostics v_count = row_count;
  return v_count;
end
$$;

/* Mutes or unmutes a category for the caller in this workspace. */
create or replace function public.notifications_set_muted(p_org uuid, p_categories text[])
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if auth.uid() is null or p_org not in (select public.user_org_ids()) then
    raise exception 'Not a member of this workspace.' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(p_categories) c where c not in ('for_you', 'replies', 'opportunities', 'team', 'system')) then
    raise exception 'Unknown category.' using errcode = '22023';
  end if;
  insert into public.notification_preferences (org_id, user_id, muted_categories)
  values (p_org, auth.uid(), p_categories)
  on conflict (org_id, user_id) do update set muted_categories = excluded.muted_categories;
end
$$;

-- ── Privileges ──────────────────────────────────────────────────────────────

/* The engine-only functions, as 0068 listed them, plus the three writers'
   helpers here. `db:doctor` fails on any that a session can run. */
create or replace function public.engine_only_exposed()
returns table (function_name text, role_name text)
language sql
stable
set search_path = public, pg_catalog
as $$
  select p.oid::regprocedure::text, r.rolname::text
    from pg_proc p
    cross join pg_roles r
   where p.pronamespace = 'public'::regnamespace
     and r.rolname in ('anon', 'authenticated')
     and p.proname in (
       'exchange_prune', 'exchange_expire', 'exchange_recall_offerings',
       'exchange_queue_notifications', 'exchange_prune_notifications', 'exchange_need_recipients',
       'exchange_intro_side', 'exchange_audit_intro', 'exchange_report_queue',
       'exchange_resolve_report', 'exchange_lift_suspension', 'exchange_suspended',
       'exchange_demand_k', 'exchange_score_intent', 'engine_only_exposed', 'firewall_stop_sequences',
       'exchange_metrics', 'exchange_needs_due',
       'write_audit_log_internal', 'increment_usage_internal', 'check_quota_internal',
       'claim_job_executions', 'prune_job_executions', 'requeue_stalled_jobs',
       'reserve_provider_credit', 'settle_provider_credit',
       'claim_contact_lane', 'release_contact_lane', 'due_sends_fair',
       'claim_due_discovery_queries',
       'notify', 'org_admin_ids', 'org_slug')
     and has_function_privilege(r.oid, p.oid, 'execute')
$$;

-- Supabase grants new functions to anon and authenticated by default, so each
-- revoke names them; the guard keeps a database without those roles working.
do $$
declare
  v_fn text;
begin
  -- Engine only: nobody in a session runs these.
  for v_fn in
    select p.oid::regprocedure::text from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('notify', 'org_admin_ids', 'org_slug', 'engine_only_exposed',
                         'notify_join_request', 'notify_reply', 'notify_opportunity',
                         'notify_member_joined', 'notify_quota')
  loop
    execute format('revoke all on function %s from public', v_fn);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from anon', v_fn);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke all on function %s from authenticated', v_fn);
    end if;
  end loop;
  -- A person's own state: signed-in sessions only. Each checks auth.uid()
  -- and membership itself.
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.notifications_mark_read(uuid, uuid[]) from anon;
    revoke all on function public.notifications_archive(uuid, uuid[]) from anon;
    revoke all on function public.notifications_set_muted(uuid, text[]) from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.engine_only_exposed() to service_role;
  end if;
end
$$;

create or replace function public.migration_0073_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
