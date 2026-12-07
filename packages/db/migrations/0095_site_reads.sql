-- 0095 · site_reads: a company's website, read at most once a week
--
-- The web-reading plan's phase 3 (docs/decisions/web-reading.md). `readSite`
-- reads a company's homepage and up to 14 more of its pages (pricing,
-- customers, careers …) and keeps them here for 7 days, so the same site is
-- not read again whichever workspace or job asks next.
--
-- ── Why it is shared across workspaces ───────────────────────────────────
--
-- What is stored is a public web page as anyone would see it, keyed by the
-- domain. Nothing a customer typed is in it. Storing it per workspace would
-- read the same public page once per customer and change nothing else.
--
-- What a shared table could reveal is *which* domains somebody is looking
-- at, so no session can read it at all: RLS is on with no policies, and
-- only the engine (service role) reads and writes it.
--
-- ── Retention ────────────────────────────────────────────────────────────
--
-- This is the one new copy of third-party text, so it keeps itself short:
-- `put_site_read` replaces a domain's pages and removes every row older than
-- the 7-day window, for all domains, on each write. A row is never older
-- than a week plus the gap between two site reads.

create table if not exists public.site_reads (
  domain        text not null check (length(domain) between 3 and 253),
  url           text not null check (length(url) <= 2048),
  kind          text not null check (kind in ('home', 'pricing', 'about', 'customers', 'careers', 'security', 'integrations', 'blog', 'contact')),
  title         text check (title is null or length(title) <= 500),
  markdown      text not null check (length(markdown) <= 70000),
  content_hash  text not null,
  read_at       timestamptz not null default now(),
  primary key (domain, url)
);

create index if not exists site_reads_read_at_idx on public.site_reads (read_at);

comment on table public.site_reads is
  'Public company web pages read by readSite (0095), kept 7 days and shared across workspaces. Service role only.';

alter table public.site_reads enable row level security;

revoke all on public.site_reads from public;
do $$
begin
  revoke all on public.site_reads from anon, authenticated;
exception when undefined_object then null;
end $$;

-- One domain's pages, replaced together, and the window enforced.
create or replace function public.put_site_read(p_domain text, p_read_at timestamptz, p_pages jsonb)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_n integer;
begin
  delete from public.site_reads where read_at < now() - interval '7 days';
  delete from public.site_reads where domain = p_domain;
  insert into public.site_reads (domain, url, kind, title, markdown, content_hash, read_at)
  select p_domain, p ->> 'url', p ->> 'kind', p ->> 'title', p ->> 'markdown', p ->> 'contentHash', p_read_at
  from jsonb_array_elements(p_pages) as p
  on conflict (domain, url) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.put_site_read(text, timestamptz, jsonb) from public;
do $$
begin
  revoke execute on function public.put_site_read(text, timestamptz, jsonb) from anon, authenticated;
  grant execute on function public.put_site_read(text, timestamptz, jsonb) to service_role;
exception when undefined_object or undefined_function then null;
end $$;

create or replace function public.migration_0095_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
