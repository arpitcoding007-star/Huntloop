-- 0105 — the Data Consent & Contribution Engine, and Reveal Work Email
--
-- One place that answers "may this piece of information about this person or
-- company be used for this purpose, and who may see it?", enforced in SQL so
-- no screen, API route, export or job can skip it.
--
-- ── What this adds ─────────────────────────────────────────────────────────
--
--   1. `consent_purposes`: the registry of optional permissions, each with a
--      plain-language description, the fields it may disclose, the widest
--      audience it allows and a version. Nothing in it is core: declining any
--      purpose never blocks the product.
--   2. `consent_grants`: the current answer per person (or per company) per
--      purpose. Off unless someone switched it on. Written only by
--      `consent_set`, which checks the subject, the audience, the fields and
--      any prerequisite (a verified work address, a company domain an admin
--      holds) before saving.
--   3. `consent_events`: the append-only history: who changed what, when,
--      from which screen, against which purpose version. No session can edit
--      or delete it.
--   4. `contact_addresses`: a person's own addresses, classified: work,
--      business-designated personal (a Gmail used for business), personal,
--      and work / company / personal phones. The sign-in email is not copied
--      here: it is used only for the account unless the person adds it
--      themselves. Ownership is proven by sign-in or by a code; affiliation by
--      the address being at the company's own domain.
--   5. `contact_reveals` and `reveal_work_email`: the Reveal Work Email flow.
--      Workspace data first, then a Huntloop member who chose to share a
--      verified address, then the company's own published channels as
--      alternatives; only then a pending request the engine may fill from the
--      company's own site or a licensed provider, within budget.
--   6. `contact_points` gains provenance: which path an address came from,
--      the page and words for a published one, the provider for a licensed
--      one, and whether the person themselves confirmed owning it.
--   7. Owner contributions to the Knowledge Network: a company whose admin
--      opted in and whose domain an admin holds can publish its confirmed
--      facts to the shared record; withdrawing expires them at once.
--
-- ── Rules ──────────────────────────────────────────────────────────────────
--
--   · Consent is never preselected: no grant row exists until a person acts.
--   · Discovery and reveal read the live grant on every call. Nothing about a
--     person is copied into a shared index, so withdrawal takes effect on the
--     next request, with no cache or index to purge.
--   · Withdrawing work-email sharing also removes the copies that workspaces
--     received through a reveal (`source_class = 'member_shared'`), except in
--     the person's own workspaces.
--   · Third-party contacts a workspace imported or typed stay in that
--     workspace. No function here reads another workspace's `people` or
--     `contact_points`; the only cross-workspace source is a member's own,
--     consented, verified address.
--   · A tombstoned or suppressed address is never revealed, whatever path
--     found it.
--   · A sign-in email or a personal phone is never disclosed by any purpose.

-- ── Purposes ───────────────────────────────────────────────────────────────

create table if not exists public.consent_purposes (
  key          text primary key check (key ~ '^[a-z][a-z_]{2,40}$'),
  subject      text not null check (subject in ('person', 'organization')),
  version      integer not null default 1 check (version >= 1),
  label        text not null check (char_length(label) between 3 and 120),
  description  text not null check (char_length(description) between 10 and 600),
  fields       text[] not null default '{}',
  max_scope    text not null check (max_scope in ('private', 'connections', 'network')),
  requires     text check (requires is null or requires in ('verified_work_email', 'work_phone', 'held_domain', 'site_crawl_authorized')),
  sort         integer not null default 100
);

comment on table public.consent_purposes is
  'Every optional permission Huntloop asks for. None is required for the core product. Versioned: a material change to a description bumps the version and earlier grants stay recorded against the version they were given for.';

insert into public.consent_purposes (key, subject, label, description, fields, max_scope, requires, sort) values
  ('profile_discoverable', 'person', 'Professional profile discoverability',
   'People using Huntloop can find your name, job title, department, seniority, specialisations and company when they search for professionals. Your email and phone are never shown here.',
   array['name', 'job_title', 'department', 'seniority', 'specializations', 'company'], 'network', null, 10),
  ('work_email_shareable', 'person', 'Share your work email on request',
   'When someone on Huntloop asks for the work email of a person with your name at your company, Huntloop may give them the verified work address you chose. Each request is counted for you.',
   array['work_email'], 'network', 'verified_work_email', 20),
  ('business_phone_shareable', 'person', 'Share your business phone on request',
   'When someone asks for your business number, Huntloop may give them the work phone you added, marked as not verified. A personal phone is never shared.',
   array['work_phone'], 'network', 'work_phone', 30),
  ('matchmaking', 'person', 'Relevant business matchmaking',
   'Huntloop may use your job title, department, seniority and specialisations to suggest relevant companies, buyers, suppliers or partners across workspaces. Your name and email are not used.',
   array['job_title', 'department', 'seniority', 'specializations'], 'private', null, 40),
  ('intro_requests', 'person', 'Business opportunities and introduction requests',
   'Others on Huntloop may send you relevant opportunities and introduction requests inside Huntloop. You decide whether to answer each one.',
   '{}', 'private', null, 50),
  ('kn_contribution', 'person', 'Knowledge Network contribution',
   'Your confirmed title, department and seniority, without your name or email, may improve Huntloop''s shared rules for reading job titles and buying roles.',
   array['job_title', 'department', 'seniority'], 'private', null, 60),
  ('commercial_reuse', 'person', 'Use in paid features',
   'Information you chose to share above may be shown in Huntloop''s paid features, for the same purposes. Without this, it is shown only in free features.',
   '{}', 'private', null, 70),
  ('marketing_email', 'person', 'Product news by email',
   'Occasional email from Huntloop about new features and offers. Account and security email is sent either way.',
   '{}', 'private', null, 80),
  ('business_discoverable', 'organization', 'Business profile discoverability',
   'People using Huntloop can find your company''s name, website, industry, business type, size and description when they search for companies.',
   array['name', 'website', 'industry', 'business_type', 'company_size'], 'network', null, 10),
  ('org_contact_sharing', 'organization', 'Company contact channels',
   'Company and department addresses an admin adds (for example sales@ or support@) may be shown as official ways to reach your company.',
   array['company_email', 'company_phone'], 'network', 'held_domain', 20),
  ('org_kn_contribution', 'organization', 'Contribute company facts to the Knowledge Network',
   'The industry, business type and size an admin confirmed may be added to Huntloop''s shared company record, marked as confirmed by the company. Needs a company domain an admin holds an address at.',
   array['industry', 'business_type', 'company_size', 'website'], 'private', 'held_domain', 30),
  ('site_crawl_authorized', 'organization', 'Authorised website reading',
   'Huntloop may read your company website, politely and following robots.txt, to keep your profile accurate.',
   '{}', 'private', 'held_domain', 40),
  ('periodic_updates', 'organization', 'Periodic company updates',
   'Huntloop may re-read your website on a schedule and suggest updates to your company profile. Nothing is published without the rules above.',
   '{}', 'private', 'site_crawl_authorized', 50),
  ('external_sync', 'organization', 'Authorised external synchronisation',
   'Integrations an admin connects may keep company information current. Disconnecting an integration stops it.',
   '{}', 'private', null, 60),
  ('org_commercial_reuse', 'organization', 'Use in paid features',
   'Company information you chose to share may be shown in Huntloop''s paid features, for the same purposes.',
   '{}', 'private', null, 70)
