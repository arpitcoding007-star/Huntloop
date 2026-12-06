-- 0093 · Erasure also removes a plaintext suppression row (ML-61)
--
-- `erase_contact` (0070) suppresses the address by its SHA-256 hash, so the
-- person is never written to again, then removes the address everywhere
-- else. It never looked at a suppression row that already held the address
-- in plain text: the one an earlier unsubscribe, bounce or complaint wrote.
-- After an erasure that row still showed the address to every admin.
--
-- The hash row keeps the person suppressed on its own (`can_contact` matches
-- `value_hash`, 0017), so the plaintext row can go. The function is 0070's,
-- unchanged except for the step after the hash insert.
--
-- Activities stay as 0070 left them: only manual ones hold free text (0037's
-- check keeps `body` null on every other origin), and system summaries are
-- fixed phrases such as "Email sent".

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

create or replace function public.migration_0093_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
