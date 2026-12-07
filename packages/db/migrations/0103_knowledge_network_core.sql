-- 0103 — the Knowledge Network core (plan P2-1, P2-3, P2-4, P3-5 first cut)
--
-- One shared record per public business, built once and reused by every
-- workspace, so the same company is not researched, enriched and paid for
-- again by each tenant. This migration is the store and its rules; filling it
-- (ingest jobs, seeding) comes after.
--
-- ── The rules this enforces ────────────────────────────────────────────────
--
--   · Shared, not tenant data. No `org_id` on any kn_* row, and no tenant
--     value is ever copied in: workspaces keep their own `companies` rows.
--   · No session can read or write a kn_* table. RLS is on with no policies,
--     and anon/authenticated have no grants. Writes go through service-role
--     functions (the ingest jobs); reads go through `kn_search`, which returns
--     only active, public entities, capped.
--   · Typed attributes. A fact names a registered key (`kn_attributes`), so
--     the shared record cannot sprawl into free text, and unknown is absent,
--     never 0 or false.
--   · Removal wins. A tombstone (by hash, so the removed value is not kept)
--     stops ingest from writing that domain, email or URL again, and
--     `kn_upsert_org` checks it before writing anything.
--   · Work is coalesced. `kn_enqueue_ingest` keeps one open job per target, so
--     fifty requests for the same site are one fetch; jobs are leased, so two
--     workers never take the same one.
--
-- Not here yet (plan P2-2, P2-5, P3-4, P3-8): categories and per-category
-- attributes, relations, affiliations, channels, claims, suggestions, the
-- trigram resolver, and the company page showing shared facts. Search is
-- full-text plus name prefix; trigram similarity waits for pg_trgm.

-- ── Sources and documents ──────────────────────────────────────────────────

create table if not exists public.kn_sources (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('own_site', 'owner', 'open_dataset', 'licensed_feed', 'public_web', 'registry')),
  name        text not null unique check (char_length(name) between 1 and 200),
  licence_terms_url text,
  may_share   boolean not null default false,
  retention_days integer check (retention_days is null or retention_days > 0),
  attribution_required boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.kn_documents (
  id              uuid primary key default gen_random_uuid(),
  url             text not null unique check (url ~ '^https?://'),
  domain          text not null,
  fetched_at      timestamptz not null default now(),
  http_status     integer,
  etag            text,
  last_modified   text,
  content_hash    text,
  section_hashes  jsonb not null default '{}'::jsonb,
  body_retained_until timestamptz,
  robots_ok       boolean not null default true,
  rendered        boolean not null default false
);
create index if not exists kn_documents_domain_idx on public.kn_documents (domain);

-- ── Entities and their keys ────────────────────────────────────────────────

create table if not exists public.kn_entities (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('organization', 'person', 'offering', 'brand', 'site')),
  display_name     text not null check (char_length(display_name) between 1 and 300),
  primary_domain   text,
  country          text check (country is null or country ~ '^[A-Z]{2}$'),
  status           text not null default 'active' check (status in ('active', 'merged', 'removed')),
  merged_into      uuid references public.kn_entities (id),
  visibility       text not null default 'public' check (visibility in ('public', 'claimed_only', 'hidden')),
  verified_at      timestamptz,
  first_seen_at    timestamptz not null default now(),
  last_verified_at timestamptz,
  version          integer not null default 1,
  check ((status = 'merged') = (merged_into is not null))
);
create index if not exists kn_entities_domain_idx on public.kn_entities (primary_domain) where status = 'active';