on conflict (key) do nothing;

alter table public.consent_purposes enable row level security;
drop policy if exists consent_purposes_read on public.consent_purposes;
create policy consent_purposes_read on public.consent_purposes for select using (true);
revoke all on public.consent_purposes from public;
do $$ begin
  revoke all on public.consent_purposes from anon;
  grant select on public.consent_purposes to authenticated;
exception when undefined_object then null; end $$;

-- ── Grants and their history ───────────────────────────────────────────────

create table if not exists public.consent_grants (
  id              uuid primary key default gen_random_uuid(),
  purpose         text not null references public.consent_purposes (key),
  user_id         uuid references auth.users (id) on delete cascade,
  org_id          uuid references public.organizations (id) on delete cascade,
  granted         boolean not null,
  scope           text not null default 'private' check (scope in ('private', 'connections', 'network')),
  fields          text[] not null default '{}',
  purpose_version integer not null,
  surface         text not null check (surface in ('onboarding', 'settings', 'profile', 'company', 'import', 'integration', 'invite', 'api')),
  granted_at      timestamptz,
  withdrawn_at    timestamptz,
  updated_at      timestamptz not null default now(),
  check ((user_id is null) <> (org_id is null)),
  check (granted or (scope = 'private' and cardinality(fields) = 0)),
  check (granted = (granted_at is not null and withdrawn_at is null))
);
create unique index if not exists consent_grants_person_key on public.consent_grants (purpose, user_id) where user_id is not null;
create unique index if not exists consent_grants_org_key on public.consent_grants (purpose, org_id) where org_id is not null;
create index if not exists consent_grants_user_idx on public.consent_grants (user_id);
create index if not exists consent_grants_org_idx on public.consent_grants (org_id);

create table if not exists public.consent_events (
  id              uuid primary key default gen_random_uuid(),
  purpose         text not null references public.consent_purposes (key),
  user_id         uuid references auth.users (id) on delete cascade,
  org_id          uuid references public.organizations (id) on delete cascade,
  action          text not null check (action in ('granted', 'withdrawn', 'changed')),
  scope           text not null check (scope in ('private', 'connections', 'network')),
  fields          text[] not null default '{}',
  purpose_version integer not null,
  surface         text not null,
  actor_id        uuid references auth.users (id) on delete set null,
  at              timestamptz not null default now(),
  check ((user_id is null) <> (org_id is null))
);
create index if not exists consent_events_user_idx on public.consent_events (user_id, at desc);
create index if not exists consent_events_org_idx on public.consent_events (org_id, at desc);
create index if not exists consent_events_actor_idx on public.consent_events (actor_id);
create index if not exists consent_events_purpose_idx on public.consent_events (purpose);

alter table public.consent_grants enable row level security;
alter table public.consent_events enable row level security;
drop policy if exists consent_grants_read on public.consent_grants;
create policy consent_grants_read on public.consent_grants for select
  using (user_id = auth.uid() or (org_id is not null and public.has_org_role(org_id, 'member'::org_role)));
drop policy if exists consent_events_read on public.consent_events;
create policy consent_events_read on public.consent_events for select
  using (user_id = auth.uid() or (org_id is not null and public.has_org_role(org_id, 'admin'::org_role)));
revoke all on public.consent_grants, public.consent_events from public;
do $$ begin
  revoke all on public.consent_grants, public.consent_events from anon, authenticated;
  grant select on public.consent_grants, public.consent_events to authenticated;
exception when undefined_object then null; end $$;

-- ── A person's own addresses ───────────────────────────────────────────────

create table if not exists public.contact_addresses (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references auth.users (id) on delete cascade,
  kind                    text not null check (kind in ('email', 'phone')),
  value                   text not null check (char_length(value) between 5 and 320),
  class                   text not null check (class in ('work', 'business_designated', 'personal', 'company_email', 'work_phone', 'company_phone', 'personal_phone')),
  org_id                  uuid references public.organizations (id) on delete set null,
  ownership_verified_at   timestamptz,
  ownership_method        text check (ownership_method in ('sign_in', 'code')),
  affiliation_verified_at timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check ((kind = 'email' and class in ('work', 'business_designated', 'personal', 'company_email'))
      or (kind = 'phone' and class in ('work_phone', 'company_phone', 'personal_phone'))),
  check ((ownership_verified_at is null) = (ownership_method is null)),
  check (affiliation_verified_at is null or ownership_verified_at is not null)
);
create unique index if not exists contact_addresses_value_key on public.contact_addresses (user_id, kind, lower(value));
create index if not exists contact_addresses_org_idx on public.contact_addresses (org_id);
create index if not exists contact_addresses_lookup_idx on public.contact_addresses (lower(value)) where kind = 'email';

comment on table public.contact_addresses is
  'A person''s own contact methods, classified. The sign-in email is not stored here unless the person adds it. A personal address or phone is never disclosed by any consent purpose.';

create table if not exists public.contact_address_codes (
  address_id  uuid primary key references public.contact_addresses (id) on delete cascade,
  -- Null while a code is requested and not yet sent by the engine.
  code_hash   text check (code_hash is null or code_hash ~ '^[0-9a-f]{64}$'),
  requested_at timestamptz not null default now(),
  expires_at  timestamptz not null,
  attempts    integer not null default 0,
  issued      integer not null default 1,
  issued_day  date not null default current_date
);

alter table public.contact_addresses enable row level security;
alter table public.contact_address_codes enable row level security;
drop policy if exists contact_addresses_own on public.contact_addresses;
create policy contact_addresses_own on public.contact_addresses for select using (user_id = auth.uid());
revoke all on public.contact_addresses, public.contact_address_codes from public;
do $$ begin
  revoke all on public.contact_addresses, public.contact_address_codes from anon, authenticated;
  grant select on public.contact_addresses to authenticated;
exception when undefined_object then null; end $$;

-- ── Provenance on the workspace's own contact points ───────────────────────

alter table public.contact_points
  add column if not exists source_class text
    check (source_class is null or source_class in ('workspace', 'import', 'engine', 'licensed', 'public_site', 'member_shared', 'company_published')),
  add column if not exists ownership_verified_at timestamptz,
  add column if not exists evidence_url text check (evidence_url is null or evidence_url ~ '^https?://'),
  add column if not exists evidence_quote text check (evidence_quote is null or char_length(evidence_quote) <= 300),
  add column if not exists licence text check (licence is null or char_length(licence) <= 60);

