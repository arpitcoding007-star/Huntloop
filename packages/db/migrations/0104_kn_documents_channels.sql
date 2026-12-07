-- 0104 · Knowledge Network: change-aware reading, company channels, registry keys
--
-- Plan P3-1, P3-2 and the unified roadmap (KN-2, KN-3). Three additions to
-- the 0103 core, all written only by packages/jobs/src/ingest/ through
-- service functions (audit KN-WRITERS):
--
--   1. Documents remember how they were last read (ETag, Last-Modified,
--      content hash, section hashes). A page that answers 304, or whose
--      relevant sections hash the same, costs no parsing and no model call;
--      its facts are re-dated instead (`kn_note_document`).
--   2. `kn_channels`: a company's own role addresses (sales@, info@,
--      support@ …) published on its own site. Personal addresses are refused
--      in SQL as well as in code; an address on a tombstoned email hash is
--      never stored.
--   3. Registry numbers and VAT numbers a company prints on its own site
--      become identifiers with the words they were read from. A number that
--      already belongs to another entity is not moved: that is a merge for
--      the resolver (P3-4) to decide, never ingest.
--
-- Also registers `org.site_status` (live, parked, redirect, dead), so a
-- parked domain is recorded as such and never reaches a model.

-- ── Identifiers carry their evidence ───────────────────────────────────────

alter table public.kn_identifiers add column if not exists quote text check (quote is null or char_length(quote) <= 300);
alter table public.kn_identifiers add column if not exists document_id uuid references public.kn_documents (id) on delete set null;
create index if not exists kn_identifiers_document_idx on public.kn_identifiers (document_id);

alter table public.kn_identifiers drop constraint if exists kn_identifiers_scheme_check;
alter table public.kn_identifiers add constraint kn_identifiers_scheme_check check (scheme in (
  'domain', 'lei', 'wikidata', 'uk_company', 'in_cin', 'in_gstin', 'eu_vat', 'gb_vat', 'duns', 'linkedin_company', 'crunchbase', 'sec_cik'
));

-- ── Company channels ───────────────────────────────────────────────────────

create table if not exists public.kn_channels (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid not null references public.kn_entities (id) on delete cascade,
  kind             text not null check (kind in ('email', 'form', 'booking')),
  purpose          text not null check (purpose in ('sales', 'support', 'partnerships', 'careers', 'press', 'procurement', 'security', 'privacy', 'billing', 'general')),
  value            text not null check (char_length(value) between 3 and 320),
  published_by     text not null default 'own_site' check (published_by in ('own_site', 'owner')),
  source_id        uuid not null references public.kn_sources (id),
  document_id      uuid references public.kn_documents (id) on delete set null,
  quote            text not null check (char_length(quote) between 1 and 300),
  status           text not null default 'active' check (status in ('active', 'bounced', 'retired')),
  first_seen_at    timestamptz not null default now(),
  last_verified_at timestamptz not null default now()
);
create unique index if not exists kn_channels_value_key on public.kn_channels (entity_id, kind, lower(value));
create index if not exists kn_channels_source_idx on public.kn_channels (source_id);
create index if not exists kn_channels_document_idx on public.kn_channels (document_id);

alter table public.kn_channels enable row level security;
revoke all on public.kn_channels from public;
do $$
begin
  revoke all on public.kn_channels from anon, authenticated;
exception when undefined_object then null;
end $$;