create table if not exists public.kn_identifiers (
  id         uuid primary key default gen_random_uuid(),
  entity_id  uuid not null references public.kn_entities (id) on delete cascade,
  scheme     text not null check (scheme in ('domain', 'lei', 'wikidata', 'uk_company', 'in_cin', 'in_gstin', 'eu_vat', 'duns', 'linkedin_company', 'crunchbase')),
  value      text not null check (char_length(value) between 1 and 200),
  source_id  uuid references public.kn_sources (id),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
-- One live owner per key: the resolver's first and strongest rule.
create unique index if not exists kn_identifiers_live_key on public.kn_identifiers (scheme, value) where active;

create table if not exists public.kn_aliases (
  entity_id uuid not null references public.kn_entities (id) on delete cascade,
  alias     text not null check (char_length(alias) between 1 and 300),
  lang      text,
  kind      text not null check (kind in ('legal', 'trade', 'former', 'abbrev')),
  primary key (entity_id, alias)
);

create table if not exists public.kn_entity_versions (
  entity_id uuid not null references public.kn_entities (id) on delete cascade,
  version   integer not null,
  change    jsonb not null,
  actor     text not null,
  at        timestamptz not null default now(),
  primary key (entity_id, version)
);

-- ── Typed facts ────────────────────────────────────────────────────────────

create table if not exists public.kn_attributes (
  key          text primary key check (key ~ '^(org|person|offering|brand|site)\.[a-z0-9_]+$'),
  datatype     text not null check (datatype in ('bool', 'int', 'numeric_range', 'money_range', 'enum', 'enum_set', 'text', 'url', 'date')),
  unit         text,
  enum_values  text[],
  volatility   text not null check (volatility in ('stable', 'slow', 'fast', 'live')),
  refresh_days integer not null check (refresh_days > 0),
  sensitivity  text not null default 'public' check (sensitivity in ('public', 'personal', 'special')),
  shareable    boolean not null default true,
  check ((datatype in ('enum', 'enum_set')) = (enum_values is not null))
);

create table if not exists public.kn_facts (
  id            uuid primary key default gen_random_uuid(),
  entity_id     uuid not null references public.kn_entities (id) on delete cascade,
  attr_key      text not null references public.kn_attributes (key),
  v_bool        boolean,
  v_num         numeric,
  v_range       numrange,
  v_text        text check (v_text is null or char_length(v_text) <= 2000),
  v_enum        text[],
  v_json        jsonb,
  unit          text,
  currency      text check (currency is null or currency ~ '^[A-Z]{3}$'),
  status        text not null check (status in ('fact', 'inference', 'unknown', 'disputed')),
  confidence    numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  source_id     uuid not null references public.kn_sources (id),
  document_id   uuid references public.kn_documents (id) on delete set null,
  quote         text check (quote is null or char_length(quote) <= 1000),
  observed_at   timestamptz not null default now(),
  valid_from    timestamptz,
  valid_to      timestamptz,
  last_verified_at timestamptz,
  expires_at    timestamptz,
  licence       text not null check (licence in ('open', 'owner_published', 'public_web', 'licensed_shared')),
  superseded_by uuid references public.kn_facts (id),
  created_by    text not null check (created_by in ('ingest', 'owner', 'review')),
  -- §7 in the database: a fact names where it was read; a confidence belongs
  -- to an inference only; an unknown carries no value.
  check (status <> 'fact' or quote is not null or created_by = 'owner'),
  check (confidence is null or status = 'inference'),
  check (status <> 'unknown' or (v_bool is null and v_num is null and v_range is null and v_text is null and v_enum is null and v_json is null))
);
create index if not exists kn_facts_current_idx on public.kn_facts (entity_id, attr_key) where superseded_by is null;

-- The value a reader should use: latest non-superseded, non-expired fact per
-- attribute, with its freshness from the attribute's refresh period.
create or replace view public.kn_current_facts
with (security_invoker = true) as
select distinct on (f.entity_id, f.attr_key)
  f.*,
  case
    when coalesce(f.last_verified_at, f.observed_at) > now() - make_interval(days => a.refresh_days) then 'fresh'
    when coalesce(f.last_verified_at, f.observed_at) > now() - make_interval(days => a.refresh_days * 2) then 'ageing'
    else 'stale'
  end as freshness
from public.kn_facts f
join public.kn_attributes a on a.key = f.attr_key
where f.superseded_by is null and (f.expires_at is null or f.expires_at > now())
order by f.entity_id, f.attr_key, coalesce(f.last_verified_at, f.observed_at) desc;

-- ── Removal ────────────────────────────────────────────────────────────────

create table if not exists public.kn_tombstones (
  scheme     text not null check (scheme in ('domain', 'email', 'person', 'url')),
  value_hash text not null check (value_hash ~ '^[0-9a-f]{64}$'),
  reason     text not null check (reason in ('owner_removal', 'person_opt_out', 'legal', 'abuse')),
  scope      text not null check (scope in ('entity', 'channel', 'person')),
  created_at timestamptz not null default now(),
  primary key (scheme, value_hash)
);

-- ── Ingest work ────────────────────────────────────────────────────────────

create table if not exists public.kn_ingest_jobs (
  id           uuid primary key default gen_random_uuid(),
  target_key   text not null check (char_length(target_key) between 1 and 2048),
  reason       text not null check (reason in ('tenant_view', 'seed', 'refresh', 'owner_request')),
  priority     integer not null default 0,
  status       text not null default 'queued' check (status in ('queued', 'leased', 'done', 'failed', 'skipped')),
  lease_owner  text,
  lease_until  timestamptz,
  attempts     integer not null default 0,
  budget_cents numeric not null default 0 check (budget_cents >= 0),
  requests     integer not null default 1,
  last_error   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- One open job per target: the coalescing rule.
create unique index if not exists kn_ingest_jobs_open_target on public.kn_ingest_jobs (target_key) where status in ('queued', 'leased');
create index if not exists kn_ingest_jobs_ready_idx on public.kn_ingest_jobs (priority desc, created_at) where status = 'queued';

-- ── Search ─────────────────────────────────────────────────────────────────

create table if not exists public.kn_search (
  entity_id       uuid primary key references public.kn_entities (id) on delete cascade,
  kind            text not null,
  name            text not null,
  doc             tsvector not null,
  facets          jsonb not null default '{}'::jsonb,
  countries       text[] not null default '{}',
  quality_score   numeric not null default 0,
  freshness_score numeric not null default 0,
  updated_at      timestamptz not null default now()
);
create index if not exists kn_search_doc_idx on public.kn_search using gin (doc);
create index if not exists kn_search_name_idx on public.kn_search (lower(name) text_pattern_ops);

-- Every foreign key indexed: merges, removals and source retirement look rows up by these.
create index if not exists kn_entities_merged_into_idx on public.kn_entities (merged_into) where merged_into is not null;
create index if not exists kn_identifiers_entity_idx on public.kn_identifiers (entity_id);
create index if not exists kn_identifiers_source_idx on public.kn_identifiers (source_id);
create index if not exists kn_facts_entity_idx on public.kn_facts (entity_id);
create index if not exists kn_facts_attr_idx on public.kn_facts (attr_key);
create index if not exists kn_facts_source_idx on public.kn_facts (source_id);
create index if not exists kn_facts_document_idx on public.kn_facts (document_id);
create index if not exists kn_facts_superseded_idx on public.kn_facts (superseded_by);

-- ── Lockdown: every table service-role only ────────────────────────────────

do $$
declare
  t text;
begin
  foreach t in array array['kn_sources', 'kn_documents', 'kn_entities', 'kn_identifiers', 'kn_aliases',
    'kn_entity_versions', 'kn_attributes', 'kn_facts', 'kn_tombstones', 'kn_ingest_jobs', 'kn_search']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    begin
      execute format('revoke all on public.%I from anon, authenticated', t);
    exception when undefined_object then null;
    end;
  end loop;
  begin
    revoke all on public.kn_current_facts from public, anon, authenticated;
  exception when undefined_object then null;
  end;
end $$;

-- ── Functions ──────────────────────────────────────────────────────────────

-- The hash a tombstone stores: lower-cased, trimmed, sha256 (core since 11).
create or replace function public.kn_hash(p_value text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$ select encode(sha256(convert_to(lower(trim(p_value)), 'UTF8')), 'hex') $$;

create or replace function public.kn_is_tombstoned(p_scheme text, p_value text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$ select exists (select 1 from public.kn_tombstones where scheme = p_scheme and value_hash = public.kn_hash(p_value)) $$;

-- Remove a domain: tombstone it, mark its entity removed, drop it from search.
create or replace function public.kn_remove_domain(p_domain text, p_reason text)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_n integer;
begin
  insert into public.kn_tombstones (scheme, value_hash, reason, scope)
  values ('domain', public.kn_hash(p_domain), p_reason, 'entity')
  on conflict do nothing;
  update public.kn_entities e set status = 'removed', visibility = 'hidden', version = version + 1
  where e.id in (select entity_id from public.kn_identifiers where scheme = 'domain' and value = lower(trim(p_domain)) and active)
    and e.status = 'active';
  get diagnostics v_n = row_count;
  delete from public.kn_search where entity_id in (select entity_id from public.kn_identifiers where scheme = 'domain' and value = lower(trim(p_domain)));
  update public.kn_ingest_jobs set status = 'skipped', last_error = 'removed', updated_at = now()
  where target_key = 'domain:' || lower(trim(p_domain)) and status in ('queued', 'leased');
  return v_n;
end;
$$;

-- Ask for a target to be read. Coalesced: an open job for the same target
-- counts the request and keeps the higher priority instead of adding a row.
create or replace function public.kn_enqueue_ingest(p_target text, p_reason text, p_priority integer default 0)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_id uuid;
begin
  if p_target like 'domain:%' and public.kn_is_tombstoned('domain', substr(p_target, 8)) then
    return null;
  end if;
  insert into public.kn_ingest_jobs (target_key, reason, priority)
  values (p_target, p_reason, p_priority)
  on conflict (target_key) where status in ('queued', 'leased')
  do update set requests = kn_ingest_jobs.requests + 1,
                priority = greatest(kn_ingest_jobs.priority, excluded.priority),
                updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

-- Take up to p_limit ready jobs (queued, or leased with the lease expired).
create or replace function public.kn_lease_ingest(p_owner text, p_limit integer default 10, p_seconds integer default 300)
returns setof public.kn_ingest_jobs
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  return query
  update public.kn_ingest_jobs j
     set status = 'leased', lease_owner = p_owner, lease_until = now() + make_interval(secs => p_seconds),
         attempts = j.attempts + 1, updated_at = now()
   where j.id in (
     select id from public.kn_ingest_jobs
      where status = 'queued' or (status = 'leased' and lease_until < now())
      order by priority desc, created_at
      limit least(greatest(p_limit, 1), 100)
      for update skip locked
   )
  returning j.*;
end;
$$;

create or replace function public.kn_finish_ingest(p_job uuid, p_owner text, p_status text, p_error text default null)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_n integer;
begin
  if p_status not in ('done', 'failed', 'skipped', 'queued') then
    raise exception 'kn_finish_ingest: unknown status %', p_status;
  end if;
  update public.kn_ingest_jobs
     set status = p_status, last_error = left(p_error, 1000), lease_owner = null, lease_until = null, updated_at = now()
   where id = p_job and lease_owner = p_owner and status = 'leased';
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$$;

-- Find-or-create the organisation that owns a domain, and refresh its search
-- document. The resolver's first rule: a live domain identifier is the entity.
-- Refuses a tombstoned domain (returns null) before writing anything.
create or replace function public.kn_upsert_org(p_domain text, p_name text, p_country text default null, p_source text default 'own_site')
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_domain text := lower(trim(p_domain));
  v_id     uuid;
  v_source uuid;
begin
  if v_domain is null or v_domain !~ '^[a-z0-9.-]+\.[a-z]{2,}$' then
    raise exception 'kn_upsert_org: % is not a domain', p_domain;
  end if;
  if public.kn_is_tombstoned('domain', v_domain) then
    return null;
  end if;

  select entity_id into v_id from public.kn_identifiers where scheme = 'domain' and value = v_domain and active;
  if v_id is null then
    insert into public.kn_sources (kind, name, may_share)
    values (case when p_source in ('own_site', 'owner', 'open_dataset', 'licensed_feed', 'public_web', 'registry') then p_source else 'public_web' end,
            'ingest:' || p_source, true)
    on conflict (name) do nothing;
    select id into v_source from public.kn_sources where name = 'ingest:' || p_source;

    insert into public.kn_entities (kind, display_name, primary_domain, country, last_verified_at)
    values ('organization', left(coalesce(nullif(trim(p_name), ''), v_domain), 300), v_domain, p_country, now())
    returning id into v_id;
    insert into public.kn_identifiers (entity_id, scheme, value, source_id) values (v_id, 'domain', v_domain, v_source);
    insert into public.kn_entity_versions (entity_id, version, change, actor)
    values (v_id, 1, jsonb_build_object('created', v_domain), 'ingest:' || p_source);
  else
    update public.kn_entities
       set display_name = coalesce(nullif(left(trim(p_name), 300), ''), display_name),
           country = coalesce(p_country, country),
           last_verified_at = now()
     where id = v_id and status = 'active';
  end if;

  perform public.kn_refresh_search(v_id);
  return v_id;
end;
$$;

-- Rebuild one entity's search document from its name, aliases, domain and
-- current text facts. Removed or hidden entities have none.
create or replace function public.kn_refresh_search(p_entity uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  e public.kn_entities;
  v_aliases text;
  v_facts   text;
begin
  select * into e from public.kn_entities where id = p_entity;
  if e.id is null or e.status <> 'active' or e.visibility <> 'public' then
    delete from public.kn_search where entity_id = p_entity;
    return;
  end if;
  select string_agg(alias, ' ') into v_aliases from public.kn_aliases where entity_id = p_entity;
  select string_agg(coalesce(v_text, array_to_string(v_enum, ' ')), ' ') into v_facts
    from public.kn_current_facts where entity_id = p_entity and status in ('fact', 'inference');
  insert into public.kn_search (entity_id, kind, name, doc, countries, updated_at)
  values (
    e.id, e.kind, e.display_name,
    setweight(to_tsvector('simple', coalesce(e.display_name, '') || ' ' || coalesce(v_aliases, '')), 'A')
      || setweight(to_tsvector('simple', coalesce(replace(e.primary_domain, '.', ' '), '')), 'B')
      || setweight(to_tsvector('simple', coalesce(v_facts, '')), 'C'),
    case when e.country is null then '{}' else array[e.country] end,
    now()
  )
  on conflict (entity_id) do update
    set kind = excluded.kind, name = excluded.name, doc = excluded.doc, countries = excluded.countries, updated_at = now();
end;
$$;

-- Record one fact read from a public page. The value arrives as jsonb and is
-- stored in the column the attribute's datatype names; an unregistered key,
-- an enum value outside the registry, or a fact with no quote is refused.
-- A newer fact for the same attribute and source supersedes the old one, and
-- the same value read again only refreshes its date.
create or replace function public.kn_record_fact(
  p_entity uuid, p_attr text, p_value jsonb, p_quote text, p_url text, p_licence text default 'public_web'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  a        public.kn_attributes;
  v_source uuid;
  v_doc    uuid;
  v_prev   public.kn_facts;
  v_id     uuid;
  v_text   text;
  v_num    numeric;
  v_bool   boolean;
  v_enum   text[];
  v_range  numrange;
begin
  select * into a from public.kn_attributes where key = p_attr;
  if a.key is null then raise exception 'kn_record_fact: % is not a registered attribute', p_attr; end if;
  if coalesce(trim(p_quote), '') = '' then raise exception 'kn_record_fact: a fact needs the words it was read from'; end if;
  if not exists (select 1 from public.kn_entities where id = p_entity and status = 'active') then return null; end if;

  case a.datatype
    when 'text', 'url', 'date' then v_text := left(p_value #>> '{}', 2000);
    when 'int' then v_num := (p_value #>> '{}')::numeric;
    when 'bool' then v_bool := (p_value #>> '{}')::boolean;
    when 'enum' then
      v_enum := array[p_value #>> '{}'];
      if not (v_enum <@ a.enum_values) then raise exception 'kn_record_fact: % is not a value of %', p_value, p_attr; end if;
    when 'enum_set' then
      select array_agg(distinct x) into v_enum from jsonb_array_elements_text(p_value) x;
      if not (v_enum <@ a.enum_values) then raise exception 'kn_record_fact: % has values outside %', p_value, p_attr; end if;
    when 'numeric_range', 'money_range' then
      v_range := numrange((p_value ->> 'min')::numeric, (p_value ->> 'max')::numeric, '[]');
  end case;

  insert into public.kn_sources (kind, name, may_share) values ('public_web', 'ingest:public_web', true) on conflict (name) do nothing;
  select id into v_source from public.kn_sources where name = 'ingest:public_web';
  if p_url is not null then
    insert into public.kn_documents (url, domain) values (p_url, lower(split_part(split_part(p_url, '://', 2), '/', 1)))
    on conflict (url) do update set fetched_at = now()
    returning id into v_doc;
  end if;

  select * into v_prev from public.kn_facts
   where entity_id = p_entity and attr_key = p_attr and source_id = v_source and superseded_by is null
   order by observed_at desc limit 1;
  if v_prev.id is not null
     and v_prev.v_text is not distinct from v_text and v_prev.v_num is not distinct from v_num
     and v_prev.v_bool is not distinct from v_bool and v_prev.v_enum is not distinct from v_enum
     and v_prev.v_range is not distinct from v_range then
    update public.kn_facts set last_verified_at = now() where id = v_prev.id;
    return v_prev.id;
  end if;

  insert into public.kn_facts (entity_id, attr_key, v_text, v_num, v_bool, v_enum, v_range, status, source_id, document_id, quote, licence, created_by)
  values (p_entity, p_attr, v_text, v_num, v_bool, v_enum, v_range, 'fact', v_source, v_doc, left(p_quote, 1000), p_licence, 'ingest')
  returning id into v_id;
  if v_prev.id is not null then update public.kn_facts set superseded_by = v_id where id = v_prev.id; end if;
  return v_id;
end;
$$;

-- What a signed-in person can ask of the shared record: active, public
-- entities matching words or a name prefix, at most 25, nothing else.
create or replace function public.kn_search(p_query text, p_kind text default 'organization', p_country text default null, p_limit integer default 10)
returns table (entity_id uuid, kind text, name text, primary_domain text, country text, rank real)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_q text := left(trim(coalesce(p_query, '')), 200);
  v_ts tsquery;
begin
  if auth.uid() is null then
    raise exception 'kn_search: sign in first' using errcode = '42501';
  end if;
  if char_length(v_q) < 2 then
    return;
  end if;
  v_ts := websearch_to_tsquery('simple', v_q);
  return query
  select s.entity_id, s.kind, s.name, e.primary_domain, e.country,
         (ts_rank(s.doc, v_ts) + case when lower(s.name) like lower(v_q) || '%' then 1 else 0 end)::real as rank
    from public.kn_search s
    join public.kn_entities e on e.id = s.entity_id
   where e.status = 'active' and e.visibility = 'public'
     and (p_kind is null or s.kind = p_kind)
     and (p_country is null or p_country = any (s.countries))
     and (s.doc @@ v_ts or lower(s.name) like lower(v_q) || '%')
   order by rank desc, s.name
   limit least(greatest(coalesce(p_limit, 10), 1), 25);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'kn_is_tombstoned(text, text)', 'kn_remove_domain(text, text)', 'kn_enqueue_ingest(text, text, integer)',
    'kn_lease_ingest(text, integer, integer)', 'kn_finish_ingest(uuid, text, text, text)',
    'kn_upsert_org(text, text, text, text)', 'kn_refresh_search(uuid)', 'kn_record_fact(uuid, text, jsonb, text, text, text)', 'kn_search(text, text, text, integer)']
  loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon, authenticated', f);
      execute format('grant execute on function public.%s to service_role', f);
    exception when undefined_object or undefined_function then null;
    end;
  end loop;
  begin
    grant execute on function public.kn_search(text, text, text, integer) to authenticated;
  exception when undefined_object then null;
  end;
end $$;

-- ── Seed: the attribute registry's first keys ──────────────────────────────

insert into public.kn_attributes (key, datatype, unit, enum_values, volatility, refresh_days) values
  ('org.description', 'text', null, null, 'slow', 180),
  ('org.industry', 'enum', null, array['software', 'fintech', 'crypto', 'cybersecurity', 'ai_ml', 'electronics', 'semiconductors', 'telecom', 'ecommerce_retail', 'consumer_goods', 'manufacturing', 'industrial_automation', 'automotive', 'aerospace_defense', 'energy', 'climate', 'logistics', 'real_estate', 'construction', 'healthcare', 'biotech_pharma', 'medical_devices', 'financial_services', 'insurance', 'education', 'media', 'gaming', 'travel_hospitality', 'food_agriculture', 'professional_services', 'staffing_hr', 'legal', 'government', 'nonprofit', 'other'], 'stable', 365),
  ('org.business_type', 'enum', null, array['saas', 'manufacturer', 'distributor', 'reseller', 'marketplace', 'agency', 'consultancy', 'professional_services', 'hardware', 'ecommerce', 'retail', 'staffing', 'nonprofit', 'public_sector', 'investor', 'other'], 'stable', 365),
  ('org.employee_range', 'numeric_range', 'people', null, 'slow', 180),
  ('org.founded_year', 'int', 'year', null, 'stable', 3650),
  ('org.hq_country', 'text', null, null, 'stable', 365),
  ('org.white_label', 'bool', null, null, 'slow', 180),
  ('org.security_contact', 'url', null, null, 'slow', 90),
  ('org.sales_contact', 'url', null, null, 'slow', 90),
  ('org.social_profiles', 'enum_set', null, array['linkedin', 'x', 'github', 'youtube', 'facebook', 'instagram'], 'slow', 180)
on conflict (key) do nothing;

create or replace function public.migration_0103_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