comment on column public.contact_points.source_class is
  'How the workspace got this address. member_shared: a Huntloop member chose to share it (removed if they withdraw). licensed: a data provider, kept in this workspace only under that provider''s terms. public_site: printed on the company''s own site (evidence_url, evidence_quote). Null on rows older than 0105.';

-- ── Reveals ────────────────────────────────────────────────────────────────

create table if not exists public.contact_reveals (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations (id) on delete cascade,
  person_id   uuid references public.people (id) on delete set null,
  actor_id    uuid references auth.users (id) on delete set null,
  address_id  uuid references public.contact_addresses (id) on delete set null,
  kind        text not null default 'email' check (kind in ('email', 'phone')),
  outcome     text not null check (outcome in ('workspace', 'member', 'public_site', 'licensed', 'pending', 'not_found', 'refused', 'limited')),
  detail      text check (detail is null or char_length(detail) <= 200),
  cost_cents  integer not null default 0 check (cost_cents >= 0),
  queued_at   timestamptz,
  finished_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists contact_reveals_org_idx on public.contact_reveals (org_id, created_at desc);
create index if not exists contact_reveals_person_idx on public.contact_reveals (person_id);
create index if not exists contact_reveals_actor_idx on public.contact_reveals (actor_id);
create index if not exists contact_reveals_address_idx on public.contact_reveals (address_id);
create index if not exists contact_reveals_pending_idx on public.contact_reveals (created_at) where outcome = 'pending' and queued_at is null;

alter table public.contact_reveals enable row level security;
drop policy if exists contact_reveals_read on public.contact_reveals;
create policy contact_reveals_read on public.contact_reveals for select
  using (org_id in (select public.user_org_ids()));
revoke all on public.contact_reveals from public;
do $$ begin
  revoke all on public.contact_reveals from anon, authenticated;
  grant select on public.contact_reveals to authenticated;
exception when undefined_object then null; end $$;

-- ── Owner contributions to the shared record ───────────────────────────────

create table if not exists public.kn_contributions (
  fact_id    uuid primary key references public.kn_facts (id) on delete cascade,
  org_id     uuid not null references public.organizations (id) on delete cascade,
  entity_id  uuid not null references public.kn_entities (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists kn_contributions_org_idx on public.kn_contributions (org_id);
create index if not exists kn_contributions_entity_idx on public.kn_contributions (entity_id);
alter table public.kn_contributions enable row level security;
-- A company's admins can see which shared facts came from it; nobody else.
drop policy if exists kn_contributions_admin_read on public.kn_contributions;
create policy kn_contributions_admin_read on public.kn_contributions for select
  using (public.has_org_role(org_id, 'admin'::org_role));
revoke all on public.kn_contributions from public;
do $$ begin
  revoke all on public.kn_contributions from anon, authenticated;
  grant select on public.kn_contributions to authenticated;
exception when undefined_object then null; end $$;

-- ── Helpers ────────────────────────────────────────────────────────────────

create or replace function public.consent_scope_rank(p_scope text)
returns integer
language sql
immutable
set search_path = public, pg_catalog
as $$ select case p_scope when 'network' then 2 when 'connections' then 1 else 0 end $$;

create or replace function public.consent_normal_name(p_name text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$ select nullif(lower(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g')), '') $$;

create or replace function public.consent_is_free_mail(p_domain text)
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$
  select lower(coalesce(p_domain, '')) in (
    'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
    'yahoo.com', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me',
    'protonmail.com', 'gmx.com', 'gmx.de', 'mail.com', 'yandex.com', 'zoho.com',
    'fastmail.com', 'rediffmail.com', 'hey.com', 'tutanota.com'
  )
$$;

-- The caller's confirmed sign-in email, or null.
create or replace function public.consent_login_email(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select lower(to_jsonb(u) ->> 'email')
    from auth.users u
   where u.id = p_user and (to_jsonb(u) ->> 'email_confirmed_at') is not null
$$;

-- A company domain is held when an owner or admin has a confirmed sign-in
-- address at it (the same rule 0052 uses for joining a workspace).
create or replace function public.org_domain_held(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1
      from public.organizations o
      join public.memberships m on m.org_id = o.id and m.role in ('owner', 'admin')
      join auth.users u on u.id = m.user_id
     where o.id = p_org and o.primary_domain is not null and o.deleted_at is null
       and (to_jsonb(u) ->> 'email_confirmed_at') is not null
       and lower(split_part(to_jsonb(u) ->> 'email', '@', 2)) = lower(o.primary_domain)
       and not public.consent_is_free_mail(o.primary_domain)
  )
$$;

-- Whether a person currently grants a purpose to at least this audience.
create or replace function public.consent_person_allows(p_user uuid, p_purpose text, p_scope text default 'private')
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.consent_grants g
     where g.user_id = p_user and g.purpose = p_purpose and g.granted
       and public.consent_scope_rank(g.scope) >= public.consent_scope_rank(p_scope)
  )
$$;

create or replace function public.consent_org_allows(p_org uuid, p_purpose text, p_scope text default 'private')
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.consent_grants g
     where g.org_id = p_org and g.purpose = p_purpose and g.granted
       and public.consent_scope_rank(g.scope) >= public.consent_scope_rank(p_scope)
  )
$$;

-- Whether two people share a workspace: the "connections" audience.
create or replace function public.consent_connected(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select p_a is not null and p_b is not null and exists (
    select 1 from public.memberships x join public.memberships y on y.org_id = x.org_id
     where x.user_id = p_a and y.user_id = p_b
  )
$$;

-- Whether the viewer may see what the subject granted for a purpose.
create or replace function public.consent_visible_to(p_subject uuid, p_purpose text, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.consent_grants g
     where g.user_id = p_subject and g.purpose = p_purpose and g.granted
       and (g.scope = 'network' or (g.scope = 'connections' and public.consent_connected(p_subject, p_viewer)))
  )
$$;

-- ── Removing what a withdrawal no longer allows ────────────────────────────

-- Copies of a member's address that workspaces received through a reveal,
-- outside the member's own workspaces.
create or replace function public.consent_retract_shared_email(p_user uuid, p_value text default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_n integer;
begin
  update public.contact_points cp
     set deleted_at = now()
   where cp.source_class = 'member_shared' and cp.kind = 'email' and cp.deleted_at is null
     and lower(cp.value) in (
       select lower(a.value) from public.contact_addresses a
        where a.user_id = p_user and a.kind = 'email'
          and (p_value is null or lower(a.value) = lower(p_value))
       union all select lower(p_value) where p_value is not null
     )
     and cp.org_id not in (select m.org_id from public.memberships m where m.user_id = p_user);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- An owner-confirmed fact, recorded with the owner as its source.
create or replace function public.kn_record_owner_fact(p_org uuid, p_entity uuid, p_attr text, p_value jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  a        public.kn_attributes;
  v_source uuid;
  v_prev   public.kn_facts;
  v_id     uuid;
  v_text   text;
  v_enum   text[];
  v_range  numrange;
begin
  select * into a from public.kn_attributes where key = p_attr;
  if a.key is null then raise exception 'kn_record_owner_fact: % is not a registered attribute', p_attr; end if;
  if not exists (select 1 from public.kn_entities where id = p_entity and status = 'active') then return null; end if;

  case a.datatype
    when 'text', 'url' then v_text := left(p_value #>> '{}', 2000);
    when 'enum' then
      v_enum := array[p_value #>> '{}'];
      if not (v_enum <@ a.enum_values) then raise exception 'kn_record_owner_fact: % is not a value of %', p_value, p_attr; end if;
    when 'numeric_range' then
      v_range := numrange((p_value ->> 'min')::numeric, (p_value ->> 'max')::numeric, '[]');
    else raise exception 'kn_record_owner_fact: % is not an owner-contributable attribute', p_attr;
  end case;

  insert into public.kn_sources (kind, name, may_share) values ('owner', 'owner:confirmed', true) on conflict (name) do nothing;
  select id into v_source from public.kn_sources where name = 'owner:confirmed';

  select f.* into v_prev from public.kn_facts f join public.kn_contributions c on c.fact_id = f.id
   where f.entity_id = p_entity and f.attr_key = p_attr and c.org_id = p_org
     and f.superseded_by is null and (f.expires_at is null or f.expires_at > now())
   order by f.observed_at desc limit 1;
  if v_prev.id is not null and v_prev.v_text is not distinct from v_text
     and v_prev.v_enum is not distinct from v_enum and v_prev.v_range is not distinct from v_range then
    update public.kn_facts set last_verified_at = now() where id = v_prev.id;
    return v_prev.id;
  end if;

  insert into public.kn_facts (entity_id, attr_key, v_text, v_enum, v_range, status, source_id, quote, licence, created_by, last_verified_at)
  values (p_entity, p_attr, v_text, v_enum, v_range, 'fact', v_source,
          'Confirmed by the company''s administrator on Huntloop', 'owner_published', 'owner', now())
  returning id into v_id;
  insert into public.kn_contributions (fact_id, org_id, entity_id) values (v_id, p_org, p_entity);
  if v_prev.id is not null then update public.kn_facts set superseded_by = v_id where id = v_prev.id; end if;
  return v_id;
end;
$$;

-- Publish a consenting company's confirmed facts. Service role (the engine,
-- or consent_set on the admin's own action).
create or replace function public.kn_contribute_org(p_org uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  o       public.organizations;
  v_ent   uuid;
  v_n     integer := 0;
  v_min   numeric;
  v_max   numeric;
begin
  if not public.consent_org_allows(p_org, 'org_kn_contribution') or not public.org_domain_held(p_org) then
    return 0;
  end if;
  select * into o from public.organizations where id = p_org and deleted_at is null;
  if o.id is null or o.primary_domain is null then return 0; end if;

  v_ent := public.kn_upsert_org(o.primary_domain, o.name, null, 'owner');
  if v_ent is null then return 0; end if;  -- tombstoned domain: removal wins

  if o.industry is not null and o.industry <> 'other' then
    perform public.kn_record_owner_fact(p_org, v_ent, 'org.industry', to_jsonb(o.industry)); v_n := v_n + 1;
  end if;
  if o.business_type is not null and o.business_type <> 'other' then
    perform public.kn_record_owner_fact(p_org, v_ent, 'org.business_type', to_jsonb(o.business_type)); v_n := v_n + 1;
  end if;
  if o.company_size is not null then
    v_min := split_part(replace(o.company_size, '+', ''), '-', 1)::numeric;
    v_max := case when o.company_size like '%+' then null
                  when position('-' in o.company_size) > 0 then split_part(o.company_size, '-', 2)::numeric
                  else v_min end;
    perform public.kn_record_owner_fact(p_org, v_ent, 'org.employee_range', jsonb_build_object('min', v_min, 'max', v_max)); v_n := v_n + 1;
  end if;
  update public.kn_entities set verified_at = coalesce(verified_at, now()) where id = v_ent;
  perform public.kn_refresh_search(v_ent);
  return v_n;
end;
$$;

-- Expire every fact this company contributed. Immediate: kn_current_facts
-- hides an expired fact on the next read.
create or replace function public.kn_retract_org(p_org uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_n integer;
  v_e uuid;
begin
  update public.kn_facts f set expires_at = now()
    from public.kn_contributions c
   where c.fact_id = f.id and c.org_id = p_org and (f.expires_at is null or f.expires_at > now());
  get diagnostics v_n = row_count;
  for v_e in select distinct entity_id from public.kn_contributions where org_id = p_org loop
    perform public.kn_refresh_search(v_e);
  end loop;
  return v_n;
end;
$$;

-- ── consent_set: the only writer of grants ─────────────────────────────────

create or replace function public.consent_set(
  p_purpose text,
  p_granted boolean,
  p_scope   text default null,
  p_fields  text[] default null,
  p_surface text default 'settings',
  p_org     uuid default null
)
returns public.consent_grants
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid    uuid := auth.uid();
  p        public.consent_purposes;
  v_prev   public.consent_grants;
  v_row    public.consent_grants;
  v_scope  text;
  v_fields text[];
  v_action text;
begin
  if v_uid is null then raise exception 'consent_set: sign in first' using errcode = '42501'; end if;
  select * into p from public.consent_purposes where key = p_purpose;
  if p.key is null then raise exception 'consent_set: % is not a purpose', p_purpose using errcode = '22023'; end if;
  if p_surface not in ('onboarding', 'settings', 'profile', 'company', 'import', 'integration', 'invite', 'api') then
    raise exception 'consent_set: % is not a surface', p_surface using errcode = '22023';
  end if;

  if p.subject = 'person' then
    if p_org is not null then raise exception 'consent_set: % is a personal choice', p_purpose using errcode = '22023'; end if;
  else
    if p_org is null or not public.has_org_role(p_org, 'admin'::org_role) then
      raise exception 'consent_set: only a workspace admin can set % for the company', p_purpose using errcode = '42501';
    end if;
  end if;

  if p_granted then
    v_scope := coalesce(p_scope, case when p.max_scope = 'private' then 'private' else 'network' end);
    if v_scope not in ('private', 'connections', 'network') or public.consent_scope_rank(v_scope) > public.consent_scope_rank(p.max_scope) then
      raise exception 'consent_set: % allows at most %', p_purpose, p.max_scope using errcode = '22023';
    end if;
    v_fields := coalesce(nullif(p_fields, '{}'), p.fields);
    if not (v_fields <@ p.fields) then
      raise exception 'consent_set: % cannot disclose %', p_purpose, v_fields using errcode = '22023';
    end if;

    if p.requires = 'verified_work_email' and not exists (
      select 1 from public.contact_addresses a
       where a.user_id = v_uid and a.kind = 'email' and a.class in ('work', 'business_designated')
         and a.ownership_verified_at is not null) then
      raise exception 'consent_set: add and verify a work email first' using errcode = 'P0001', hint = 'needs_verified_work_email';
    elsif p.requires = 'work_phone' and not exists (
      select 1 from public.contact_addresses a where a.user_id = v_uid and a.kind = 'phone' and a.class in ('work_phone', 'company_phone')) then
      raise exception 'consent_set: add a work phone first' using errcode = 'P0001', hint = 'needs_work_phone';
    elsif p.requires = 'held_domain' and not public.org_domain_held(p_org) then
      raise exception 'consent_set: an owner or admin needs a confirmed address at the company domain' using errcode = 'P0001', hint = 'needs_held_domain';
    elsif p.requires = 'site_crawl_authorized' and not public.consent_org_allows(p_org, 'site_crawl_authorized') then
      raise exception 'consent_set: authorise website reading first' using errcode = 'P0001', hint = 'needs_site_crawl_authorized';
    end if;
  else
    v_scope := 'private';
    v_fields := '{}';
  end if;

  if p.subject = 'person' then
    select * into v_prev from public.consent_grants where purpose = p_purpose and user_id = v_uid for update;
  else
    select * into v_prev from public.consent_grants where purpose = p_purpose and org_id = p_org for update;
  end if;

  if v_prev.id is not null and v_prev.granted = p_granted and v_prev.scope = v_scope
     and v_prev.fields = v_fields and v_prev.purpose_version = p.version then
    return v_prev;  -- nothing changed; no history row for a repeat click
  end if;

  v_action := case
    when p_granted and coalesce(v_prev.granted, false) then 'changed'
    when p_granted then 'granted'
    else 'withdrawn' end;
  if not p_granted and v_prev.id is null then
    v_action := 'withdrawn';  -- an explicit "no" is recorded too
  end if;

  if v_prev.id is null then
    insert into public.consent_grants (purpose, user_id, org_id, granted, scope, fields, purpose_version, surface, granted_at, withdrawn_at)
    values (p_purpose,
            case when p.subject = 'person' then v_uid end,
            case when p.subject = 'organization' then p_org end,
            p_granted, v_scope, v_fields, p.version, p_surface,
            case when p_granted then now() end,
            case when not p_granted then now() end)
    returning * into v_row;
  else
    update public.consent_grants
       set granted = p_granted, scope = v_scope, fields = v_fields, purpose_version = p.version, surface = p_surface,
           granted_at = case when p_granted then coalesce(case when granted then granted_at end, now()) end,
           withdrawn_at = case when p_granted then null else now() end,
           updated_at = now()
     where id = v_prev.id
    returning * into v_row;
  end if;

  insert into public.consent_events (purpose, user_id, org_id, action, scope, fields, purpose_version, surface, actor_id)
  values (p_purpose, v_row.user_id, v_row.org_id, v_action, v_scope, v_fields, p.version, p_surface, v_uid);

  -- What follows from the change.
  if p_purpose = 'matchmaking' then
    update public.profiles set network_consent = p_granted, network_consent_at = case when p_granted then now() end where id = v_uid;
  elsif p_purpose = 'work_email_shareable' and (not p_granted or v_scope <> 'network') then
    perform public.consent_retract_shared_email(v_uid);
  elsif p_purpose = 'org_kn_contribution' then
    if p_granted then perform public.kn_contribute_org(p_org); else perform public.kn_retract_org(p_org); end if;
  elsif p_purpose = 'site_crawl_authorized' and not p_granted then
    -- Periodic updates depend on reading the site.
    update public.consent_grants
       set granted = false, scope = 'private', fields = '{}', withdrawn_at = now(), updated_at = now()
     where org_id = p_org and purpose = 'periodic_updates' and granted;
    if found then
      insert into public.consent_events (purpose, org_id, action, scope, fields, purpose_version, surface, actor_id)
      select 'periodic_updates', p_org, 'withdrawn', 'private', '{}', version, p_surface, v_uid
        from public.consent_purposes where key = 'periodic_updates';
    end if;
  end if;

  return v_row;
end;
$$;

-- ── Addresses: add, verify, remove ─────────────────────────────────────────

create or replace function public.contact_address_add(p_kind text, p_value text, p_class text, p_org uuid default null)
returns public.contact_addresses
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid    uuid := auth.uid();
  v_value  text;
  v_domain text;
  v_login  text;
  v_org    public.organizations;
  v_row    public.contact_addresses;
  v_owned  boolean := false;
begin
  if v_uid is null then raise exception 'contact_address_add: sign in first' using errcode = '42501'; end if;
  if p_org is not null and not exists (select 1 from public.memberships where org_id = p_org and user_id = v_uid) then
    raise exception 'contact_address_add: not a member of that workspace' using errcode = '42501';
  end if;
  if p_class in ('company_email', 'company_phone') and (p_org is null or not public.has_org_role(p_org, 'admin'::org_role)) then
    raise exception 'contact_address_add: only a workspace admin can add a company address' using errcode = '42501';
  end if;
  if (select count(*) from public.contact_addresses where user_id = v_uid) >= 10 then
    raise exception 'contact_address_add: at most ten addresses' using errcode = 'P0001';
  end if;

  if p_kind = 'email' then
    v_value := lower(trim(p_value));
    if v_value !~ '^[a-z0-9._%+''-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
      raise exception 'contact_address_add: not an email address' using errcode = '22023';
    end if;
    v_domain := split_part(v_value, '@', 2);
    if p_class in ('work', 'company_email') and public.consent_is_free_mail(v_domain) then
      raise exception 'contact_address_add: a free mail address is a business-designated address, not a work address'
        using errcode = 'P0001', hint = 'use_business_designated';
    end if;
    v_login := public.consent_login_email(v_uid);
    v_owned := v_login is not null and v_login = v_value;
  elsif p_kind = 'phone' then
    v_value := regexp_replace(trim(p_value), '[^0-9+]', '', 'g');
    if v_value !~ '^\+?[0-9]{7,15}$' then
      raise exception 'contact_address_add: not a phone number' using errcode = '22023';
    end if;
  else
    raise exception 'contact_address_add: % is not a kind', p_kind using errcode = '22023';
  end if;

  insert into public.contact_addresses (user_id, kind, value, class, org_id, ownership_verified_at, ownership_method)
  values (v_uid, p_kind, v_value, p_class, p_org,
          case when v_owned then now() end, case when v_owned then 'sign_in' end)
  returning * into v_row;

  -- A verified work address at the company's own domain is affiliated.
  if v_owned and p_class = 'work' and p_org is not null then
    select * into v_org from public.organizations where id = p_org;
    if v_org.primary_domain is not null and (v_domain = lower(v_org.primary_domain) or v_domain like '%.' || lower(v_org.primary_domain)) then
      update public.contact_addresses set affiliation_verified_at = now() where id = v_row.id returning * into v_row;
    end if;
  end if;
  return v_row;
end;
$$;

-- A person asks for a code for an unverified address of their own. The
-- engine's email sweeper issues and sends it (below); the session never sees
-- the code. Five a day per address.
create or replace function public.contact_address_request_code(p_address uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  a     public.contact_addresses;
  c     public.contact_address_codes;
begin
  if v_uid is null then raise exception 'contact_address_request_code: sign in first' using errcode = '42501'; end if;
  select * into a from public.contact_addresses where id = p_address and user_id = v_uid;
  if a.id is null or a.kind <> 'email' or a.ownership_verified_at is not null then return false; end if;
  select * into c from public.contact_address_codes where address_id = p_address;
  if c.address_id is not null and c.issued_day = current_date and c.issued >= 5 then
    raise exception 'contact_address_request_code: five codes a day at most' using errcode = 'P0001', hint = 'code_limit';
  end if;
  insert into public.contact_address_codes (address_id, code_hash, requested_at, expires_at)
  values (p_address, null, now(), now() + interval '30 minutes')
  on conflict (address_id) do update
     set code_hash = null, requested_at = now(), expires_at = now() + interval '30 minutes', attempts = 0,
         issued = case when contact_address_codes.issued_day = current_date then contact_address_codes.issued + 1 else 1 end,
         issued_day = current_date;
  return true;
end;
$$;

-- Issues the six-digit code for a pending request. Service role only: the
-- code goes into an email, never back to a session.
create or replace function public.contact_address_issue_code(p_user uuid, p_address uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  a      public.contact_addresses;
  v_code text := lpad((floor(random() * 1000000))::int::text, 6, '0');
begin
  select * into a from public.contact_addresses where id = p_address and user_id = p_user;
  if a.id is null or a.kind <> 'email' or a.ownership_verified_at is not null then return null; end if;
  update public.contact_address_codes
     set code_hash = encode(sha256(convert_to(p_address::text || ':' || v_code, 'utf8')), 'hex'),
         expires_at = now() + interval '30 minutes', attempts = 0
   where address_id = p_address and code_hash is null and requested_at > now() - interval '1 day';
  if not found then return null; end if;
  return v_code;
end;
$$;

create or replace function public.contact_address_verify(p_address uuid, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  a     public.contact_addresses;
  c     public.contact_address_codes;
  v_org public.organizations;
  v_dom text;
begin
  if v_uid is null then raise exception 'contact_address_verify: sign in first' using errcode = '42501'; end if;
  select * into a from public.contact_addresses where id = p_address and user_id = v_uid;
  if a.id is null then return false; end if;
  select * into c from public.contact_address_codes where address_id = p_address for update;
  if c.address_id is null or c.code_hash is null or c.expires_at < now() or c.attempts >= 5 then return false; end if;
  if c.code_hash <> encode(sha256(convert_to(p_address::text || ':' || trim(coalesce(p_code, '')), 'utf8')), 'hex') then
    update public.contact_address_codes set attempts = attempts + 1 where address_id = p_address;
    return false;
  end if;
  delete from public.contact_address_codes where address_id = p_address;
  update public.contact_addresses set ownership_verified_at = now(), ownership_method = 'code', updated_at = now() where id = p_address;
  if a.class = 'work' and a.org_id is not null then
    select * into v_org from public.organizations where id = a.org_id;
    v_dom := split_part(lower(a.value), '@', 2);
    if v_org.primary_domain is not null and (v_dom = lower(v_org.primary_domain) or v_dom like '%.' || lower(v_org.primary_domain)) then
      update public.contact_addresses set affiliation_verified_at = now() where id = p_address;
    end if;
  end if;
  return true;
end;
$$;

-- Removes an address. With p_suppress, also asks that Huntloop never surface
-- it again: a tombstone by hash, so the address itself is not kept.
create or replace function public.contact_address_remove(p_address uuid, p_suppress boolean default false)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  a     public.contact_addresses;
begin
  if v_uid is null then raise exception 'contact_address_remove: sign in first' using errcode = '42501'; end if;
  select * into a from public.contact_addresses where id = p_address and user_id = v_uid;
  if a.id is null then return false; end if;
  if a.kind = 'email' then
    perform public.consent_retract_shared_email(v_uid, a.value);
    if p_suppress then
      insert into public.kn_tombstones (scheme, value_hash, reason, scope)
      values ('email', public.kn_hash(lower(a.value)), 'person_opt_out', 'person')
      on conflict (scheme, value_hash) do nothing;
    end if;
  end if;
  delete from public.contact_addresses where id = p_address;
  -- Sharing that now has nothing verified behind it is switched off.
  if not exists (select 1 from public.contact_addresses where user_id = v_uid and kind = 'email'
                  and class in ('work', 'business_designated') and ownership_verified_at is not null) then
    perform public.consent_set('work_email_shareable', false, null, null, 'settings', null)
      from public.consent_grants where user_id = v_uid and purpose = 'work_email_shareable' and granted;
  end if;
  if not exists (select 1 from public.contact_addresses where user_id = v_uid and kind = 'phone' and class in ('work_phone', 'company_phone')) then
    perform public.consent_set('business_phone_shareable', false, null, null, 'settings', null)
      from public.consent_grants where user_id = v_uid and purpose = 'business_phone_shareable' and granted;
  end if;
  return true;
end;
$$;

-- ── Discovery: what others may see, read live ──────────────────────────────

-- One person's discoverable card as a given viewer would see it.
create or replace function public.network_profile_card(p_subject uuid, p_viewer uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  g   public.consent_grants;
  pr  public.profiles;
  v_c text;
  v_card jsonb := '{}'::jsonb;
begin
  select * into g from public.consent_grants where user_id = p_subject and purpose = 'profile_discoverable' and granted;
  if g.id is null or not public.consent_visible_to(p_subject, 'profile_discoverable', p_viewer) then return null; end if;
  select * into pr from public.profiles where id = p_subject;
  if 'name' = any(g.fields) then v_card := v_card || jsonb_build_object('name', pr.full_name); end if;
  if 'job_title' = any(g.fields) then v_card := v_card || jsonb_build_object('job_title', pr.job_title); end if;
  if 'department' = any(g.fields) then v_card := v_card || jsonb_build_object('department', pr.department); end if;
  if 'seniority' = any(g.fields) then v_card := v_card || jsonb_build_object('seniority', pr.seniority); end if;
  if 'specializations' = any(g.fields) then v_card := v_card || jsonb_build_object('specializations', to_jsonb(pr.specializations)); end if;
  if 'company' = any(g.fields) then
    select o.name into v_c
      from public.contact_addresses a join public.organizations o on o.id = a.org_id
     where a.user_id = p_subject and a.affiliation_verified_at is not null and o.deleted_at is null
     order by a.affiliation_verified_at desc limit 1;
    v_card := v_card || jsonb_build_object('company', v_c, 'company_verified', v_c is not null);
  end if;
  v_card := v_card || jsonb_build_object(
    'work_email_available', public.consent_visible_to(p_subject, 'work_email_shareable', p_viewer)
       and exists (select 1 from public.contact_addresses a where a.user_id = p_subject and a.kind = 'email'
                    and a.class in ('work', 'business_designated') and a.ownership_verified_at is not null),
    'accepts_intros', public.consent_person_allows(p_subject, 'intro_requests'),
    'updated_at', g.updated_at);
  return v_card;
end;
$$;

-- What the signed-in person's card looks like to someone outside their
-- workspaces, for the preview in the privacy centre.
create or replace function public.network_profile_preview()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$ select public.network_profile_card(auth.uid(), null) $$;

-- Professionals who chose to be discoverable, matching words in their name,
-- title or specialisations. Capped; only granted fields; never an address.
create or replace function public.network_professionals(p_query text, p_limit integer default 20)
returns table (card jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_q   text := public.consent_normal_name(p_query);
begin
  if v_uid is null then raise exception 'network_professionals: sign in first' using errcode = '42501'; end if;
  if v_q is null or char_length(v_q) < 2 then return; end if;
  return query
    select c.card from (
      select public.network_profile_card(g.user_id, v_uid) as card, g.updated_at
        from public.consent_grants g
        join public.profiles pr on pr.id = g.user_id
       where g.purpose = 'profile_discoverable' and g.granted and g.user_id <> v_uid
         and (lower(coalesce(pr.full_name, '')) like '%' || v_q || '%'
              or lower(coalesce(pr.job_title, '')) like '%' || v_q || '%'
              or exists (select 1 from unnest(pr.specializations) s where lower(s) like '%' || v_q || '%'))
    ) c
    where c.card is not null
    order by c.updated_at desc
    limit least(greatest(coalesce(p_limit, 20), 1), 25);
end;
$$;

-- Companies that chose to be discoverable, with only the fields they chose.
create or replace function public.network_companies(p_query text, p_limit integer default 20)
returns table (card jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_q text := public.consent_normal_name(p_query);
begin
  if auth.uid() is null then raise exception 'network_companies: sign in first' using errcode = '42501'; end if;
  if v_q is null or char_length(v_q) < 2 then return; end if;
  return query
    select jsonb_strip_nulls(jsonb_build_object(
             'name', case when 'name' = any(g.fields) then o.name end,
             'website', case when 'website' = any(g.fields) and public.org_domain_held(o.id) then o.primary_domain end,
             'industry', case when 'industry' = any(g.fields) then o.industry end,
             'business_type', case when 'business_type' = any(g.fields) then o.business_type end,
             'company_size', case when 'company_size' = any(g.fields) then o.company_size end,
             'domain_verified', public.org_domain_held(o.id),
             'channels', case when public.consent_org_allows(o.id, 'org_contact_sharing', 'network') then (
                 select coalesce(jsonb_agg(jsonb_build_object('kind', a.kind, 'value', a.value)), '[]'::jsonb)
                   from public.contact_addresses a
                  where a.org_id = o.id
                    and (a.class = 'company_phone'
                         or (a.class = 'company_email' and a.ownership_verified_at is not null
                             and split_part(lower(a.value), '@', 2) = lower(o.primary_domain)
                             and not public.kn_is_tombstoned('email', lower(a.value))))
                    and exists (select 1 from public.memberships m
                                 where m.org_id = o.id and m.user_id = a.user_id and m.role in ('owner', 'admin'))
               ) end))
      from public.consent_grants g
      join public.organizations o on o.id = g.org_id and o.deleted_at is null
     where g.purpose = 'business_discoverable' and g.granted and g.scope = 'network'
       and (lower(o.name) like '%' || v_q || '%' or lower(coalesce(o.primary_domain, '')) like v_q || '%')
     order by g.updated_at desc
     limit least(greatest(coalesce(p_limit, 20), 1), 25);
end;
$$;

-- ── Reveal Work Email ──────────────────────────────────────────────────────
--
-- Answers from what is already known and allowed, in order, at no cost:
--   1. this workspace's own contact points;
--   2. a Huntloop member with this name at this company who chose to share a
--      verified work address with this audience;
-- and always returns the company's own published channels as alternatives.
-- Otherwise it records a pending reveal that the engine fills from the
-- company's own site or a licensed provider, within the workspace's budget.

create or replace function public.reveal_work_email(p_org uuid, p_person uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_uid     uuid := auth.uid();
  pe        record;
  v_domain  text;
  v_name    text;
  v_point   record;
  v_member  record;
  v_alts    jsonb := '[]'::jsonb;
  v_reveal  uuid;
  v_pending uuid;
  v_ok      boolean;
begin
  if v_uid is null or not public.has_org_role(p_org, 'member'::org_role) then
    raise exception 'reveal_work_email: not a member of this workspace' using errcode = '42501';
  end if;

  select p.id, p.first_name, p.last_name, p.origin, c.canonical_domain as domain, c.origin as company_origin
    into pe
    from public.people p join public.companies c on c.id = p.company_id
   where p.id = p_person and p.org_id = p_org and p.deleted_at is null;
  if pe.id is null then raise exception 'reveal_work_email: no such contact' using errcode = 'P0002'; end if;

  -- Exchange contacts are shared under the Exchange's own rules, never enriched (0059).
  if pe.origin = 'exchange' or pe.company_origin = 'exchange' then
    insert into public.contact_reveals (org_id, person_id, actor_id, outcome, detail, finished_at)
    values (p_org, p_person, v_uid, 'refused', 'exchange contact', now());
    return jsonb_build_object('outcome', 'refused', 'reason', 'exchange');
  end if;

  select allowed into v_ok from public.consume_rate_limit(p_org, 'reveal_work_email', 200, 86400, true);
  if not coalesce(v_ok, true) then
    insert into public.contact_reveals (org_id, person_id, actor_id, outcome, detail, finished_at)
    values (p_org, p_person, v_uid, 'limited', 'daily reveal limit', now());
    return jsonb_build_object('outcome', 'limited');
  end if;

  v_domain := lower(pe.domain);

  if v_domain is not null then
    select coalesce(jsonb_agg(jsonb_build_object('kind', ch.kind, 'purpose', ch.purpose, 'value', ch.value) order by ch.purpose), '[]'::jsonb)
      into v_alts
      from public.kn_channels ch
      join public.kn_entities e on e.id = ch.entity_id and e.status = 'active'
     where e.primary_domain = v_domain and ch.status = 'active'
       and ch.purpose in ('sales', 'general', 'partnerships', 'procurement')
       and not (ch.kind = 'email' and public.kn_is_tombstoned('email', lower(ch.value)));
  end if;

  -- 1. Already in this workspace.
  select cp.value, cp.verification_status, cp.verified_at, cp.source_class, cp.ownership_verified_at
    into v_point
    from public.contact_points cp
   where cp.org_id = p_org and cp.person_id = p_person and cp.kind = 'email' and cp.deleted_at is null
     and cp.verification_status <> 'undeliverable'
     and not public.kn_is_tombstoned('email', lower(cp.value))
   order by (cp.verification_status = 'deliverable') desc, cp.verified_at desc nulls last, cp.created_at desc
   limit 1;
  if v_point.value is not null then
    insert into public.contact_reveals (org_id, person_id, actor_id, outcome, finished_at)
    values (p_org, p_person, v_uid, 'workspace', now());
    return jsonb_build_object('outcome', 'workspace', 'email', v_point.value, 'verification', v_point.verification_status,
      'verified_at', v_point.verified_at, 'source', coalesce(v_point.source_class, 'workspace'),
      'owner_confirmed', v_point.ownership_verified_at is not null, 'alternatives', v_alts, 'cost_cents', 0);
  end if;

  -- 2. A member who chose to share a verified address with this audience.
  v_name := public.consent_normal_name(coalesce(pe.first_name, '') || ' ' || coalesce(pe.last_name, ''));
  if v_domain is not null and v_name is not null and pe.first_name is not null and pe.last_name is not null then
    select a.id, a.value, a.user_id, a.ownership_verified_at
      into v_member
      from public.contact_addresses a
      join public.profiles pr on pr.id = a.user_id
      left join public.organizations o on o.id = a.org_id
     where a.kind = 'email' and a.ownership_verified_at is not null
       and public.consent_normal_name(pr.full_name) = v_name
       and (
         (a.class = 'work' and (split_part(lower(a.value), '@', 2) = v_domain or split_part(lower(a.value), '@', 2) like '%.' || v_domain))
         or (a.class = 'business_designated' and lower(o.primary_domain) = v_domain and public.org_domain_held(o.id))
       )
       and public.consent_visible_to(a.user_id, 'work_email_shareable', v_uid)
       and not public.kn_is_tombstoned('email', lower(a.value))
       and not exists (select 1 from public.suppressions s
                        where s.org_id = p_org and s.kind = 'email' and (lower(s.value) = lower(a.value)
                              or s.value_hash = encode(sha256(convert_to(lower(a.value), 'utf8')), 'hex')))
     order by (a.class = 'work') desc, a.affiliation_verified_at desc nulls last
     limit 1;
    if v_member.value is not null then
      insert into public.contact_points (org_id, person_id, kind, value, verification_status, provider, source_class, ownership_verified_at)
      values (p_org, p_person, 'email', v_member.value, 'unverified', 'huntloop_member', 'member_shared', v_member.ownership_verified_at)
      on conflict (org_id, kind, value) do update
         set deleted_at = null, person_id = excluded.person_id,
             source_class = coalesce(contact_points.source_class, excluded.source_class),
             ownership_verified_at = coalesce(contact_points.ownership_verified_at, excluded.ownership_verified_at);
      insert into public.contact_reveals (org_id, person_id, actor_id, address_id, outcome, finished_at)
      values (p_org, p_person, v_uid, v_member.id, 'member', now());
      return jsonb_build_object('outcome', 'member', 'email', v_member.value, 'verification', 'unverified',
        'source', 'member_shared', 'owner_confirmed', true, 'alternatives', v_alts, 'cost_cents', 0);
    end if;
  end if;

  -- 3. Nothing known: one pending request per person, for the engine.
  if v_domain is null then
    insert into public.contact_reveals (org_id, person_id, actor_id, outcome, detail, finished_at)
    values (p_org, p_person, v_uid, 'not_found', 'the company has no domain', now());
    return jsonb_build_object('outcome', 'not_found', 'reason', 'no_domain', 'alternatives', v_alts);
  end if;

  select id into v_pending from public.contact_reveals
   where org_id = p_org and person_id = p_person and outcome = 'pending' and created_at > now() - interval '1 day'
   limit 1;
  if v_pending is not null then
    return jsonb_build_object('outcome', 'pending', 'reveal_id', v_pending, 'alternatives', v_alts, 'already_requested', true);
  end if;

  insert into public.contact_reveals (org_id, person_id, actor_id, outcome)
  values (p_org, p_person, v_uid, 'pending')
  returning id into v_reveal;
  return jsonb_build_object('outcome', 'pending', 'reveal_id', v_reveal, 'alternatives', v_alts);
end;
$$;

-- How often the signed-in person's shared address was given out, for the
-- privacy centre. Counts only: never which workspace asked.
create or replace function public.my_reveal_counts()
returns table (address_id uuid, last_30_days bigint, total bigint)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select a.id, count(r.id) filter (where r.created_at > now() - interval '30 days'), count(r.id)
    from public.contact_addresses a
    left join public.contact_reveals r on r.address_id = a.id and r.outcome = 'member'
   where a.user_id = auth.uid()
   group by a.id
$$;

-- ── Existing consent carried over ──────────────────────────────────────────

-- 0102's network_consent was a single switch with the matchmaking meaning.
insert into public.consent_grants (purpose, user_id, granted, scope, fields, purpose_version, surface, granted_at)
select 'matchmaking', p.id, true, 'private', array['job_title', 'department', 'seniority', 'specializations'], 1, 'settings', coalesce(p.network_consent_at, now())
  from public.profiles p
 where p.network_consent
on conflict do nothing;
insert into public.consent_events (purpose, user_id, action, scope, fields, purpose_version, surface, actor_id, at)
select 'matchmaking', g.user_id, 'granted', 'private', g.fields, 1, 'settings', g.user_id, g.granted_at
  from public.consent_grants g
 where g.purpose = 'matchmaking'
   and not exists (select 1 from public.consent_events e where e.user_id = g.user_id and e.purpose = 'matchmaking');

-- ── Execute rights ─────────────────────────────────────────────────────────

do $$
declare
  f text;
begin
  -- Callable by a signed-in person; each checks auth.uid() and membership itself.
  foreach f in array array[
    'consent_set(text, boolean, text, text[], text, uuid)',
    'contact_address_add(text, text, text, uuid)',
    'contact_address_verify(uuid, text)',
    'contact_address_request_code(uuid)',
    'contact_address_remove(uuid, boolean)',
    'network_profile_preview()',
    'network_professionals(text, integer)',
    'network_companies(text, integer)',
    'reveal_work_email(uuid, uuid)',
    'my_reveal_counts()'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    exception when undefined_object then null;
    end;
  end loop;

  -- Internal: the engine and the functions above only.
  foreach f in array array[
    'consent_login_email(uuid)',
    'org_domain_held(uuid)',
    'consent_person_allows(uuid, text, text)',
    'consent_org_allows(uuid, text, text)',
    'consent_connected(uuid, uuid)',
    'consent_visible_to(uuid, text, uuid)',
    'consent_retract_shared_email(uuid, text)',
    'kn_record_owner_fact(uuid, uuid, text, jsonb)',
    'kn_contribute_org(uuid)',
    'kn_retract_org(uuid)',
    'contact_address_issue_code(uuid, uuid)',
    'network_profile_card(uuid, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon, authenticated', f);
      execute format('grant execute on function public.%s to service_role', f);
    exception when undefined_object then null;
    end;
  end loop;
end $$;

create or replace function public.migration_0105_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