-- The role local parts a company uses for itself. Anything else (a first
-- name, initials, firstname.lastname) is a person's address and is refused.
create or replace function public.kn_role_purpose(p_local text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$
  select case
    when l in ('sales', 'sell', 'buy', 'orders', 'order', 'quotes', 'quote', 'rfq', 'enquiries', 'enquiry', 'inquiries', 'inquiry', 'business', 'bd', 'bizdev', 'wholesale', 'distribution', 'distributors', 'reseller', 'resellers', 'oem') then 'sales'
    when l in ('support', 'help', 'helpdesk', 'service', 'customerservice', 'customer-service', 'customercare', 'care', 'success') then 'support'
    when l in ('partners', 'partner', 'partnerships', 'partnership', 'alliances', 'integrations') then 'partnerships'
    when l in ('careers', 'career', 'jobs', 'job', 'hr', 'recruiting', 'recruitment', 'talent', 'hiring') then 'careers'
    when l in ('press', 'media', 'pr', 'news', 'communications', 'comms') then 'press'
    when l in ('procurement', 'purchasing', 'suppliers', 'supplier', 'vendors', 'vendor') then 'procurement'
    when l in ('security', 'psirt', 'abuse', 'cert', 'vuln', 'vulnerability') then 'security'
    when l in ('privacy', 'dpo', 'gdpr', 'dataprotection', 'data-protection', 'legal', 'compliance') then 'privacy'
    when l in ('billing', 'accounts', 'invoices', 'invoice', 'finance', 'payments', 'ar', 'ap') then 'billing'
    when l in ('info', 'hello', 'hi', 'contact', 'contactus', 'contact-us', 'office', 'team', 'mail', 'general', 'admin', 'reception', 'enquire') then 'general'
    else null
  end
  from (select lower(trim(p_local)) as l) s
$$;

-- ── Attribute ──────────────────────────────────────────────────────────────

insert into public.kn_attributes (key, datatype, unit, enum_values, volatility, refresh_days) values
  ('org.site_status', 'enum', null, array['live', 'parked', 'redirect', 'dead'], 'fast', 30)
on conflict (key) do nothing;

-- ── Functions ──────────────────────────────────────────────────────────────

-- How a URL was last read, for a conditional request. Null when never read.
create or replace function public.kn_document_state(p_url text)
returns table (id uuid, etag text, last_modified text, content_hash text, section_hashes jsonb, fetched_at timestamptz, http_status integer)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select d.id, d.etag, d.last_modified, d.content_hash, d.section_hashes, d.fetched_at, d.http_status
    from public.kn_documents d where d.url = p_url
$$;

-- The active organisation that owns a domain, or null.
create or replace function public.kn_entity_for_domain(p_domain text)
returns uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select i.entity_id
    from public.kn_identifiers i
    join public.kn_entities e on e.id = i.entity_id and e.status = 'active'
   where i.scheme = 'domain' and i.value = lower(trim(p_domain)) and i.active
$$;

-- True when a domain's homepage has not been read in p_hours (or ever).
-- Lets a caller skip queueing a read that would find nothing new.
create or replace function public.kn_read_due(p_domain text, p_hours integer default 24)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select not exists (
    select 1 from public.kn_documents d
     where d.url = 'https://' || lower(trim(p_domain)) || '/'
       and d.fetched_at > now() - make_interval(hours => greatest(coalesce(p_hours, 24), 1))
  )
$$;

-- Note a read of one URL. Returns the document id and whether its relevant
-- content changed. Unchanged (304, or the same relevant section hashes):
-- every current fact, identifier and channel it is evidence for is re-dated,
-- and the caller skips parsing.
create or replace function public.kn_note_document(
  p_url text, p_status integer, p_etag text, p_last_modified text, p_content_hash text, p_sections jsonb default '{}'::jsonb
)
returns table (document_id uuid, changed boolean)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
#variable_conflict use_column
declare
  v_prev public.kn_documents;
  v_id uuid;
  v_changed boolean;
begin
  if p_url is null or p_url !~ '^https?://' then
    raise exception 'kn_note_document: % is not a URL', p_url;
  end if;
  select * into v_prev from public.kn_documents where url = p_url;
  v_changed := v_prev.id is null
    or (p_status is distinct from 304
        and (case when coalesce(p_sections, '{}'::jsonb) <> '{}'::jsonb and v_prev.section_hashes <> '{}'::jsonb
                  then v_prev.section_hashes is distinct from p_sections
                  else v_prev.content_hash is distinct from p_content_hash end));

  insert into public.kn_documents (url, domain, fetched_at, http_status, etag, last_modified, content_hash, section_hashes)
  values (p_url, lower(split_part(split_part(p_url, '://', 2), '/', 1)), now(), p_status, p_etag, p_last_modified, p_content_hash, coalesce(p_sections, '{}'::jsonb))
  on conflict (url) do update
    set fetched_at = now(),
        http_status = case when excluded.http_status = 304 then kn_documents.http_status else excluded.http_status end,
        etag = coalesce(excluded.etag, kn_documents.etag),
        last_modified = coalesce(excluded.last_modified, kn_documents.last_modified),
        content_hash = coalesce(excluded.content_hash, kn_documents.content_hash),
        section_hashes = case when excluded.section_hashes = '{}'::jsonb then kn_documents.section_hashes else excluded.section_hashes end
  returning id into v_id;

  if not v_changed then
    update public.kn_facts set last_verified_at = now() where document_id = v_id and superseded_by is null;
    update public.kn_channels set last_verified_at = now() where document_id = v_id and status = 'active';
    update public.kn_entities e set last_verified_at = now()
     where e.id in (select entity_id from public.kn_facts where document_id = v_id and superseded_by is null) and e.status = 'active';
  end if;
  return query select v_id, v_changed;
end;
$$;

-- Record a registry or tax number the company prints on its own site.
-- 'added' or 'exists' (already this entity's); 'conflict' when another
-- entity holds it (left for the resolver); 'refused' for a bad value.
create or replace function public.kn_add_identifier(p_entity uuid, p_scheme text, p_value text, p_quote text, p_url text)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_value text := upper(regexp_replace(coalesce(p_value, ''), '[\s.-]', '', 'g'));
  v_owner uuid;
  v_source uuid;
  v_doc uuid;
begin
  if p_scheme not in ('lei', 'uk_company', 'in_cin', 'in_gstin', 'eu_vat', 'gb_vat', 'duns', 'sec_cik')
     or char_length(v_value) not between 4 and 40
     or coalesce(trim(p_quote), '') = '' then
    return 'refused';
  end if;
  if not exists (select 1 from public.kn_entities where id = p_entity and status = 'active') then
    return 'refused';
  end if;
  select entity_id into v_owner from public.kn_identifiers where scheme = p_scheme and value = v_value and active;
  if v_owner = p_entity then
    return 'exists';
  elsif v_owner is not null then
    return 'conflict';
  end if;

  insert into public.kn_sources (kind, name, may_share) values ('own_site', 'ingest:own_site', true) on conflict (name) do nothing;
  select id into v_source from public.kn_sources where name = 'ingest:own_site';
  if p_url is not null then
    select id into v_doc from public.kn_documents where url = p_url;
  end if;
  insert into public.kn_identifiers (entity_id, scheme, value, source_id, quote, document_id)
  values (p_entity, p_scheme, v_value, v_source, left(p_quote, 300), v_doc);
  insert into public.kn_entity_versions (entity_id, version, change, actor)
  select p_entity, coalesce(max(version), 0) + 1, jsonb_build_object('identifier', p_scheme), 'ingest:own_site'
    from public.kn_entity_versions where entity_id = p_entity;
  return 'added';
end;
$$;

-- Record one company channel read from its own site. Emails must be a role
-- address at the company's own domain (or a subdomain) and not tombstoned.
create or replace function public.kn_record_channel(p_entity uuid, p_kind text, p_purpose text, p_value text, p_quote text, p_url text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_value text := lower(trim(coalesce(p_value, '')));
  v_local text;
  v_host text;
  v_source uuid;
  v_doc uuid;
  v_id uuid;
begin
  if coalesce(trim(p_quote), '') = '' then
    raise exception 'kn_record_channel: a channel needs the words it was read from';
  end if;
  if not exists (select 1 from public.kn_entities where id = p_entity and status = 'active') then
    return null;
  end if;
  if p_kind = 'email' then
    if v_value !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then return null; end if;
    v_local := split_part(v_value, '@', 1);
    v_host := split_part(v_value, '@', 2);
    if public.kn_role_purpose(v_local) is null then return null; end if;
    if public.kn_is_tombstoned('email', v_value) then return null; end if;
    if not exists (
      select 1 from public.kn_identifiers i
       where i.entity_id = p_entity and i.scheme = 'domain' and i.active
         and (v_host = i.value or v_host like '%.' || i.value)
    ) then
      return null;
    end if;
  elsif p_kind in ('form', 'booking') then
    if v_value !~ '^https://' then return null; end if;
  else
    return null;
  end if;

  insert into public.kn_sources (kind, name, may_share) values ('own_site', 'ingest:own_site', true) on conflict (name) do nothing;
  select id into v_source from public.kn_sources where name = 'ingest:own_site';
  if p_url is not null then
    select id into v_doc from public.kn_documents where url = p_url;
  end if;
  insert into public.kn_channels (entity_id, kind, purpose, value, source_id, document_id, quote)
  values (p_entity, p_kind, coalesce(p_purpose, public.kn_role_purpose(v_local), 'general'), v_value, v_source, v_doc, left(p_quote, 300))
  on conflict (entity_id, kind, lower(value)) do update
    set last_verified_at = now(), status = 'active', document_id = coalesce(excluded.document_id, kn_channels.document_id)
  returning id into v_id;
  return v_id;
end;
$$;

-- Removal reaches channels too: a removed domain's channels are retired.
create or replace function public.kn_retire_removed_channels()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if new.status <> 'active' and old.status = 'active' then
    update public.kn_channels set status = 'retired' where entity_id = new.id and status = 'active';
  end if;
  return new;
end;
$$;
drop trigger if exists kn_entities_retire_channels on public.kn_entities;
create trigger kn_entities_retire_channels after update of status on public.kn_entities
  for each row execute function public.kn_retire_removed_channels();

do $$
declare
  f text;
begin
  foreach f in array array[
    'kn_document_state(text)', 'kn_entity_for_domain(text)', 'kn_read_due(text, integer)',
    'kn_note_document(text, integer, text, text, text, jsonb)', 'kn_add_identifier(uuid, text, text, text, text)',
    'kn_record_channel(uuid, text, text, text, text, text)', 'kn_retire_removed_channels()']
  loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon, authenticated', f);
      execute format('grant execute on function public.%s to service_role', f);
    exception when undefined_object or undefined_function then null;
    end;
  end loop;
end $$;

create or replace function public.migration_0104_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
