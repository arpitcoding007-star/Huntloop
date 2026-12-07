/**
 * What a Supabase database has before the first migration runs, for PGlite.
 *
 * `auth.users`, `auth.uid()` and friends are the minimum stubs the migrations
 * reference; `auth.uid()` reads a GUC so a test can impersonate a user, which
 * is exactly how PostgREST does it.
 *
 * DB-002 (audit pass 24): the roles too, and in the same order Supabase makes
 * them. On Supabase `anon`, `authenticated` and `service_role` exist before
 * any migration, and `alter default privileges` grants them EXECUTE on every
 * function a migration creates in `public` (and ALL on its tables). The
 * suites used to create the roles after the migrations, so every
 * `revoke … from anon, authenticated` was a no-op wrapped in
 * `exception when undefined_object`, and a definer function left callable
 * by anon could not fail a test. Now a migration's REVOKE runs against the
 * same grants it meets in production.
 */
export const SUPABASE_STUBS = `
create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  -- Supabase sets this once the address is proven (magic link, OAuth). A
  -- fixture user is a confirmed one unless a test says otherwise.
  email_confirmed_at timestamptz default now()
);
create table if not exists auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, factor_type text not null default 'totp', status text not null default 'unverified', created_at timestamptz not null default now());
create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

do $$
begin
  create role anon nologin;
exception when duplicate_object then null;
end $$;
do $$
begin
  create role authenticated nologin;
exception when duplicate_object then null;
end $$;
do $$
begin
  create role service_role nologin bypassrls;
exception when duplicate_object then null;
end $$;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;
