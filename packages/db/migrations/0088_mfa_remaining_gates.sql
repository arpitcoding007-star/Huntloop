-- 0088 — the three gates 0077 did not reach require the second step too (pass 23, A3)
--
-- 0077 made `user_org_ids()` and `has_org_role()` require `mfa_satisfied()`,
-- which covers every tenant policy and every SECURITY DEFINER function that
-- calls them. Three user-callable definer functions do not: each checks the
-- caller itself, by `auth.uid()` and a direct read of `memberships`, so a
-- first-step (aal1) token of somebody with a verified authenticator still
-- passed them. Taken from the browser before the code is entered, that token
-- could:
--
--   · delete_own_account()   delete the account, permanently (probe-confirmed
--                            on the PGlite harness, audit/pass-23)
--   · advance_onboarding()   move a workspace's onboarding step
--   · write_audit_log()      write entries into a workspace's audit trail
--
-- Each is redefined unchanged apart from one check after the "who is calling"
-- check. The bodies are copied from their latest definitions (0029, 0024,
-- 0007). `create or replace` keeps the existing grants.
--
-- Left as they are, on purpose: create_organization, accept_invitation,
-- request_to_join and claim_research act on the caller's own identity, and
-- what they produce is a membership the first-step session cannot then read;
-- the engine- and trigger-side definer functions run without a person's
-- session.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, pg_catalog, auth
as $$
declare
  v_user uuid := auth.uid();
  v_blocking text[];
begin
  if v_user is null then
    raise exception 'delete_own_account: no authenticated user';
  end if;

  -- 0088: a first-step session of somebody with an authenticator is refused,
  -- as every helper-gated policy has refused it since 0077.
  if not public.mfa_satisfied() then
    raise exception 'delete_own_account: finish two-step sign-in first' using errcode = '42501';
  end if;

  select array_agg(o.name order by o.name)
    into v_blocking
  from public.memberships m
  join public.organizations o on o.id = m.org_id
  where m.user_id = v_user
    and m.role = 'owner'
    and o.deleted_at is null
    and (
      select count(*) from public.memberships m2
      where m2.org_id = m.org_id and m2.role = 'owner' and m2.user_id <> v_user
    ) = 0;

  if v_blocking is not null and cardinality(v_blocking) > 0 then
    raise exception
      'delete_own_account: sole owner of %. Delete the workspace, or make somebody else an owner, first.',
      array_to_string(v_blocking, ', ');
  end if;

  -- Memberships cascade from auth.users, but deleting them explicitly first
  -- keeps the seat count correct even if the auth delete is rolled back by a
  -- constraint added later. Idempotent either way.
  delete from public.memberships where user_id = v_user;
  delete from auth.users where id = v_user;
end;
$$;

create or replace function public.advance_onboarding(
  p_org   uuid,
  p_step  text,
  p_goals text[] default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_step text;
begin
  if v_user is null then
    raise exception 'advance_onboarding requires an authenticated caller';
  end if;

  -- 0088: a first-step session of somebody with an authenticator is refused,
  -- as every helper-gated policy has refused it since 0077.
  if not public.mfa_satisfied() then
    raise exception 'advance_onboarding: finish two-step sign-in first' using errcode = '42501';
  end if;

  -- DEFINER bypasses RLS, so this membership test is the entire tenant
  -- boundary for this function. Same shape as `write_audit_log` in `0007`.
  if not exists (
    select 1 from public.memberships m
     where m.org_id = p_org and m.user_id = v_user and m.deleted_at is null
  ) then
    raise exception 'not a member of the requested organisation';
  end if;

  if p_step is null or p_step not in (
    'you', 'company', 'goals', 'icp', 'sources', 'building', 'review', 'done'
  ) then
    raise exception 'advance_onboarding: % is not an onboarding step', p_step;
  end if;

  update public.organizations
     set onboarding_step = p_step,
         goals = coalesce(p_goals, goals),
         -- Set once and never cleared. "When did this workspace finish
         -- setting up" is a fact about the past, and a user who revisits the
         -- ICP screen a month later has not un-onboarded.
         onboarding_completed_at = case
           when p_step = 'done' then coalesce(onboarding_completed_at, now())
           else onboarding_completed_at
         end
   where id = p_org
   returning onboarding_step into v_step;

  if v_step is null then
    raise exception 'advance_onboarding: organisation % not found', p_org;
  end if;

  return v_step;
end;
$$;

create or replace function public.write_audit_log(
  p_org         uuid,
  p_action      text,
  p_target_type text default null,
  p_target_id   uuid default null,
  p_meta        jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_id   uuid;
begin
  if v_user is null then
    raise exception 'write_audit_log requires an authenticated caller';
  end if;

  -- 0088: a first-step session of somebody with an authenticator is refused,
  -- as every helper-gated policy has refused it since 0077.
  if not public.mfa_satisfied() then
    raise exception 'write_audit_log: finish two-step sign-in first' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = v_user and m.deleted_at is null
  ) then
    raise exception 'not a member of the requested organisation';
  end if;

  insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
  values (p_org, v_user, p_action, p_target_type, p_target_id, coalesce(p_meta, '{}'::jsonb))
  returning id into v_id;

  return v_id;
end
$$;

comment on function public.delete_own_account() is
  'Deletes the calling user. Takes no arguments on purpose: there is no id '
  'for a caller to substitute, so it can only ever delete auth.uid(). '
  'Requires the second step from anyone who has one (0088).';

create or replace function public.migration_0088_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
