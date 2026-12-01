-- 0077 — the database requires the second step from anyone who has one (ML-2b, option a)
--
-- Two-step sign-in (ML-2) is enforced by the app: a person with a verified
-- authenticator who has only clicked the email link is sent to /login/verify.
-- The database did not know. A first-step (aal1) access token of an enrolled
-- person, taken from the browser before the code is entered, could still
-- call PostgREST and read or write everything their role allows.
--
-- Option (a) from the design notes, chosen by the owner on 1 Dec 2026: the
-- two helpers every tenant policy and every SECURITY DEFINER gate already
-- call — `user_org_ids()` for reads, `has_org_role()` for writes and RPCs —
-- now also require `mfa_satisfied()`. One place, and it covers the 21
-- SECURITY DEFINER functions that bypass row security and so would have
-- been missed by a restrictive policy per table (option b). Prototype and
-- timings: .claude/ml-2b/FINDINGS.md (local).
--
-- `mfa_satisfied()` is true when the token says `aal2`, or when the caller
-- has no verified factor (nothing to step up with: an unverified, half-
-- enrolled factor does not count). The engine runs as service_role and
-- bypasses row security; its calls carry no `sub`, so nothing changes there.
--
-- Left as they were, on purpose: `profiles` (a person's own row, which the
-- step-up screen may show) and the public catalogue reads. Both rely on
-- `auth.uid()`, not on the helpers.

create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
         where f.user_id = auth.uid() and f.status = 'verified'
      )
$$;

comment on function public.mfa_satisfied() is
  'True when the session has passed two-step sign-in, or the caller has no verified factor (0077, ML-2b).';

create or replace function public.has_org_role(target_org uuid, min_role org_role)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select public.mfa_satisfied() and exists (
    select 1
    from public.memberships m
    join public.organizations o on o.id = m.org_id
    where m.org_id = target_org
      and m.user_id = auth.uid()
      and m.deleted_at is null
      and o.deleted_at is null
      -- owner < admin < member < viewer: a lower ordinal is more authority.
      and m.role <= min_role
  )
$$;

create or replace function public.user_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select m.org_id
  from public.memberships m
  join public.organizations o on o.id = m.org_id
  where m.user_id = auth.uid()
    and m.deleted_at is null
    and o.deleted_at is null
    and public.mfa_satisfied()
$$;

-- Left executable by everyone, as Postgres creates functions: it only says
-- whether the caller has passed the second step, and the helpers call it as
-- definer either way.

create or replace function public.migration_0077_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
