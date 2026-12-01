-- 0080 — drop company_gaps, which nothing writes or reads
--
-- 0003 created `company_gaps` (a gap a company has, with its current
-- approach) beside `company_problems`. No job, AI task, screen or loader
-- ever wrote or read it; the only code touching it was `merge_companies`
-- (0012), moving rows that do not exist. Listed in the project inventory
-- of 26 Nov 2026 (section 6); the owner asked for it to be dropped on
-- 1 Dec 2026.
--
-- `merge_companies` is redefined first, with the same signature (so its
-- service-role-only grant is kept) and the same body minus the
-- company_gaps step. A merge record's `moved` no longer has a
-- `company_gaps` key. The table's row security policies, touch and
-- same-workspace triggers (0003, 0047) go with it.
--
-- Data: any rows in the table are deleted. Nothing in the code base has
-- ever inserted one.

create or replace function public.merge_companies(
  p_org      uuid,
  p_winner   uuid,
  p_loser    uuid,
  p_reason   text,
  p_actor    uuid default null,
  p_method   text default 'manual',
  p_confidence confidence default 'high'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_merge uuid;
  v_moved jsonb := '{}'::jsonb;
  v_n     integer;
begin
  if p_winner = p_loser then
    raise exception 'merge_companies: winner and loser are the same company';
  end if;

  -- Both must be in the org named. This is the check that makes the function
  -- safe to expose to a Server Action: without it, a caller who could name
  -- any two uuids could move another tenant's rows onto their own company.
  if not exists (
    select 1 from public.companies where id = p_winner and org_id = p_org and deleted_at is null
  ) then
    raise exception 'merge_companies: winner % is not a live company in org %', p_winner, p_org;
  end if;

  if not exists (
    select 1 from public.companies where id = p_loser and org_id = p_org and deleted_at is null
  ) then
    raise exception 'merge_companies: loser % is not a live company in org %', p_loser, p_org;
  end if;

  -- Domains move first, because the unique index on (org, domain) means a
  -- conflict here has to be resolved before anything else is touched. A
  -- domain the winner already owns is simply dropped from the loser.
  delete from public.company_domains d
  where d.org_id = p_org and d.company_id = p_loser
    and exists (
      select 1 from public.company_domains w
      where w.org_id = p_org and w.company_id = p_winner and w.domain = d.domain
    );

  -- Whatever survives becomes an alternate. Two primaries would violate
  -- `company_domains_one_primary`, and the winner's is the one that stays.
  update public.company_domains
    set company_id = p_winner,
        kind = case when kind = 'primary' then 'alternate' else kind end,
        updated_at = now()
    where org_id = p_org and company_id = p_loser;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('company_domains', v_n);

  -- Provider ids: same conflict rule. `(org, provider, provider_id)` is
  -- unique, so a shared id is dropped rather than moved.
  delete from public.external_ids x
  where x.org_id = p_org and x.entity_type = 'company' and x.entity_id = p_loser
    and exists (
      select 1 from public.external_ids w
      where w.org_id = p_org and w.entity_type = 'company' and w.entity_id = p_winner
        and w.provider = x.provider and w.provider_id = x.provider_id
    );

  update public.external_ids
    set entity_id = p_winner, updated_at = now()
    where org_id = p_org and entity_type = 'company' and entity_id = p_loser;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('external_ids', v_n);

  update public.people set company_id = p_winner, updated_at = now()
    where org_id = p_org and company_id = p_loser;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('people', v_n);

  update public.company_problems set company_id = p_winner, updated_at = now()
    where org_id = p_org and company_id = p_loser;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('company_problems', v_n);

  update public.company_triggers set company_id = p_winner, updated_at = now()
    where org_id = p_org and company_id = p_loser;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('company_triggers', v_n);

  update public.source_events set company_id = p_winner
    where org_id = p_org and company_id = p_loser;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('source_events', v_n);

  -- Opportunities are the delicate one. `(org, company, icp)` is unique with
  -- NULLS NOT DISTINCT, so moving the loser's opportunity onto the winner
  -- collides whenever both were qualified against the same ICP.
  --
  -- The colliding one is soft-deleted rather than merged field by field.
  -- Combining two verdicts would mean inventing a rule for which `why_now`
  -- survives, and an invented rule presented as Huntloop's reasoning is
  -- exactly what §7 forbids. The winner's verdict stands; the loser's is
  -- retained, deleted, and reachable from the merge record.
  update public.opportunities o
    set deleted_at = now(), updated_at = now()
    where o.org_id = p_org and o.company_id = p_loser
      and exists (
        select 1 from public.opportunities w
        where w.org_id = p_org and w.company_id = p_winner and w.deleted_at is null
          and w.icp_id is not distinct from o.icp_id
      );
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('opportunities_superseded', v_n);

  update public.opportunities set company_id = p_winner, updated_at = now()
    where org_id = p_org and company_id = p_loser and deleted_at is null;
  get diagnostics v_n = row_count;
  v_moved := v_moved || jsonb_build_object('opportunities', v_n);

  -- The loser itself: soft-deleted, pointing at the survivor.
  update public.companies
    set deleted_at = coalesce(deleted_at, now()),
        merged_into_id = p_winner,
        updated_at = now()
    where id = p_loser and org_id = p_org;

  insert into public.company_merges (org_id, winner_id, loser_id, moved, reason, method, confidence, merged_by)
  values (p_org, p_winner, p_loser, v_moved, p_reason, p_method, p_confidence, p_actor)
  returning id into v_merge;

  -- Any pending proposal about this pair is now settled.
  update public.merge_candidates
    set status = 'merged', decided_by = p_actor, decided_at = now(), updated_at = now()
    where org_id = p_org
      and status = 'pending'
      and ((company_a_id = p_winner and company_b_id = p_loser)
        or (company_a_id = p_loser and company_b_id = p_winner));

  return v_merge;
end;
$$;

drop table if exists public.company_gaps;

create or replace function public.migration_0080_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
