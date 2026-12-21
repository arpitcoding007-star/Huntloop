-- 0107 · One person, one row (CRM study, build 13)
--
-- The same address cannot belong to two people: `contact_points` has been
-- unique on (org, kind, value) since 0003. What still happens is one person
-- under two rows, found once by a provider and once in a spreadsheet, each
-- with a different address or none. Both are then ranked, listed and written
-- to as if they were two colleagues.
--
-- Same shape as company merges (0012): the loser stays, soft-deleted, pointing
-- at the survivor, and the merge is recorded. One thing is stronger here. The
-- record holds the ids it moved, so a merge can be undone. Two people with one
-- name at a large company are common, and the wrong merge puts someone's
-- address on somebody else.
--
-- ── Within one company only ───────────────────────────────────────────────
--
-- Someone who changed jobs is one human and two contacts: the opportunity at
-- the old company must not follow them to the new one. Rows at two companies
-- are not merged; when the companies themselves are, their people meet and
-- show up here.
--
-- ── What stays with the loser ─────────────────────────────────────────────
--
-- Fit scores. Each judged that row's title and evidence, and the newest one is
-- the current one, so moving them could replace the survivor's score with a
-- judgement about a different title.

alter table public.people
  add column merged_into_id uuid references public.people(id) on delete set null;
alter table public.people
  add constraint people_not_own_merge_target check (merged_into_id is null or merged_into_id <> id);

-- Members may update people rows (0030), so the new reference gets 0047's
-- guard with the other two: it cannot name a person in another workspace.
drop trigger if exists people_same_org on public.people;
create trigger people_same_org
  before insert or update on public.people
  for each row execute function public.enforce_same_org_refs(
    'company_id', 'companies', 'persona_id', 'personas', 'merged_into_id', 'people'
  );

create index people_merged_into_idx on public.people (merged_into_id) where merged_into_id is not null;

create table public.person_merges (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  winner_id   uuid not null references public.people(id) on delete cascade,
  loser_id    uuid not null references public.people(id) on delete cascade,
  -- Ids per table, and the names (never the values) of the columns filled in.
  moved       jsonb not null default '{}'::jsonb,
  filled      text[] not null default '{}',
  reason      text not null check (length(reason) between 1 and 500),
  merged_by   uuid references auth.users(id) on delete set null,
  merged_at   timestamptz not null default now(),
  reverted_at timestamptz,
  reverted_by uuid references auth.users(id) on delete set null
);

create index person_merges_org_idx on public.person_merges (org_id, merged_at desc);
create index person_merges_winner_idx on public.person_merges (winner_id);
create index person_merges_loser_idx on public.person_merges (loser_id);
create index person_merges_merged_by_idx on public.person_merges (merged_by) where merged_by is not null;
create index person_merges_reverted_by_idx on public.person_merges (reverted_by) where reverted_by is not null;

-- "These are two people." Kept, or the same wrong pair is offered for ever.
create table public.people_kept_apart (
  org_id     uuid not null references public.organizations(id) on delete cascade,
  person_a   uuid not null references public.people(id) on delete cascade,
  person_b   uuid not null references public.people(id) on delete cascade,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz not null default now(),
  primary key (person_a, person_b),
  constraint people_kept_apart_ordered check (person_a < person_b)
);

create index people_kept_apart_org_idx on public.people_kept_apart (org_id);
create index people_kept_apart_b_idx on public.people_kept_apart (person_b);
create index people_kept_apart_by_idx on public.people_kept_apart (decided_by) where decided_by is not null;

alter table public.person_merges enable row level security;
alter table public.people_kept_apart enable row level security;

-- Read by the workspace; written only by the functions below.
create policy tenant_read on public.person_merges
  for select using (org_id in (select public.user_org_ids()));
create policy tenant_read on public.people_kept_apart
  for select using (org_id in (select public.user_org_ids()));

-- ── Finding them ──────────────────────────────────────────────────────────

