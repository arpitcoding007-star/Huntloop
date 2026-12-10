-- ============================================================================
-- Migration 0106 — outside AI assistants: who may connect, and to what
-- ============================================================================
--
-- A person can connect an assistant they already use (Claude, ChatGPT, Cursor)
-- to their own Huntloop workspace. This is the access-control half: every rule
-- an assistant is held to lives here, in the database, and the MCP server in
-- apps/web is a thin translator on top of it.
--
-- ── Why not give the assistant a Supabase session ─────────────────────────
--
-- A Supabase token opens the whole REST API as that person. Whatever list of
-- tools the MCP server offered, the holder of the token could ignore it and
-- read or write any table the person can. So an assistant gets a token that is
-- only an argument to `agent_call`, and is worth nothing anywhere else.
--
-- ── The rules ──────────────────────────────────────────────────────────────
--
--   * Off until an owner or admin turns it on for the workspace. Turning it
--     off disconnects every assistant at once.
--   * One connection is one person, one workspace, one assistant, and what
--     they agreed to: `read`, and `write` if they chose it.
--   * The role, the membership, the switch and the project privacy rules are
--     read again on every call. A connection never outlives the access of the
--     person behind it, and a viewer's assistant can only read.
--   * The tools are a closed list (`agent_tool_scope`). Nothing on it sends,
--     approves, enrols, spends, deletes or changes a setting. `draft_message`
--     leaves a draft in the approval queue, where a person decides.
--   * Contact addresses and phone numbers are never returned: the answer says
--     a verified email exists. Email addresses inside quoted text are masked.
--   * Every call is recorded with its outcome, refusals included, and never
--     with what was asked. Records are kept 90 days.
--
-- Tokens, refresh tokens and sign-in codes are random and stored as SHA-256
-- hashes. A refresh token works once; presenting a used one again later
-- disconnects the assistant, because two holders means one of them copied it.
--
-- The functions here run with their owner's rights, so row-level security does
-- not filter for them. Each one filters by workspace itself, and by project
-- through `agent_opportunity_ids`.
-- ============================================================================

-- ── Tables ─────────────────────────────────────────────────────────────────

create table if not exists public.agent_settings (
  org_id       uuid primary key references public.organizations(id) on delete cascade,
  enabled      boolean not null default false,
  allow_writes boolean not null default true,
  updated_by   uuid references auth.users(id) on delete set null,
  updated_at   timestamptz not null default now()
);
create index if not exists agent_settings_updated_by_idx on public.agent_settings (updated_by);
comment on table public.agent_settings is
  'Whether outside AI assistants may connect to a workspace (0106). No row means no.';

create table if not exists public.agent_grants (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  client_hash   text not null,
  client_name   text not null check (char_length(client_name) between 1 and 80),
  redirect_host text not null check (char_length(redirect_host) between 1 and 255),
  scopes        text[] not null check (scopes <@ array['read', 'write']::text[] and 'read' = any (scopes)),
  -- The sign-in strength the person had when they agreed. Somebody who adds
  -- an authenticator afterwards has to connect the assistant again.
  aal           text not null default 'aal1' check (aal in ('aal1', 'aal2')),
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  last_used_at  timestamptz,
  revoked_at    timestamptz,
  revoked_reason text check (revoked_reason is null or revoked_reason in
    ('person', 'admin', 'switched_off', 'left_workspace', 'token_reused', 'client'))
);
create index if not exists agent_grants_org_idx on public.agent_grants (org_id, created_at desc);
create index if not exists agent_grants_user_idx on public.agent_grants (user_id);
comment on table public.agent_grants is
  'One connected assistant: a person, a workspace, a client and what they agreed to (0106).';

