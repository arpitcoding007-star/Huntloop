-- 0094 · Projects: creating one works, and members-only means members only
--
-- Audit pass 24 found two faults in 0090, both live in production:
--
-- DB-001 · Creating a project failed for everyone, owners included.
--   `createProjectAction` inserts with `.select()`, so PostgREST runs
--   INSERT … RETURNING, and Postgres checks the new row against the SELECT
--   policy. `projects_read` asked `accessible_project_ids()`, a STABLE
--   function that reads `projects` under the statement's snapshot, which does
--   not contain the row being inserted. Every create came back 42501, shown
--   as "You don't have permission to change this project". The read policy
--   now tests the row's own columns, so it never needs to find the row it is
--   checking.
--
-- SEC-002 (first half) · A member who made their own project members-only
--   locked themselves out of it: visibility came only from admin or
--   `project_members`, never from having created it. The creator now always
--   sees their project, in both the policy and `accessible_project_ids()`.
--
-- SEC-001 · A members-only project hid its 11 parent rows (opportunities,
--   campaigns, sources …) but nothing that hangs off them: email bodies,
--   threads, activities, enrollments, scores, AI memories, AI run logs. Any
--   member of the workspace could read them through PostgREST, and the Inbox,
--   Activity and Analytics screens showed them. 0090's header promised such
--   rows were "invisible, and unwritable, to anyone else".
--
--   Each child table now gets one RESTRICTIVE policy per foreign key into a
--   project-scoped (or already child-scoped) parent:
--
--     <col> is null or exists (select 1 from <parent> p where p.id = <col>)
--
--   The subquery runs under the caller's own RLS on the parent, so the
--   parent's project rule decides, and a chain (message_events → messages →
--   opportunities) follows by itself. Being RESTRICTIVE, it is ANDed with the
--   table's existing tenant policies and can only narrow them. It applies to
--   writes too (WITH CHECK), so nobody outside a project can attach a note or
--   a message to its work.
--
--   Deliberately left workspace-wide: companies, people, contact points and
--   the company_* facts. One company can be pursued by several projects, so
--   it belongs to the workspace; what a project does about it is what is
--   private. A row whose parent column is null (a company-level activity, a
--   message with no opportunity) is not about any project's work and stays
--   visible as before.
--
--   Not affected: the engine (service role bypasses RLS) and SECURITY DEFINER
--   functions, which already scope by org explicitly.

-- ── DB-001 / SEC-002: the project read policy tests the row itself ─────────

create or replace function public.accessible_project_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select p.id
  from public.projects p
  where p.org_id in (select public.user_org_ids())
    and (
      p.visibility = 'workspace'
      or p.created_by = auth.uid()
      or public.has_org_role(p.org_id, 'admin')
      or exists (select 1 from public.project_members m where m.project_id = p.id and m.user_id = auth.uid())
    )
$$;

do $$
begin
  revoke execute on function public.accessible_project_ids() from public, anon;
  grant execute on function public.accessible_project_ids() to authenticated, service_role;
exception when undefined_object or undefined_function then null;
end $$;