create or replace function public.person_name_key(p_first text, p_last text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$
  -- Both names, or nothing: half the Danas in a company are not one Dana.
  select case when btrim(coalesce(p_first, '')) <> '' and btrim(coalesce(p_last, '')) <> ''
    then lower(regexp_replace(btrim(p_first) || ' ' || btrim(p_last), '\s+', ' ', 'g')) end
$$;

create or replace function public.linkedin_key(p_url text)
returns text
language sql
immutable
set search_path = public, pg_catalog
as $$
  select substring(lower(p_url) from 'linkedin\.com/in/([^/?#[:space:]]+)')
$$;

-- Proposals only. Runs as the caller, so row security decides what is seen.
create or replace function public.duplicate_people(p_org uuid, p_limit integer default 50)
returns table (person_a uuid, person_b uuid, company_id uuid, matched_on text)
language sql
stable
set search_path = public, pg_catalog
as $$
  with live as (
    select p.id, p.company_id, public.person_name_key(p.first_name, p.last_name) as name_key,
           public.linkedin_key(p.linkedin_url) as linkedin_key
      from public.people p
     where p.org_id = p_org and p.deleted_at is null and p.origin <> 'exchange'
  )
  select a.id, b.id, a.company_id,
         case when a.linkedin_key = b.linkedin_key then 'linkedin' else 'name' end
    from live a
    join live b on b.company_id = a.company_id and b.id > a.id
   where (a.linkedin_key = b.linkedin_key
          -- One name and two different profiles is two people.
          or (a.name_key = b.name_key and (a.linkedin_key is null or b.linkedin_key is null)))
     and not exists (select 1 from public.people_kept_apart k where k.person_a = a.id and k.person_b = b.id)
   order by 4, a.company_id, a.id
   limit greatest(1, least(coalesce(p_limit, 50), 200))
$$;

-- Every row that is the same person as these, through any chain of merges.
create or replace function public.person_cluster(p_org uuid, p_people uuid[])
returns uuid[]
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  with recursive cluster(id) as (
    select unnest(p_people)
    union
    select p.id
      from cluster c
      join public.people s on s.id = c.id and s.org_id = p_org
      join public.people p on p.org_id = p_org and (p.merged_into_id = s.id or p.id = s.merged_into_id)
  )
  select coalesce(array_agg(id), '{}') from cluster
$$;

-- ── Merging ───────────────────────────────────────────────────────────────

create or replace function public.merge_people(
  p_org uuid, p_winner uuid, p_loser uuid, p_reason text, p_actor uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  w       public.people%rowtype;
  l       public.people%rowtype;
  v_moved jsonb := '{}'::jsonb;
  v_ids   uuid[];
  v_fill  text[] := '{}';
  v_merge uuid;
begin
  if p_winner = p_loser then
    raise exception 'merge_people: that is the same person twice' using errcode = 'P0001';
  end if;
  -- In id order, so two merges of one pair wait for each other.
  perform 1 from public.people where id in (p_winner, p_loser) and org_id = p_org order by id for update;
  select * into w from public.people where id = p_winner and org_id = p_org and deleted_at is null;
  select * into l from public.people where id = p_loser and org_id = p_org and deleted_at is null;
  if w.id is null or l.id is null then
    raise exception 'merge_people: one of these people is not in this workspace any more' using errcode = 'P0001';
  end if;
  if w.company_id <> l.company_id then
    raise exception 'merge_people: these people are at two different companies' using errcode = 'P0001';
  end if;
  if w.origin = 'exchange' or l.origin = 'exchange' then
    raise exception 'merge_people: someone met through the Exchange is kept apart from researched contacts' using errcode = 'P0001';
  end if;

  with m as (update public.contact_points set person_id = p_winner
              where org_id = p_org and person_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('contact_points', coalesce(v_ids, '{}'));

  with m as (update public.external_ids set entity_id = p_winner
              where org_id = p_org and entity_type = 'person' and entity_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('external_ids', coalesce(v_ids, '{}'));

  with m as (update public.enrichment_records set entity_id = p_winner
              where org_id = p_org and entity_type = 'person' and entity_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('enrichment_records', coalesce(v_ids, '{}'));

  with m as (update public.activities set person_id = p_winner
              where org_id = p_org and person_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('activities', coalesce(v_ids, '{}'));

  with m as (update public.outcomes set person_id = p_winner
              where org_id = p_org and person_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('outcomes', coalesce(v_ids, '{}'));

  with m as (update public.contact_reveals set person_id = p_winner
              where org_id = p_org and person_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('contact_reveals', coalesce(v_ids, '{}'));

  with m as (update public.opportunities set primary_person_id = p_winner
              where org_id = p_org and primary_person_id = p_loser returning id)
    select array_agg(id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('opportunities', coalesce(v_ids, '{}'));

  -- A list holding both keeps the winner's row; the other is remembered.
  with m as (delete from public.list_members x
              where x.org_id = p_org and x.person_id = p_loser
                and exists (select 1 from public.list_members y where y.list_id = x.list_id and y.person_id = p_winner)
              returning x.list_id)
    select array_agg(list_id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('lists_both', coalesce(v_ids, '{}'));

  with m as (update public.list_members set person_id = p_winner
              where org_id = p_org and person_id = p_loser returning list_id)
    select array_agg(list_id) into v_ids from m;
  v_moved := v_moved || jsonb_build_object('lists', coalesce(v_ids, '{}'));

  -- The winner's own details stand; the loser's fill only what is empty.
  if w.title is null and l.title is not null then v_fill := v_fill || 'title'::text; end if;
  if w.seniority is null and l.seniority is not null then v_fill := v_fill || 'seniority'::text; end if;
  if w.seniority_rank is null and l.seniority_rank is not null then v_fill := v_fill || 'seniority_rank'::text; end if;
  if w.department is null and l.department is not null then v_fill := v_fill || 'department'::text; end if;
  if w.linkedin_url is null and l.linkedin_url is not null then v_fill := v_fill || 'linkedin_url'::text; end if;
  if w.first_name is null and l.first_name is not null then v_fill := v_fill || 'first_name'::text; end if;
  if w.last_name is null and l.last_name is not null then v_fill := v_fill || 'last_name'::text; end if;
  update public.people set
      title          = coalesce(title, l.title),
      seniority      = coalesce(seniority, l.seniority),
      seniority_rank = coalesce(seniority_rank, l.seniority_rank),
      department     = coalesce(department, l.department),
      linkedin_url   = coalesce(linkedin_url, l.linkedin_url),
      first_name     = coalesce(first_name, l.first_name),
      last_name      = coalesce(last_name, l.last_name)
    where id = p_winner;

  update public.people set deleted_at = now(), merged_into_id = p_winner where id = p_loser;

  insert into public.person_merges (org_id, winner_id, loser_id, moved, filled, reason, merged_by)
  values (p_org, p_winner, p_loser, v_moved, v_fill,
          left(coalesce(nullif(btrim(p_reason), ''), 'The same person.'), 500), p_actor)
  returning id into v_merge;
  return v_merge;
end
$$;

-- Puts back what the merge moved, and only what is still where it put it:
-- an address removed or a contact changed since then is left alone.
create or replace function public.unmerge_people(p_org uuid, p_merge uuid, p_actor uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  m   public.person_merges%rowtype;
  l   public.people%rowtype;
  ids uuid[];
begin
  select * into m from public.person_merges where id = p_merge and org_id = p_org for update;
  if m.id is null then
    raise exception 'unmerge_people: that merge is not on record' using errcode = 'P0001';
  end if;
  if m.reverted_at is not null then
    raise exception 'unmerge_people: that merge was already undone' using errcode = 'P0001';
  end if;
  perform 1 from public.people where id in (m.winner_id, m.loser_id) order by id for update;
  if not exists (select 1 from public.people where id = m.winner_id and deleted_at is null) then
    raise exception 'unmerge_people: the person kept has since been removed or merged; undo that first' using errcode = 'P0001';
  end if;
  select * into l from public.people where id = m.loser_id and merged_into_id = m.winner_id;
  if l.id is null then
    raise exception 'unmerge_people: these two are no longer merged' using errcode = 'P0001';
  end if;

  ids := array(select jsonb_array_elements_text(m.moved -> 'contact_points'))::uuid[];
  update public.contact_points set person_id = m.loser_id where id = any(ids) and person_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'external_ids'))::uuid[];
  update public.external_ids set entity_id = m.loser_id where id = any(ids) and entity_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'enrichment_records'))::uuid[];
  update public.enrichment_records set entity_id = m.loser_id where id = any(ids) and entity_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'activities'))::uuid[];
  update public.activities set person_id = m.loser_id where id = any(ids) and person_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'outcomes'))::uuid[];
  update public.outcomes set person_id = m.loser_id where id = any(ids) and person_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'contact_reveals'))::uuid[];
  update public.contact_reveals set person_id = m.loser_id where id = any(ids) and person_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'opportunities'))::uuid[];
  update public.opportunities set primary_person_id = m.loser_id where id = any(ids) and primary_person_id = m.winner_id;

  ids := array(select jsonb_array_elements_text(m.moved -> 'lists'))::uuid[];
  update public.list_members set person_id = m.loser_id where list_id = any(ids) and person_id = m.winner_id;
  ids := array(select jsonb_array_elements_text(m.moved -> 'lists_both'))::uuid[];
  insert into public.list_members (list_id, org_id, person_id, added_by)
  select x.id, x.org_id, m.loser_id, p_actor from public.lists x where x.id = any(ids) and x.org_id = p_org;

  update public.people p set
      title          = case when 'title' = any(m.filled) and p.title = l.title then null else p.title end,
      seniority      = case when 'seniority' = any(m.filled) and p.seniority = l.seniority then null else p.seniority end,
      seniority_rank = case when 'seniority_rank' = any(m.filled) and p.seniority_rank = l.seniority_rank then null else p.seniority_rank end,
      department     = case when 'department' = any(m.filled) and p.department = l.department then null else p.department end,
      linkedin_url   = case when 'linkedin_url' = any(m.filled) and p.linkedin_url = l.linkedin_url then null else p.linkedin_url end,
      first_name     = case when 'first_name' = any(m.filled) and p.first_name = l.first_name then null else p.first_name end,
      last_name      = case when 'last_name' = any(m.filled) and p.last_name = l.last_name then null else p.last_name end
    where p.id = m.winner_id;

  update public.people set deleted_at = null, merged_into_id = null where id = m.loser_id;
  update public.person_merges set reverted_at = now(), reverted_by = p_actor where id = m.id;
  -- Undoing says they are two people, so they are not offered again.
  insert into public.people_kept_apart (org_id, person_a, person_b, decided_by)
  values (p_org, least(m.winner_id, m.loser_id), greatest(m.winner_id, m.loser_id), p_actor)
  on conflict do nothing;
  return m.loser_id;