create table if not exists public.agent_auth_codes (
  code_hash      text primary key,
  org_id         uuid not null references public.organizations(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  client_hash    text not null,
  client_name    text not null,
  redirect_hash  text not null,
  redirect_host  text not null,
  scopes         text[] not null,
  aal            text not null,
  code_challenge text not null,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  used_at        timestamptz,
  grant_id       uuid references public.agent_grants(id) on delete cascade
);
create index if not exists agent_auth_codes_org_idx on public.agent_auth_codes (org_id);
create index if not exists agent_auth_codes_user_idx on public.agent_auth_codes (user_id);
create index if not exists agent_auth_codes_grant_idx on public.agent_auth_codes (grant_id);

create table if not exists public.agent_tokens (
  id                 uuid primary key default gen_random_uuid(),
  grant_id           uuid not null references public.agent_grants(id) on delete cascade,
  access_hash        text not null unique,
  refresh_hash       text not null unique,
  access_expires_at  timestamptz not null,
  refresh_expires_at timestamptz not null,
  rotated_at         timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists agent_tokens_grant_idx on public.agent_tokens (grant_id);

create table if not exists public.agent_requests (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations(id) on delete cascade,
  grant_id   uuid not null references public.agent_grants(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  tool       text not null check (char_length(tool) between 1 and 60),
  outcome    text not null check (outcome in ('ok', 'refused', 'limited', 'invalid', 'not_found', 'failed')),
  target_id  uuid,
  created_at timestamptz not null default now()
);
create index if not exists agent_requests_org_idx on public.agent_requests (org_id, created_at desc);
create index if not exists agent_requests_grant_idx on public.agent_requests (grant_id, created_at desc);
create index if not exists agent_requests_user_idx on public.agent_requests (user_id);
comment on table public.agent_requests is
  'What connected assistants asked for, with the outcome and never the question (0106). Kept 90 days.';

alter table public.agent_settings   enable row level security;
alter table public.agent_grants     enable row level security;
alter table public.agent_auth_codes enable row level security;
alter table public.agent_tokens     enable row level security;
alter table public.agent_requests   enable row level security;

-- Everybody in the workspace can see whether assistants are allowed. A person
-- sees their own connections and calls; an admin sees the workspace's. Nobody
-- writes any of these from a session: the functions below do.
drop policy if exists agent_settings_read on public.agent_settings;
create policy agent_settings_read on public.agent_settings
  for select using (org_id in (select public.user_org_ids()));

drop policy if exists agent_grants_read on public.agent_grants;
create policy agent_grants_read on public.agent_grants
  for select using (
    org_id in (select public.user_org_ids())
    and (user_id = auth.uid() or public.has_org_role(org_id, 'admin'))
  );

drop policy if exists agent_requests_read on public.agent_requests;
create policy agent_requests_read on public.agent_requests
  for select using (
    org_id in (select public.user_org_ids())
    and (user_id = auth.uid() or public.has_org_role(org_id, 'admin'))
  );

-- No session reads a code or a token, its own included.
drop policy if exists agent_auth_codes_nobody on public.agent_auth_codes;
create policy agent_auth_codes_nobody on public.agent_auth_codes for all using (false) with check (false);
drop policy if exists agent_tokens_nobody on public.agent_tokens;
create policy agent_tokens_nobody on public.agent_tokens for all using (false) with check (false);

do $$
declare t text;
begin
  foreach t in array array['agent_settings', 'agent_grants', 'agent_auth_codes', 'agent_tokens', 'agent_requests'] loop
    execute format('revoke all on public.%I from public', t);
    begin
      execute format('revoke all on public.%I from anon, authenticated', t);
      execute format('grant all on public.%I to service_role', t);
    exception when undefined_object then null;
    end;
  end loop;
  begin
    grant select on public.agent_settings, public.agent_grants, public.agent_requests to authenticated;
  exception when undefined_object then null;
  end;
end $$;

-- ── Small helpers ──────────────────────────────────────────────────────────

create or replace function public.agent_hash(p_value text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$ select encode(sha256(convert_to(coalesce(p_value, ''), 'utf8')), 'hex') $$;

/* 244 random bits behind a prefix a secret scanner can recognise. */
create or replace function public.agent_secret(p_prefix text)
returns text
language sql
volatile
set search_path = public, pg_catalog
as $$ select p_prefix || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') $$;

/* The closed list. A tool that is not here does not exist, whatever the MCP
   server offers. */
create or replace function public.agent_tool_scope(p_tool text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$
  select case p_tool
    when 'needs_me'           then 'read'
    when 'list_opportunities' then 'read'
    when 'get_opportunity'    then 'read'
    when 'search_companies'   then 'read'
    when 'get_company'        then 'read'
    when 'draft_message'      then 'write'
    when 'add_note'           then 'write'
    when 'set_next_step'      then 'write'
  end
$$;

/* Text that came from the web or from a person, as an assistant gets it:
   email addresses masked, length bounded. Cut first, with room to spare, so
   the pattern never runs over a megabyte of page text. */
create or replace function public.agent_text(p_value text, p_max integer default 600)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$
  select nullif(left(regexp_replace(left(coalesce(p_value, ''), p_max + 300),
    '[[:alnum:]._%+''-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '[address hidden]', 'g'), p_max), '')
$$;

create or replace function public.agent_uuid(p_value text)
returns uuid
language sql
immutable
set search_path = public, pg_catalog
as $$
  select case when p_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_value::uuid end
$$;

/* The opportunities this person may see in this workspace: alive, and in a
   project they can open (0094). Every read below goes through this. */
create or replace function public.agent_opportunity_ids(p_org uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select o.id from public.opportunities o
   where o.org_id = p_org and o.deleted_at is null
     and o.project_id in (select public.accessible_project_ids())
$$;

create or replace function public.agent_evidence(p_org uuid, p_type text, p_subject uuid, p_limit integer)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select coalesce(jsonb_agg(x.j order by x.ord desc), '[]'::jsonb) from (
    select coalesce(e.event_date, e.observed_at) as ord,
           jsonb_strip_nulls(jsonb_build_object(
             'evidence_id', e.id,
             'claim', public.agent_text(e.claim, 400),
             'kind', e.kind,
             'confidence', e.confidence,
             'source_url', left(e.source_url, 500),
             'quote', public.agent_text(e.excerpt, 400),
             'happened_on', e.event_date::date,
             'seen_on', e.observed_at::date,
             'contradicted', case when e.contradicted then true end
           )) as j
      from public.evidence e
     where e.org_id = p_org and e.subject_type = p_type and e.subject_id = p_subject
       and e.deleted_at is null and e.superseded_by is null
       and (e.source_id is null or exists (
             select 1 from public.sources s
              where s.id = e.source_id and s.project_id in (select public.accessible_project_ids())))
     order by coalesce(e.event_date, e.observed_at) desc
     limit p_limit
  ) x
$$;

/* A person at a company, without any way to reach them. */
create or replace function public.agent_person(p_org uuid, p_person uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select jsonb_strip_nulls(jsonb_build_object(
      'person_id', p.id,
      'name', nullif(concat_ws(' ', p.first_name, p.last_name), ''),
      'title', public.agent_text(p.title, 160),
      'decision_maker', p.is_decision_maker,
      'employment', p.employment_status,
      'has_verified_email', exists (
        select 1 from public.contact_points c
         where c.person_id = p.id and c.org_id = p_org and c.kind = 'email' and c.deleted_at is null
           and c.verification_status in ('deliverable', 'provider_verified'))
    ))
    from public.people p
   where p.id = p_person and p.org_id = p_org and p.deleted_at is null
$$;

-- ── The workspace's switch ─────────────────────────────────────────────────

create or replace function public.agent_set_access(p_org uuid, p_enabled boolean, p_allow_writes boolean)
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_revoked integer := 0;
begin
  if not public.has_org_role(p_org, 'admin') then
    raise exception 'Only an owner or admin can change assistant access.' using errcode = '42501';
  end if;
  insert into public.agent_settings (org_id, enabled, allow_writes, updated_by, updated_at)
  values (p_org, coalesce(p_enabled, false), coalesce(p_allow_writes, false), auth.uid(), now())
  on conflict (org_id) do update
    set enabled = excluded.enabled, allow_writes = excluded.allow_writes,
        updated_by = excluded.updated_by, updated_at = now();
  if not coalesce(p_enabled, false) then
    update public.agent_grants set revoked_at = now(), revoked_reason = 'switched_off'
     where org_id = p_org and revoked_at is null;
    get diagnostics v_revoked = row_count;
    delete from public.agent_auth_codes where org_id = p_org and used_at is null;
  end if;
  return v_revoked;
end
$$;

/* Disconnect one assistant: your own, or anybody's as an admin. */
create or replace function public.agent_disconnect(p_org uuid, p_grant uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_row public.agent_grants;
begin
  select * into v_row from public.agent_grants where id = p_grant and org_id = p_org for update;
  if v_row.id is null or not public.has_org_role(p_org, 'viewer')
     or (v_row.user_id is distinct from auth.uid() and not public.has_org_role(p_org, 'admin')) then
    return false;
  end if;
  if v_row.revoked_at is not null then
    return true;
  end if;
  update public.agent_grants
     set revoked_at = now(), revoked_reason = case when user_id = auth.uid() then 'person' else 'admin' end
   where id = p_grant;
  insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
  values (p_org, auth.uid(), 'assistant.disconnected', 'assistant', p_grant, jsonb_build_object('client', v_row.client_name));
  return true;
end
$$;

/* Leaving a workspace disconnects the person's assistants, so being invited
   back later does not bring an old connection back with them. */
create or replace function public.agent_revoke_on_leave()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if tg_op = 'DELETE' or (new.deleted_at is not null and old.deleted_at is null) then
    update public.agent_grants set revoked_at = now(), revoked_reason = 'left_workspace'
     where org_id = old.org_id and user_id = old.user_id and revoked_at is null;
    delete from public.agent_auth_codes
     where org_id = old.org_id and user_id = old.user_id and used_at is null;
  end if;
  return null;
end
$$;
drop trigger if exists memberships_revoke_agents on public.memberships;
create trigger memberships_revoke_agents
  after delete or update of deleted_at on public.memberships
  for each row execute function public.agent_revoke_on_leave();

-- ── Connecting (OAuth 2.1: authorization code with PKCE) ───────────────────

/* The person, signed in, agrees on the consent page. Returns the one-time
   code the assistant exchanges. The web app has already checked that the
   redirect address belongs to the client. */
create or replace function public.agent_approve(
  p_org uuid,
  p_client_id text,
  p_client_name text,
  p_redirect_uri text,
  p_redirect_host text,
  p_scopes text[],
  p_code_challenge text
)
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_scopes text[] := array['read'];
  v_settings public.agent_settings;
  v_code text;
  v_name text := left(btrim(regexp_replace(coalesce(p_client_name, ''), '[[:cntrl:]]+', ' ', 'g')), 80);
begin
  if not public.has_org_role(p_org, 'viewer') then
    raise exception 'You are not a member of that workspace.' using errcode = '42501';
  end if;
  select * into v_settings from public.agent_settings where org_id = p_org;
  if not coalesce(v_settings.enabled, false) then
    raise exception 'Assistants are switched off for this workspace. An owner or admin can turn them on in Settings.' using errcode = '42501';
  end if;
  -- S256 only: 32 bytes of SHA-256, base64url without padding.
  if coalesce(p_code_challenge, '') !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'The assistant did not send a valid PKCE challenge.' using errcode = '22023';
  end if;
  if coalesce(p_client_id, '') = '' or coalesce(p_redirect_uri, '') = '' or coalesce(p_redirect_host, '') = '' then
    raise exception 'The assistant did not identify itself.' using errcode = '22023';
  end if;
  if 'write' = any (coalesce(p_scopes, '{}')) and v_settings.allow_writes and public.has_org_role(p_org, 'member') then
    v_scopes := array['read', 'write'];
  end if;
  if (select count(*) from public.agent_grants
       where org_id = p_org and user_id = auth.uid() and revoked_at is null and expires_at > now()) >= 10 then
    raise exception 'You already have 10 assistants connected here. Disconnect one first.' using errcode = '54000';
  end if;

  v_code := public.agent_secret('hlc_');
  insert into public.agent_auth_codes
    (code_hash, org_id, user_id, client_hash, client_name, redirect_hash, redirect_host, scopes, aal, code_challenge, expires_at)
  values
    (public.agent_hash(v_code), p_org, auth.uid(), public.agent_hash(p_client_id),
     case when v_name = '' then 'Unnamed assistant' else v_name end,
     public.agent_hash(p_redirect_uri), left(p_redirect_host, 255), v_scopes,
     case when auth.jwt() ->> 'aal' = 'aal2' then 'aal2' else 'aal1' end,
     p_code_challenge, now() + interval '5 minutes');
  return v_code;
end
$$;

create or replace function public.agent_issue_tokens(p_grant uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_access text := public.agent_secret('hla_');
  v_refresh text := public.agent_secret('hlr_');
  v_scopes text[];
begin
  insert into public.agent_tokens (grant_id, access_hash, refresh_hash, access_expires_at, refresh_expires_at)
  values (p_grant, public.agent_hash(v_access), public.agent_hash(v_refresh),
          now() + interval '1 hour', now() + interval '30 days');
  update public.agent_grants set expires_at = now() + interval '30 days' where id = p_grant returning scopes into v_scopes;
  return jsonb_build_object('ok', true, 'access_token', v_access, 'refresh_token', v_refresh,
                            'expires_in', 3600, 'scope', array_to_string(v_scopes, ' '));
end
$$;

/* Called without a session: the code and its PKCE verifier are the proof.
   Failures are returned, never raised, so that what they revoke stays
   revoked. */
create or replace function public.agent_exchange_code(p_code text, p_verifier text, p_client_id text, p_redirect_uri text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_code public.agent_auth_codes;
  v_grant uuid;
begin
  select * into v_code from public.agent_auth_codes where code_hash = public.agent_hash(p_code) for update;
  if v_code.code_hash is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;
  -- A code used twice has been copied: what the first use made is withdrawn.
  if v_code.used_at is not null then
    update public.agent_grants set revoked_at = now(), revoked_reason = 'token_reused'
     where id = v_code.grant_id and revoked_at is null;
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;
  if v_code.expires_at <= now()
     or v_code.client_hash <> public.agent_hash(p_client_id)
     or v_code.redirect_hash <> public.agent_hash(p_redirect_uri)
     or coalesce(p_verifier, '') !~ '^[A-Za-z0-9._~-]{43,128}$'
     or v_code.code_challenge <> rtrim(translate(encode(sha256(convert_to(p_verifier, 'utf8')), 'base64'), '+/', '-_'), '=')
     or not exists (select 1 from public.agent_settings s where s.org_id = v_code.org_id and s.enabled)
     or not exists (select 1 from public.memberships m join public.organizations o on o.id = m.org_id
                     where m.org_id = v_code.org_id and m.user_id = v_code.user_id
                       and m.deleted_at is null and o.deleted_at is null) then
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;

  insert into public.agent_grants (org_id, user_id, client_hash, client_name, redirect_host, scopes, aal, expires_at)
  values (v_code.org_id, v_code.user_id, v_code.client_hash, v_code.client_name, v_code.redirect_host,
          v_code.scopes, v_code.aal, now() + interval '30 days')
  returning id into v_grant;
  update public.agent_auth_codes set used_at = now(), grant_id = v_grant where code_hash = v_code.code_hash;
  insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
  values (v_code.org_id, v_code.user_id, 'assistant.connected', 'assistant', v_grant,
          jsonb_build_object('client', v_code.client_name, 'returns_to', v_code.redirect_host,
                             'access', array_to_string(v_code.scopes, ' ')));
  return public.agent_issue_tokens(v_grant);
end
$$;

create or replace function public.agent_refresh(p_refresh text, p_client_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_token public.agent_tokens;
  v_grant public.agent_grants;
begin
  select * into v_token from public.agent_tokens where refresh_hash = public.agent_hash(p_refresh) for update;
  if v_token.id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;
  select * into v_grant from public.agent_grants where id = v_token.grant_id for update;
  if v_grant.revoked_at is not null or v_grant.client_hash <> public.agent_hash(p_client_id) then
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;
  if v_token.rotated_at is not null then
    -- Two requests racing within seconds is one client; later than that it is
    -- two holders of one secret.
    if v_token.rotated_at < now() - interval '30 seconds' then
      update public.agent_grants set revoked_at = now(), revoked_reason = 'token_reused' where id = v_grant.id;
    end if;
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;
  if v_token.refresh_expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'invalid_grant');
  end if;
  update public.agent_tokens
     set rotated_at = now(), access_expires_at = least(access_expires_at, now() + interval '1 minute')
   where id = v_token.id;
  return public.agent_issue_tokens(v_grant.id);
end
$$;

/* RFC 7009: either token disconnects the assistant; an unknown one is not an error. */
create or replace function public.agent_revoke_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_id uuid;
begin
  select t.grant_id into v_id from public.agent_tokens t
   where t.access_hash = public.agent_hash(p_token) or t.refresh_hash = public.agent_hash(p_token);
  if v_id is null then
    return;
  end if;
  with gone as (
    update public.agent_grants set revoked_at = now(), revoked_reason = 'client'
     where id = v_id and revoked_at is null
    returning id, org_id, user_id, client_name
  )
  insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
  select org_id, user_id, 'assistant.disconnected', 'assistant', id, jsonb_build_object('client', client_name) from gone;
end
$$;

-- ── Every call ─────────────────────────────────────────────────────────────

create or replace function public.agent_close()
returns void
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
end
$$;

/* The live grant behind a token and what it may do now, or nulls. Sets the
   person's claims for the rest of this transaction, so auth.uid() and the
   helpers built on it answer for them; the caller ends with agent_close(). */
create or replace function public.agent_open(
  p_token text,
  out o_grant uuid, out o_org uuid, out o_user uuid, out o_client text,
  out o_slug text, out o_name text, out o_scopes text[]
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_grant public.agent_grants;
  v_settings public.agent_settings;
begin
  if coalesce(p_token, '') !~ '^hla_[0-9a-f]{64}$' then
    return;
  end if;
  select g.* into v_grant
    from public.agent_tokens t join public.agent_grants g on g.id = t.grant_id
   where t.access_hash = public.agent_hash(p_token) and t.access_expires_at > now() and g.revoked_at is null;
  if v_grant.id is null then
    return;
  end if;
  select * into v_settings from public.agent_settings where org_id = v_grant.org_id;
  if not coalesce(v_settings.enabled, false) then
    return;
  end if;

  perform set_config('request.jwt.claim.sub', v_grant.user_id::text, true),
          set_config('request.jwt.claims', jsonb_build_object(
            'sub', v_grant.user_id, 'role', 'authenticated', 'aal', v_grant.aal)::text, true);

  -- Membership, the workspace being alive, and two-step sign-in, all live.
  if not public.has_org_role(v_grant.org_id, 'viewer') then
    perform public.agent_close();
    return;
  end if;
  select o.slug, o.name into o_slug, o_name from public.organizations o where o.id = v_grant.org_id;
  o_grant := v_grant.id;
  o_org := v_grant.org_id;
  o_user := v_grant.user_id;
  o_client := v_grant.client_name;
  o_scopes := case
    when 'write' = any (v_grant.scopes) and v_settings.allow_writes and public.has_org_role(v_grant.org_id, 'member')
      then array['read', 'write'] else array['read'] end;
end
$$;

/* Who a token is for. The MCP server asks this before anything else, so an
   expired or revoked token is an HTTP 401 and the assistant can sign in again. */
create or replace function public.agent_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare s record;
begin
  select * into s from public.agent_open(p_token);
  if s.o_grant is null then
    return jsonb_build_object('ok', false, 'code', 'invalid_token');
  end if;
  perform public.agent_close();
  return jsonb_build_object('ok', true, 'workspace', s.o_slug, 'workspace_name', s.o_name, 'scopes', to_jsonb(s.o_scopes));
end
$$;

-- ── The tools ──────────────────────────────────────────────────────────────
--
-- Each returns its data, or {code, message} when it refuses, or null for
-- "nothing with that id". A private project's records read as not found: the
-- difference would tell somebody the project exists.

create or replace function public.agent_do_needs_me(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_whose text := coalesce(p_args ->> 'whose', 'mine');
  v_limit integer := least(greatest(coalesce((p_args ->> 'limit')::integer, 15), 1), 25);
  v_items jsonb;
  v_total integer;
begin
  with opp as (
    select o.id, o.owner_id, o.priority, o.status, o.next_step, o.next_step_due_at, o.first_seen_at, o.company_id, c.name
      from public.opportunities o join public.companies c on c.id = o.company_id
     where o.id in (select public.agent_opportunity_ids(p_org))
  ), items as (
    -- They wrote last and nobody has answered.
    select 1 as ord, 'reply'::text as kind, 'reply:' || t.id as key, coalesce(o.name, 'A conversation') as title, o.id as opp,
           o.owner_id, t.last_message_at as at, t.classification as detail, null::uuid as draft, t.id as thread
      from public.threads t left join opp o on o.id = t.opportunity_id
     where t.org_id = p_org and t.status = 'open' and t.deleted_at is null
       and (t.opportunity_id is null or o.id is not null)
       and coalesce(t.classification, '') not in ('out_of_office', 'bounce', 'unsubscribe')
       and (select m.direction from public.messages m
             where m.thread_id = t.id and m.deleted_at is null order by m.created_at desc limit 1) = 'inbound'
    union all
    -- A draft waiting for a person's decision.
    select 2, 'draft_to_approve', 'approval:' || m.id, coalesce(o.name, 'A draft'), o.id, o.owner_id, m.created_at, null, m.id, null
      from public.messages m
      left join public.enrollments e on e.id = m.enrollment_id
      left join opp o on o.id = coalesce(m.opportunity_id, e.opportunity_id)
     where m.org_id = p_org and m.direction = 'outbound' and m.sent_at is null and m.scheduled_at is null and m.deleted_at is null
       and (coalesce(m.opportunity_id, e.opportunity_id) is null or o.id is not null)
       and (m.thread_id is null or exists (select 1 from public.threads t where t.id = m.thread_id
             and (t.opportunity_id is null or t.opportunity_id in (select opp.id from opp))))
    union all
    select 3, 'next_step_due', 'next-step:' || o.id, o.name, o.id, o.owner_id, o.next_step_due_at, public.agent_text(o.next_step, 280), null, null
      from opp o
     where o.status not in ('won', 'lost', 'archived') and o.next_step is not null
       and o.next_step_due_at < (date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc'
    union all
    -- Hot, recent, and nobody has touched it.
    select 4, 'hot_untouched', 'hot-untouched:' || o.id, o.name, o.id, o.owner_id, o.first_seen_at, null, null, null
      from opp o
     where o.priority = 'hot' and o.status in ('discovered', 'researching', 'qualified', 'assigned')
       and (o.first_seen_at > now() - interval '14 days' or exists (
             select 1 from public.company_triggers g where g.company_id = o.company_id and g.org_id = p_org
                and g.deleted_at is null and g.event_date > now() - interval '30 days'))
       and not exists (select 1 from public.activities a where a.opportunity_id = o.id and a.deleted_at is null
             and a.kind in ('email_sent', 'email_received', 'message', 'call', 'meeting', 'connection_request'))
       and not exists (select 1 from public.enrollments e where e.opportunity_id = o.id and e.status = 'active' and e.deleted_at is null)
  ), shown as (
    select i.* from items i
     where (v_whose = 'everyone' or (v_whose = 'unassigned' and i.owner_id is null) or (v_whose = 'mine' and i.owner_id = auth.uid()))
       and not exists (select 1 from public.attention_snoozes z
             where z.org_id = p_org and z.user_id = auth.uid() and z.item_key = i.key and z.snoozed_until > now())
  )
  select (select count(*) from shown),
         (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'kind', y.kind, 'company', y.title, 'since', y.at, 'detail', y.detail,
            'opportunity_id', y.opp, 'draft_id', y.draft, 'thread_id', y.thread,
            'assigned_to_you', case when y.owner_id is not null then y.owner_id = auth.uid() end)) order by y.ord, y.at), '[]'::jsonb)
            from (select * from shown order by ord, at limit v_limit) y)
    into v_total, v_items;
  return jsonb_build_object('whose', v_whose, 'total', v_total, 'items', v_items);
end
$$;

create or replace function public.agent_do_list_opportunities(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_limit  integer := least(greatest(coalesce((p_args ->> 'limit')::integer, 10), 1), 25);
  v_offset integer := least(greatest(coalesce((p_args ->> 'offset')::integer, 0), 0), 1000);
  v_q      text := lower(left(btrim(coalesce(p_args ->> 'query', '')), 120));
  v_mine   boolean := coalesce((p_args ->> 'assigned_to_me')::boolean, false);
  v_total  integer;
  v_items  jsonb;
begin
  with found as (
    select o.*, c.name as company, c.canonical_domain as domain,
           (select s.score from public.opportunity_scores s where s.opportunity_id = o.id order by s.computed_at desc limit 1) as latest_score
      from public.opportunities o join public.companies c on c.id = o.company_id
     where o.id in (select public.agent_opportunity_ids(p_org))
       and (p_args ->> 'priority' is null or o.priority::text = p_args ->> 'priority')
       and (case when p_args ->> 'status' is null then o.status not in ('won', 'lost', 'archived')
                 else o.status::text = p_args ->> 'status' end)
       and (not v_mine or o.owner_id = auth.uid())
       and (v_q = '' or strpos(lower(c.name), v_q) > 0 or strpos(lower(c.canonical_domain), v_q) > 0)
  )
  select (select count(*) from found),
         (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'opportunity_id', f.id, 'company', f.company, 'domain', f.domain, 'priority', f.priority,
            'priority_reason', public.agent_text(f.priority_reason, 240), 'status', f.status,
            'score', f.latest_score, 'confidence', f.confidence, 'why_now', public.agent_text(f.why_now, 300),
            'next_step', public.agent_text(f.next_step, 280), 'next_step_due', f.next_step_due_at::date,
            'assigned_to_you', case when f.owner_id is not null then f.owner_id = auth.uid() end,
            'last_changed', f.updated_at::date)) order by f.priority, f.latest_score desc nulls last, f.id), '[]'::jsonb)
            from (select * from found order by priority, latest_score desc nulls last, id limit v_limit offset v_offset) f)
    into v_total, v_items;
  return jsonb_build_object('total', v_total, 'offset', v_offset, 'opportunities', v_items);
end
$$;

create or replace function public.agent_do_get_opportunity(p_org uuid, p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'opportunity_id', o.id, 'company_id', c.id, 'company', c.name, 'domain', c.canonical_domain,
    'industry', public.agent_text(c.industry, 120), 'employees', c.employee_count, 'country', c.country,
    'priority', o.priority, 'priority_reason', public.agent_text(o.priority_reason, 400),
    'status', o.status, 'confidence', o.confidence,
    'why_this_company', public.agent_text(o.why_this_company, 1000),
    'why_now', public.agent_text(o.why_now, 1000),
    'identified_problem', public.agent_text(o.identified_problem, 1000),
    'current_approach', public.agent_text(o.current_approach, 600),
    'potential_use_case', public.agent_text(o.potential_use_case, 600),
    'outreach_angle', public.agent_text(o.outreach_angle, 600),
    'next_step', public.agent_text(o.next_step, 280), 'next_step_due', o.next_step_due_at::date,
    'assigned_to_you', case when o.owner_id is not null then o.owner_id = auth.uid() end,
    'contact', public.agent_person(p_org, o.primary_person_id),
    'why_this_person', public.agent_text(o.why_this_person, 600),
    'score', (select jsonb_strip_nulls(jsonb_build_object(
                'score', s.score, 'fit', s.icp_fit, 'problem', s.problem_severity, 'evidence', s.evidence_strength,
                'trigger', s.trigger_strength, 'explanation', public.agent_text(s.explanation, 600), 'scored_on', s.computed_at::date))
                from public.opportunity_scores s where s.opportunity_id = o.id order by s.computed_at desc limit 1),
    'drafts_waiting', (select count(*) from public.messages m
                where m.org_id = p_org and m.opportunity_id = o.id and m.direction = 'outbound'
                  and m.sent_at is null and m.scheduled_at is null and m.deleted_at is null),
    'recent_activity', (select coalesce(jsonb_agg(jsonb_build_object('kind', a.kind, 'channel', a.channel, 'direction', a.direction,
                'on', a.occurred_at::date, 'summary', public.agent_text(a.summary, 240)) order by a.occurred_at desc), '[]'::jsonb)
                from (select * from public.activities where org_id = p_org and opportunity_id = o.id and deleted_at is null
                       order by occurred_at desc limit 10) a),
    'evidence', public.agent_evidence(p_org, 'opportunity', o.id, 12),
    'company_evidence', public.agent_evidence(p_org, 'company', c.id, 12)
  ))
  from public.opportunities o join public.companies c on c.id = o.company_id
  where o.id = p_id and o.id in (select public.agent_opportunity_ids(p_org))
$$;

create or replace function public.agent_do_search_companies(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_q text := lower(left(btrim(coalesce(p_args ->> 'query', '')), 120));
  v_limit integer := least(greatest(coalesce((p_args ->> 'limit')::integer, 10), 1), 25);
  v_own jsonb;
  v_shared jsonb;
begin
  if char_length(v_q) < 2 then
    return jsonb_build_object('code', 'invalid', 'message', 'Search for at least 2 characters of a company name or domain.');
  end if;
  select coalesce(jsonb_agg(x.j order by x.pos, x.name), '[]'::jsonb) into v_own from (
    select strpos(lower(c.name), v_q) as pos, c.name, jsonb_strip_nulls(jsonb_build_object(
        'company_id', c.id, 'name', c.name, 'domain', c.canonical_domain, 'industry', public.agent_text(c.industry, 120),
        'employees', c.employee_count, 'country', c.country,
        'open_opportunities', (select count(*) from public.opportunities o where o.company_id = c.id
            and o.status not in ('won', 'lost', 'archived') and o.id in (select public.agent_opportunity_ids(p_org))))) as j
      from public.companies c
     where c.org_id = p_org and c.deleted_at is null and c.merged_into_id is null
       and (strpos(lower(c.name), v_q) > 0 or strpos(lower(c.canonical_domain), v_q) > 0)
     order by strpos(lower(c.name), v_q), c.name limit v_limit) x;
  -- The shared company record (0103), for companies this workspace does not have.
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', k.name, 'domain', k.primary_domain, 'country', k.country))), '[]'::jsonb)
    into v_shared
    from public.kn_search(v_q, 'organization', null, v_limit) k
   where not exists (select 1 from public.companies c where c.org_id = p_org and c.deleted_at is null and c.canonical_domain = k.primary_domain);
  return jsonb_build_object('in_your_workspace', v_own, 'not_in_your_workspace', v_shared);
end
$$;

create or replace function public.agent_do_get_company(p_org uuid, p_id uuid, p_domain text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'company_id', c.id, 'name', c.name, 'domain', c.canonical_domain, 'website', left(c.website, 300),
    'industry', public.agent_text(c.industry, 120), 'employees', c.employee_count, 'country', c.country, 'region', c.region,
    'business_model', public.agent_text(c.business_model, 200), 'description', public.agent_text(c.description, 1000),
    'tech_stack', to_jsonb(c.tech_stack[1:30]), 'last_researched', c.last_researched_at::date,
    'events', (select coalesce(jsonb_agg(jsonb_build_object('type', g.trigger_type, 'on', g.event_date::date) order by g.event_date desc), '[]'::jsonb)
        from (select * from public.company_triggers where org_id = p_org and company_id = c.id and deleted_at is null
               order by event_date desc limit 10) g),
    'people', (select coalesce(jsonb_agg(public.agent_person(p_org, p.id) order by p.is_decision_maker desc, p.seniority_rank desc nulls last), '[]'::jsonb)
        from (select * from public.people where org_id = p_org and company_id = c.id and deleted_at is null and employment_status <> 'departed'
               order by is_decision_maker desc, seniority_rank desc nulls last limit 8) p),
    'opportunities', (select coalesce(jsonb_agg(jsonb_build_object('opportunity_id', o.id, 'priority', o.priority, 'status', o.status)), '[]'::jsonb)
        from public.opportunities o where o.company_id = c.id and o.id in (select public.agent_opportunity_ids(p_org))),
    'evidence', public.agent_evidence(p_org, 'company', c.id, 20)
  ))
  from public.companies c
  where c.org_id = p_org and c.deleted_at is null and c.merged_into_id is null
    and case when p_id is not null then c.id = p_id else lower(c.canonical_domain) = lower(btrim(p_domain)) end
  limit 1
$$;

/* A draft in the approval queue. `scheduled_at` stays null, and nothing here
   can set it: only a person approving it in Huntloop does. */
create or replace function public.agent_do_draft_message(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_opp public.opportunities;
  v_subject text := btrim(coalesce(p_args ->> 'subject', ''));
  v_body text := btrim(coalesce(p_args ->> 'body', ''));
  v_to text;
  v_wanted uuid[];
  v_cited uuid[];
  v_id uuid;
begin
  select * into v_opp from public.opportunities
   where id = public.agent_uuid(p_args ->> 'opportunity_id') and id in (select public.agent_opportunity_ids(p_org));
  if v_opp.id is null then
    return null;
  end if;
  if char_length(v_subject) not between 1 and 200 or v_subject ~ '[[:cntrl:]]' or char_length(v_body) not between 1 and 5000 then
    return jsonb_build_object('code', 'invalid', 'message', 'A draft needs a one-line subject (up to 200 characters) and a body (up to 5,000).');
  end if;
  if v_opp.status in ('won', 'lost', 'archived') then
    return jsonb_build_object('code', 'refused', 'message', 'That opportunity is closed.');
  end if;
  select lower(c.value) into v_to
    from public.contact_points c join public.people p on p.id = c.person_id
   where p.id = v_opp.primary_person_id and p.org_id = p_org and p.deleted_at is null and p.employment_status <> 'departed'
     and c.org_id = p_org and c.kind = 'email' and c.deleted_at is null
     and c.verification_status in ('deliverable', 'provider_verified')
     and c.value ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     and c.value !~* 'not_unlocked|@domain\.com$'
   order by (c.verification_status = 'deliverable') desc, c.verified_at desc nulls last limit 1;
  if v_to is null then
    return jsonb_build_object('code', 'refused', 'message',
      'This opportunity has no contact with a verified email. Choose or verify one in Huntloop first.');
  end if;
  if public.is_suppressed(p_org, v_to) then
    return jsonb_build_object('code', 'refused', 'message', 'This contact is on the do-not-contact list.');
  end if;
  if jsonb_typeof(p_args -> 'evidence_ids') = 'array' then
    if exists (select 1 from jsonb_array_elements_text(p_args -> 'evidence_ids') x where public.agent_uuid(x) is null) then
      return jsonb_build_object('code', 'invalid', 'message', 'An evidence id is not in the expected form.');
    end if;
    select coalesce(array_agg(distinct public.agent_uuid(x)), '{}') into v_wanted from jsonb_array_elements_text(p_args -> 'evidence_ids') x;
    -- Only evidence about this opportunity or its company, so a draft cannot
    -- claim a source that says nothing about who it is written to.
    select coalesce(array_agg(e.id), '{}') into v_cited from public.evidence e
     where e.org_id = p_org and e.id = any (v_wanted) and e.deleted_at is null
       and ((e.subject_type = 'opportunity' and e.subject_id = v_opp.id) or (e.subject_type = 'company' and e.subject_id = v_opp.company_id))
       and (e.source_id is null or exists (select 1 from public.sources s
             where s.id = e.source_id and s.project_id in (select public.accessible_project_ids())));
    if cardinality(v_cited) <> cardinality(v_wanted) then
      return jsonb_build_object('code', 'invalid', 'message', 'One of those evidence ids is not evidence for this opportunity.');
    end if;
  end if;
  insert into public.messages (org_id, direction, opportunity_id, subject, body_text, to_email, ai_generated, evidence_ids)
  values (p_org, 'outbound', v_opp.id, v_subject, v_body, v_to, true, coalesce(v_cited, '{}'))
  returning id into v_id;
  return jsonb_build_object('draft_id', v_id, 'opportunity_id', v_opp.id,
    'state', 'Waiting for a person to approve it in Huntloop. Nothing has been sent.');
end
$$;

create or replace function public.agent_do_add_note(p_org uuid, p_client text, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_opp public.opportunities;
  v_text text := btrim(coalesce(p_args ->> 'text', ''));
  v_id uuid;
begin
  select * into v_opp from public.opportunities
   where id = public.agent_uuid(p_args ->> 'opportunity_id') and id in (select public.agent_opportunity_ids(p_org));
  if v_opp.id is null then
    return null;
  end if;
  if char_length(v_text) not between 1 and 5000 then
    return jsonb_build_object('code', 'invalid', 'message', 'A note needs between 1 and 5,000 characters.');
  end if;
  insert into public.activities (org_id, opportunity_id, company_id, kind, channel, direction, actor_type, actor_id,
                                 occurred_at, summary, body, origin, payload)
  values (p_org, v_opp.id, v_opp.company_id, 'note', 'other', 'internal', 'user', auth.uid(), now(),
          left(regexp_replace(v_text, '\s+', ' ', 'g'), 200), case when char_length(v_text) > 200 then v_text end,
          'manual', jsonb_build_object('assistant', p_client))
  returning id into v_id;
  return jsonb_build_object('note_id', v_id, 'opportunity_id', v_opp.id);
end
$$;

create or replace function public.agent_do_set_next_step(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_opp public.opportunities;
  v_text text := btrim(regexp_replace(coalesce(p_args ->> 'text', ''), '\s+', ' ', 'g'));
  v_due timestamptz;
begin
  select * into v_opp from public.opportunities
   where id = public.agent_uuid(p_args ->> 'opportunity_id') and id in (select public.agent_opportunity_ids(p_org));
  if v_opp.id is null then
    return null;
  end if;
  if char_length(v_text) not between 1 and 280 then
    return jsonb_build_object('code', 'invalid', 'message', 'A next step needs between 1 and 280 characters.');
  end if;
  if v_opp.status in ('won', 'lost', 'archived') then
    return jsonb_build_object('code', 'refused', 'message', 'That opportunity is closed.');
  end if;
  if p_args ->> 'due_on' is not null then
    v_due := (p_args ->> 'due_on')::date::timestamp at time zone 'utc';
    if v_due < now() - interval '2 days' or v_due > now() + interval '2 years' then
      return jsonb_build_object('code', 'invalid', 'message', 'The due date must be between today and two years from now.');
    end if;
  end if;
  update public.opportunities
     set next_step = v_text, next_step_due_at = v_due, next_step_set_by = auth.uid(), next_step_set_at = now()
   where id = v_opp.id;
  return jsonb_strip_nulls(jsonb_build_object('opportunity_id', v_opp.id, 'next_step', v_text,
    'due_on', (v_due at time zone 'utc')::date, 'replaced', public.agent_text(v_opp.next_step, 280)));
end
$$;

/* The one door. Returns {ok, data} or {ok:false, code, message}; it does not
   raise, because a raise would undo the record of the call. */
create or replace function public.agent_call(p_token text, p_tool text, p_args jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  s        record;
  v_args   jsonb := case when jsonb_typeof(p_args) = 'object' then p_args else '{}'::jsonb end;
  v_tool   text := p_tool;
  v_scope  text := public.agent_tool_scope(p_tool);
  v_data   jsonb;
  v_out    text := 'ok';
  v_msg    text;
  v_target uuid;
begin
  select * into s from public.agent_open(p_token);
  if s.o_grant is null then
    return jsonb_build_object('ok', false, 'code', 'invalid_token', 'message', 'Sign in to Huntloop again.');
  end if;

  if not (select r.allowed from public.consume_rate_limit(s.o_org, 'agent_call', 60, 60) r)
     or not (select r.allowed from public.consume_rate_limit(s.o_org, 'agent_day', 2000, 86400) r)
     or (v_scope = 'write' and not (select r.allowed from public.consume_rate_limit(s.o_org, 'agent_write', 60, 3600) r)) then
    v_out := 'limited'; v_msg := 'Too many requests. Wait a few minutes and try again.';
    v_tool := case when v_scope is null then 'unknown' else p_tool end;
  elsif v_scope is null then
    -- The name is the caller's own text, so it is not kept.
    v_out := 'refused'; v_tool := 'unknown'; v_msg := 'There is no such tool.';
  elsif not (v_scope = any (s.o_scopes)) then
    v_out := 'refused'; v_msg := 'This connection can read but not write. It can be changed in Huntloop, under Settings, Connected assistants.';
  else
    begin
      v_data := case p_tool
        when 'needs_me'           then public.agent_do_needs_me(s.o_org, v_args)
        when 'list_opportunities' then public.agent_do_list_opportunities(s.o_org, v_args)
        when 'get_opportunity'    then public.agent_do_get_opportunity(s.o_org, public.agent_uuid(v_args ->> 'opportunity_id'))
        when 'search_companies'   then public.agent_do_search_companies(s.o_org, v_args)
        when 'get_company'        then public.agent_do_get_company(s.o_org, public.agent_uuid(v_args ->> 'company_id'), v_args ->> 'domain')
        when 'draft_message'      then public.agent_do_draft_message(s.o_org, v_args)
        when 'add_note'           then public.agent_do_add_note(s.o_org, s.o_client, v_args)
        when 'set_next_step'      then public.agent_do_set_next_step(s.o_org, v_args)
      end;
      if v_data is null then
        v_out := 'not_found'; v_msg := 'Nothing with that id in this workspace.';
      elsif v_data ? 'code' then
        v_out := v_data ->> 'code'; v_msg := v_data ->> 'message'; v_data := null;
      end if;
    exception
      when data_exception then
        v_out := 'invalid'; v_data := null; v_msg := 'One of the arguments was not in the expected form.';
      when others then
        raise warning 'agent_call %: % (%)', v_tool, sqlerrm, sqlstate;
        v_out := 'failed'; v_data := null; v_msg := 'That did not work. Nothing was changed.';
    end;
  end if;

  v_target := case when v_out = 'ok' then coalesce(
    public.agent_uuid(v_data ->> 'draft_id'), public.agent_uuid(v_data ->> 'note_id'),
    public.agent_uuid(v_data ->> 'opportunity_id'), public.agent_uuid(v_data ->> 'company_id')) end;
  -- One line a minute is enough to say a connection is being slowed down.
  if v_out <> 'limited' or not exists (select 1 from public.agent_requests q
       where q.grant_id = s.o_grant and q.outcome = 'limited' and q.created_at > now() - interval '1 minute') then
    insert into public.agent_requests (org_id, grant_id, user_id, tool, outcome, target_id)
    values (s.o_org, s.o_grant, s.o_user, v_tool, v_out, v_target);
  end if;
  update public.agent_grants set last_used_at = now()
   where id = s.o_grant and (last_used_at is null or last_used_at < now() - interval '1 minute');
  perform public.agent_close();

  if v_out = 'ok' then
    return jsonb_build_object('ok', true, 'workspace', s.o_slug, 'data', v_data);
  end if;
  return jsonb_build_object('ok', false, 'code', v_out, 'message', v_msg);
end
$$;

/* Daily, from enforce_retention. Returns how many call records went. */
create or replace function public.agent_prune()
returns integer
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_requests integer;
begin
  delete from public.agent_requests where created_at < now() - interval '90 days';
  get diagnostics v_requests = row_count;
  delete from public.agent_auth_codes where expires_at < now() - interval '1 day';
  delete from public.agent_tokens where refresh_expires_at < now();
  -- A connection nobody can use again is kept a year for the record, then goes.
  delete from public.agent_grants where coalesce(revoked_at, expires_at) < now() - interval '1 year';
  return v_requests;
end
$$;

-- ── The audit trail's actions (0101), with three more ──────────────────────

create or replace function public.audit_actions()
returns text[]
language sql
immutable
set search_path = public, pg_catalog
as $$
  select array[
    'member.role_changed', 'member.removed', 'member.invited', 'member.invite_revoked',
    'member.invite_accepted', 'opportunity.assigned', 'opportunity.created', 'opportunity.deleted',
    'opportunity.status_changed', 'opportunity.enrolled', 'organization.updated',
    'organization.plan_changed', 'mailbox.connected', 'mailbox.disconnected', 'campaign.started',
    'campaign.paused', 'campaign.removed', 'campaign.autonomy_changed', 'integration.connected',
    'integration.disconnected', 'goals.updated', 'experiment.started', 'experiment.kept',
    'experiment.reverted', 'learning_settings.updated', 'job.retried', 'job.cancelled',
    'memory.adopted', 'member.join_approved', 'member.join_declined', 'member.invite_resent',
    'exchange.profile_updated', 'suppression.added', 'suppression.removed', 'source.scanned',
    'source.added', 'source.accepted', 'source.paused', 'source.removed', 'source.restored',
    'ai.decision_overridden', 'data.exported', 'project.created', 'project.deleted',
    'project.access_changed', 'competitor.added', 'competitor.removed', 'icp.proposal_applied',
    'security.two_step_enabled', 'security.two_step_removed', 'security.signed_out_elsewhere',
    'assistant.connected', 'assistant.disconnected', 'assistant.access_changed'
  ]::text[]
$$;

create or replace function public.audit_admin_actions()
returns text[]
language sql
immutable
set search_path = public, pg_catalog
as $$
  select array[
    'member.role_changed', 'member.removed', 'member.invited', 'member.invite_revoked',
    'member.invite_resent', 'member.join_approved', 'member.join_declined',
    'organization.updated', 'organization.plan_changed', 'integration.connected',
    'integration.disconnected', 'data.exported', 'project.deleted', 'job.retried',
    'job.cancelled', 'learning_settings.updated', 'goals.updated', 'exchange.profile_updated',
    'assistant.access_changed'
  ]::text[]
$$;

-- ── Who may call what ──────────────────────────────────────────────────────

do $$
declare f text;
begin
  -- A signed-in person.
  foreach f in array array[
    'agent_set_access(uuid, boolean, boolean)',
    'agent_disconnect(uuid, uuid)',
    'agent_approve(uuid, text, text, text, text, text[], text)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    exception when undefined_object then null;
    end;
  end loop;

  -- An assistant, which has no session. The secret it presents is the proof,
  -- and these are the only functions here it can reach.
  foreach f in array array[
    'agent_exchange_code(text, text, text, text)',
    'agent_refresh(text, text)',
    'agent_revoke_token(text)',
    'agent_session(text)',
    'agent_call(text, text, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('grant execute on function public.%s to anon, authenticated, service_role', f);
    exception when undefined_object then null;
    end;
  end loop;

  -- The inside of the machine: nobody but the functions above.
  foreach f in array array[
    'agent_hash(text)', 'agent_secret(text)', 'agent_tool_scope(text)', 'agent_text(text, integer)', 'agent_uuid(text)',
    'agent_opportunity_ids(uuid)', 'agent_evidence(uuid, text, uuid, integer)', 'agent_person(uuid, uuid)',
    'agent_revoke_on_leave()', 'agent_issue_tokens(uuid)', 'agent_open(text)', 'agent_close()', 'agent_prune()',
    'agent_do_needs_me(uuid, jsonb)', 'agent_do_list_opportunities(uuid, jsonb)', 'agent_do_get_opportunity(uuid, uuid)',
    'agent_do_search_companies(uuid, jsonb)', 'agent_do_get_company(uuid, uuid, text)',
    'agent_do_draft_message(uuid, jsonb)', 'agent_do_add_note(uuid, text, jsonb)', 'agent_do_set_next_step(uuid, jsonb)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon, authenticated', f);
    exception when undefined_object then null;
    end;
  end loop;
  begin
    grant execute on function public.agent_prune() to service_role;
  exception when undefined_object then null;
  end;
end $$;

create or replace function public.migration_0106_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