-- Membership is asked through a definer function: `project_members`' own
-- policies read `projects`, so a plain subquery here would recurse.
create or replace function public.is_project_member(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select exists (select 1 from public.project_members m where m.project_id = p_project and m.user_id = auth.uid())
$$;

do $$
begin
  revoke execute on function public.is_project_member(uuid) from public, anon;
  grant execute on function public.is_project_member(uuid) to authenticated, service_role;
exception when undefined_object or undefined_function then null;
end $$;

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects
  for select using (
    org_id in (select public.user_org_ids())
    and (
      visibility = 'workspace'
      or created_by = auth.uid()
      or public.has_org_role(org_id, 'admin')
      or public.is_project_member(id)
    )
  );

-- The update policy had the same self-reference in its USING clause; an
-- update reads the existing row, which the snapshot does contain, so it
-- worked, but it is written the same way now so the two cannot drift.
drop policy if exists projects_manage on public.projects;
create policy projects_manage on public.projects
  for update using (
    org_id in (select public.user_org_ids())
    and (created_by = auth.uid() or public.has_org_role(org_id, 'admin'))
  )
  with check (org_id in (select public.user_org_ids()));

-- ── SEC-001: children follow their parent's project ───────────────────────

do $$
declare
  r record;
  pol text;
begin
  for r in
    select * from (values
      ('activities',                 'opportunity_id',     'opportunities'),
      ('assistant_runs',             'conversation_id',    'conversations'),
      ('company_competitor_signals', 'competitor_id',      'competitors'),
      ('competitor_evidence',        'competitor_id',      'competitors'),
      ('competitor_profiles',        'competitor_id',      'competitors'),
      ('contact_fit_scores',         'icp_id',             'icps'),
      ('conversation_messages',      'conversation_id',    'conversations'),
      ('demand_signals',             'opportunity_id',     'opportunities'),
      ('discovery_runs',             'query_id',           'discovery_queries'),
      ('discovery_runs',             'source_id',          'sources'),
      ('discovery_results',          'query_id',           'discovery_queries'),
      ('discovery_results',          'run_id',             'discovery_runs'),
      ('enrollments',                'campaign_id',        'campaigns'),
      ('enrollments',                'opportunity_id',     'opportunities'),
      ('evidence',                   'source_id',          'sources'),
      ('evidence_citations',         'source_id',          'sources'),
      ('experiment_exposures',       'opportunity_id',     'opportunities'),
      ('icp_versions',               'icp_id',             'icps'),
      ('list_members',               'list_id',            'lists'),
      ('messages',                   'opportunity_id',     'opportunities'),
      ('messages',                   'thread_id',          'threads'),
      ('messages',                   'enrollment_id',      'enrollments'),
      ('messages',                   'step_id',            'sequence_steps'),
      ('message_events',             'message_id',         'messages'),
      ('opportunity_scores',         'opportunity_id',     'opportunities'),
      ('human_overrides',            'score_id',           'opportunity_scores'),
      ('outcomes',                   'opportunity_id',     'opportunities'),
      ('outcomes',                   'campaign_id',        'campaigns'),
      ('outcomes',                   'competitor_id',      'competitors'),
      ('personas',                   'icp_id',             'icps'),
      ('score_recompute_requests',   'icp_id',             'icps'),
      ('scoring_rules',              'icp_id',             'icps'),
      ('sequence_steps',             'sequence_id',        'sequences'),
      ('source_documents',           'source_id',          'sources'),
      ('source_events',              'source_document_id', 'source_documents'),
      ('threads',                    'opportunity_id',     'opportunities')
    ) as v(child, col, parent)
  loop
    -- Postgres caps identifiers at 63 bytes; every name below fits.
    pol := r.child || '_' || r.col || '_project';
    execute format('drop policy if exists %I on public.%I', pol, r.child);
    execute format(
      'create policy %I on public.%I as restrictive for all '
      || 'using (%I.%I is null or exists (select 1 from public.%I p where p.id = %I.%I)) '
      || 'with check (%I.%I is null or exists (select 1 from public.%I p where p.id = %I.%I))',
      pol, r.child,
      r.child, r.col, r.parent, r.child, r.col,
      r.child, r.col, r.parent, r.child, r.col);
  end loop;
end $$;

-- Evidence also points at its subject by type: an opportunity's or a
-- competitor's evidence is that row's work.
drop policy if exists evidence_subject_project on public.evidence;
create policy evidence_subject_project on public.evidence
  as restrictive for all
  using (
    case subject_type
      when 'opportunity' then exists (select 1 from public.opportunities p where p.id = evidence.subject_id)
      when 'competitor'  then exists (select 1 from public.competitors p where p.id = evidence.subject_id)
      else true
    end
  )
  with check (
    case subject_type
      when 'opportunity' then exists (select 1 from public.opportunities p where p.id = evidence.subject_id)
      when 'competitor'  then exists (select 1 from public.competitors p where p.id = evidence.subject_id)
      else true
    end
  );

-- AI memories scoped to an opportunity or a product follow that row, as
-- project-scoped ones already follow the project (0090).
drop policy if exists memories_subject_project on public.memories;
create policy memories_subject_project on public.memories
  as restrictive for all
  using (
    case scope::text
      when 'opportunity' then exists (select 1 from public.opportunities p where p.id = memories.scope_id)
      when 'product'     then exists (select 1 from public.products p where p.id = memories.scope_id)
      else true
    end
  )
  with check (
    case scope::text
      when 'opportunity' then exists (select 1 from public.opportunities p where p.id = memories.scope_id)
      when 'product'     then exists (select 1 from public.products p where p.id = memories.scope_id)
      else true
    end
  );

-- AI run logs carry the project they worked in (0090) but nothing read it.
drop policy if exists ai_runs_project_access on public.ai_runs;
create policy ai_runs_project_access on public.ai_runs
  as restrictive for all
  using (project_id is null or project_id in (select public.accessible_project_ids()))
  with check (project_id is null or project_id in (select public.accessible_project_ids()));

create or replace function public.migration_0094_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