end
$$;

-- ── What a person may call ────────────────────────────────────────────────

create or replace function public.merge_people_for_org(p_org uuid, p_winner uuid, p_loser uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.has_org_role(p_org, 'member') then
    raise exception 'merge_people_for_org: not a member of this workspace' using errcode = '42501';
  end if;
  return public.merge_people(p_org, p_winner, p_loser, p_reason, auth.uid());
end
$$;

create or replace function public.unmerge_people_for_org(p_org uuid, p_merge uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.has_org_role(p_org, 'member') then
    raise exception 'unmerge_people_for_org: not a member of this workspace' using errcode = '42501';
  end if;
  return public.unmerge_people(p_org, p_merge, auth.uid());
end
$$;

create or replace function public.keep_people_apart(p_org uuid, p_one uuid, p_other uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.has_org_role(p_org, 'member') then
    raise exception 'keep_people_apart: not a member of this workspace' using errcode = '42501';
  end if;
  if (select count(*) from public.people where org_id = p_org and id in (p_one, p_other)) <> 2 then
    raise exception 'keep_people_apart: one of these people is not in this workspace' using errcode = 'P0001';
  end if;
  insert into public.people_kept_apart (org_id, person_a, person_b, decided_by)
  values (p_org, least(p_one, p_other), greatest(p_one, p_other), auth.uid())
  on conflict do nothing;
end
$$;

-- ── Erasure and export reach every merged row ─────────────────────────────
--
-- Both find a person by the address, which after a merge sits on one row. The
-- others still hold a name and a title, so without this an erased person would
-- remain, by name, in the row they were merged out of. Bodies as in 0093 and
-- 0037 except where marked 0107; `create or replace` keeps the existing grants.

create or replace function public.erase_contact(
  p_org   uuid,
  p_email text,
  p_actor uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_email  text := lower(trim(p_email));
  v_hash   text;
  v_people uuid[];
  v_result jsonb := '{}'::jsonb;
  v_n      integer;
begin
  if v_email is null or v_email = '' then
    raise exception 'erase_contact: no address given';
  end if;

  v_hash := encode(sha256(v_email::bytea), 'hex');

  -- Suppression first, by hash: a crash below leaves the person protected.
  insert into public.suppressions (org_id, kind, value, value_hash, reason, source, is_erasure_residue)
  values (p_org, 'email', v_hash, v_hash, 'erasure request', 'gdpr', true)
  on conflict (org_id, kind, value) do update
    set value_hash = excluded.value_hash,
        is_erasure_residue = true,
        updated_at = now();

  -- ML-61: an earlier opt-out, bounce or complaint wrote the address in plain
  -- text. The hash row above keeps the person suppressed without it.
  delete from public.suppressions
  where org_id = p_org
    and kind = 'email'
    and lower(value) = v_email
    and not is_erasure_residue;
  get diagnostics v_n = row_count;
  v_result := v_result || jsonb_build_object('plaintext_suppressions', v_n);

  select array_agg(distinct cp.person_id) into v_people
  from public.contact_points cp
  where cp.org_id = p_org and cp.kind = 'email' and lower(cp.value) = v_email;

  -- 0107: the same person may be several rows, merged. All of them are them,
  -- and the record of the merge goes too, so undo cannot bring one back.
  if v_people is not null then
    v_people := public.person_cluster(p_org, v_people);
    delete from public.person_merges
    where org_id = p_org and (winner_id = any(v_people) or loser_id = any(v_people));
  end if;

  -- The address, and every other way to reach the same person (phone, LinkedIn).
  delete from public.contact_points
  where org_id = p_org
    and ((kind = 'email' and lower(value) = v_email)
         or (v_people is not null and person_id = any(v_people)));
  get diagnostics v_n = row_count;
  v_result := v_result || jsonb_build_object('contact_points', v_n);

  update public.messages m
    set body_html = null,
        body_text = null,
        original_body_text = null,
        original_subject = null,
        subject = '[erased]',
        to_email = case when lower(m.to_email) = v_email then v_hash else m.to_email end,
        from_email = case when lower(m.from_email) = v_email then v_hash else m.from_email end,
        updated_at = now()
    where m.org_id = p_org
      and (lower(m.to_email) = v_email or lower(m.from_email) = v_email);
  get diagnostics v_n = row_count;
  v_result := v_result || jsonb_build_object('messages_redacted', v_n);

  -- Threads carry the address in plain text among their participants.
  update public.threads t
    set subject = '[erased]',
        participants = array(
          select case when lower(p) = v_email then v_hash else p end
            from unnest(t.participants) as p
        ),
        updated_at = now()
    where t.org_id = p_org
      and exists (select 1 from unnest(t.participants) as p where lower(p) = v_email);
  get diagnostics v_n = row_count;
  v_result := v_result || jsonb_build_object('threads_redacted', v_n);

  if v_people is not null then
    delete from public.enrichment_records
    where org_id = p_org and entity_type = 'person' and entity_id = any(v_people);
    get diagnostics v_n = row_count;
    v_result := v_result || jsonb_build_object('enrichment_records', v_n);

    update public.activities
      set body = null, summary = '[erased]', updated_at = now()
      where org_id = p_org and person_id = any(v_people) and origin = 'manual';
    get diagnostics v_n = row_count;
    v_result := v_result || jsonb_build_object('activities_redacted', v_n);

    update public.people
      set first_name = null, last_name = null, linkedin_url = null, title = null,
          departed_note = null, deleted_at = coalesce(deleted_at, now()),
          updated_at = now()
      where org_id = p_org and id = any(v_people);
    get diagnostics v_n = row_count;
    v_result := v_result || jsonb_build_object('people', v_n);
  end if;

  insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
  values (p_org, p_actor, 'contact.erased', 'contact', null,
          jsonb_build_object('hash', v_hash, 'result', v_result));

  return v_result;
end;
$$;

create or replace function public.export_contact(p_org uuid, p_email text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  -- 0107: every row that is this person, merged ones included.
  with them as (
    select unnest(public.person_cluster(p_org, array(
      select cp.person_id from public.contact_points cp
      where cp.org_id = p_org and cp.kind = 'email' and lower(cp.value) = lower(trim(p_email))
    ))) as id
  )
  select jsonb_build_object(
    'email', lower(trim(p_email)),
    'exportedAt', now(),
    'people', coalesce((
      select jsonb_agg(to_jsonb(pe) - 'org_id')
      from public.people pe
      where pe.org_id = p_org and pe.id in (select id from them)
    ), '[]'::jsonb),
    'contactPoints', coalesce((
      select jsonb_agg(to_jsonb(cp) - 'org_id')
      from public.contact_points cp
      where cp.org_id = p_org and cp.kind = 'email' and lower(cp.value) = lower(trim(p_email))
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'direction', m.direction, 'subject', m.subject,
        'sentAt', m.sent_at, 'createdAt', m.created_at
      ))
      from public.messages m
      where m.org_id = p_org
        and (lower(m.to_email) = lower(trim(p_email)) or lower(m.from_email) = lower(trim(p_email)))
    ), '[]'::jsonb),
    'activities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', a.kind, 'channel', a.channel, 'direction', a.direction,
        'occurredAt', a.occurred_at, 'summary', a.summary, 'body', a.body
      ))
      from public.activities a
      where a.org_id = p_org and a.deleted_at is null and a.person_id in (select id from them)
    ), '[]'::jsonb),
    'enrichment', coalesce((
      select jsonb_agg(jsonb_build_object(
        'provider', er.provider, 'field', er.field, 'fetchedAt', er.fetched_at
      ))
      from public.enrichment_records er
      where er.org_id = p_org and er.entity_type = 'person' and er.entity_id in (select id from them)
    ), '[]'::jsonb),
    'suppressed', public.is_suppressed(p_org, lower(trim(p_email))),
    'frequency', coalesce((
      select to_jsonb(f) - 'org_id' from public.contact_frequency f
      where f.org_id = p_org and f.email = lower(trim(p_email))
    ), 'null'::jsonb)
  );
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'merge_people(uuid, uuid, uuid, text, uuid)', 'unmerge_people(uuid, uuid, uuid)', 'person_cluster(uuid, uuid[])'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon, authenticated', f);
      execute format('grant execute on function public.%s to service_role', f);
    exception when undefined_object then null;
    end;
  end loop;
  foreach f in array array[
    'merge_people_for_org(uuid, uuid, uuid, text)', 'unmerge_people_for_org(uuid, uuid)',
    'keep_people_apart(uuid, uuid, uuid)', 'duplicate_people(uuid, integer)',
    'person_name_key(text, text)', 'linkedin_key(text)'
  ] loop
    execute format('revoke execute on function public.%s from public', f);
    begin
      execute format('revoke execute on function public.%s from anon', f);
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    exception when undefined_object then null;
    end;
  end loop;
end $$;

create or replace function public.migration_0107_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
