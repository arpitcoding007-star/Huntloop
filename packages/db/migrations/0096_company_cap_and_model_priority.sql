-- 0096 · The per-company contact cap is enforced, and a score keeps the
--        model's own priority
--
-- ── OUT-001: max_contacts_per_company ─────────────────────────────────────
--
-- `0017` added `organizations.max_contacts_per_company` (default 3) and the
-- help page and compliance doc advertised it, but `can_contact` never read
-- it. A sequence could write to nine people at one company in a week, which
-- is the fastest route to the sending domain being blocked there.
--
-- `can_contact` now refuses with `company_saturated` when the recipient
-- works at a company where this workspace has already written to that many
-- *other* addresses in the last 30 days. Somebody already written to stays
-- reachable: the cap limits how many people are approached, not whether a
-- conversation continues.
--
-- The recipient's company is the company of the person whose email this is
-- (`contact_points` → `people`), else the company whose canonical domain is
-- the address's domain. Written to means an outbound message that was sent,
-- on a thread whose opportunity is at that company. An address with no known
-- company is not capped: there is nothing to count it against.
--
-- Everything else in the function is `0017`'s, unchanged and in its order.
--
-- ── AI-106: opportunity_scores.model_priority ─────────────────────────────
--
-- A score kept the model's number (`model_score`) beside the rule-adjusted
-- one, but not the model's priority. Re-applying a changed rule set needs
-- both, so without it every rule change re-ran the whole qualification with
-- Opus and web fetch. Nullable: older rows have no such value, and the job
-- recovers it where the trace allows or asks the model as before.

alter table public.opportunity_scores
  add column if not exists model_priority text
    check (model_priority is null or model_priority in ('hot', 'warm', 'watch', 'ignore'));

comment on column public.opportunity_scores.model_priority is
  'The qualifier''s own priority, before the org''s rules. Lets a rule change '
  're-apply rules without a model call (AI-106). Null on rows written before 0096.';

create or replace function public.can_contact(
  p_org   uuid,
  p_email text
)
returns table (allowed boolean, reason text, detail jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_email     text := lower(trim(p_email));
  v_hash      text;
  v_org       record;
  v_freq      record;
  v_today     integer;
  v_company   uuid;
  v_others    integer;
begin
  if v_email is null or v_email = '' then
    return query select false, 'invalid_address', '{}'::jsonb;
    return;
  end if;

  v_hash := encode(sha256(v_email::bytea), 'hex');

  if public.is_suppressed(p_org, v_email) then
    return query select false, 'suppressed', '{}'::jsonb;
    return;
  end if;

  if exists (
    select 1 from public.suppressions s
    where s.org_id = p_org and s.value_hash = v_hash
  ) then
    return query select false, 'suppressed', '{}'::jsonb;
    return;
  end if;

  select min_days_between_contacts, max_sends_per_contact_30d, max_sends_per_day,
         max_contacts_per_company
    into v_org
  from public.organizations where id = p_org;

  if not found then
    return query select false, 'unknown_org', '{}'::jsonb;
    return;
  end if;

  select * into v_freq
  from public.contact_frequency
  where org_id = p_org and email = v_email;

  if found then
    if v_freq.last_sent_at is not null
       and (v_freq.last_reply_at is null or v_freq.last_reply_at < v_freq.last_sent_at)
       and v_freq.last_sent_at > now() - make_interval(days => v_org.min_days_between_contacts)
    then
      return query select false, 'too_soon',
        jsonb_build_object(
          'lastSentAt', v_freq.last_sent_at,
          'minDays', v_org.min_days_between_contacts
        );
      return;
    end if;

    if v_freq.window_start > now() - interval '30 days'
       and v_freq.sends_30d >= v_org.max_sends_per_contact_30d
    then
      return query select false, 'frequency_cap',
        jsonb_build_object('sends30d', v_freq.sends_30d, 'cap', v_org.max_sends_per_contact_30d);
      return;
    end if;
  end if;

  -- OUT-001: the per-company cap.
  select p.company_id into v_company
  from public.contact_points cp
  join public.people p on p.id = cp.person_id and p.org_id = p_org
  where cp.org_id = p_org
    and cp.kind = 'email'
    and lower(cp.value) = v_email
    and cp.deleted_at is null
    and p.deleted_at is null
    and p.company_id is not null
  limit 1;

  if v_company is null then
    select c.id into v_company
    from public.companies c
    where c.org_id = p_org
      and c.deleted_at is null
      and lower(c.canonical_domain) = split_part(v_email, '@', 2)
    limit 1;
  end if;

  if v_company is not null then
    select count(distinct lower(m.to_email)) into v_others
    from public.messages m
    join public.threads t on t.id = m.thread_id
    join public.opportunities o on o.id = t.opportunity_id
    where m.org_id = p_org
      and m.direction = 'outbound'
      and m.sent_at > now() - interval '30 days'
      and o.company_id = v_company
      and lower(m.to_email) <> v_email;

    if v_others >= v_org.max_contacts_per_company then
      return query select false, 'company_saturated',
        jsonb_build_object('contacted30d', v_others, 'cap', v_org.max_contacts_per_company);
      return;
    end if;
  end if;

  if v_org.max_sends_per_day is not null then
    select count(*) into v_today
    from public.messages m
    where m.org_id = p_org
      and m.direction = 'outbound'
      and m.sent_at >= date_trunc('day', now());

    if v_today >= v_org.max_sends_per_day then
      return query select false, 'org_daily_cap',
        jsonb_build_object('sentToday', v_today, 'cap', v_org.max_sends_per_day);
      return;
    end if;
  end if;

  return query select true, 'ok', '{}'::jsonb;
end;
$$;

create or replace function public.migration_0096_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
