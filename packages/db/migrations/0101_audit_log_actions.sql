-- 0101 — the audit trail takes only the entries the app writes, and the
-- administrative ones only from an admin (pass 24: DB-006)
--
-- `write_audit_log` checked membership and the second step, nothing else, so
-- any member, a viewer included, could call it through PostgREST with any
-- action name and metadata. The actor is always truthful, but a viewer could
-- plant `member.removed` or `data.exported` and weaken the trail as evidence.
--
-- Two checks are added after the existing ones:
--
--   · the action must be one the app records (`AuditAction` in
--     apps/web/lib/data/audit.ts; a test keeps the two lists equal);
--   · an action only an admin can perform in the app must come from an admin
--     or owner.
--
-- The engine's entries go through `write_audit_log_internal`, which no
-- session can call, and are not affected. The body is copied from 0088;
-- `create or replace` keeps the existing grants.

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
    'security.two_step_enabled', 'security.two_step_removed', 'security.signed_out_elsewhere'
  ]::text[]
$$;

-- The actions the app lets only an admin or owner perform.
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
    'job.cancelled', 'learning_settings.updated', 'goals.updated', 'exchange.profile_updated'
  ]::text[]
$$;

create or replace function public.write_audit_log(
  p_org         uuid,
  p_action      text,
  p_target_type text default null,
  p_target_id   uuid default null,
  p_meta        jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_id   uuid;
begin
  if v_user is null then
    raise exception 'write_audit_log requires an authenticated caller';
  end if;

  -- 0088: a first-step session of somebody with an authenticator is refused,
  -- as every helper-gated policy has refused it since 0077.
  if not public.mfa_satisfied() then
    raise exception 'write_audit_log: finish two-step sign-in first' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = v_user and m.deleted_at is null
  ) then
    raise exception 'not a member of the requested organisation';
  end if;

  -- 0101: only the entries the app records, and the administrative ones
  -- only from an admin.
  if not (p_action = any (public.audit_actions())) then
    raise exception 'write_audit_log: % is not an action the trail records', p_action using errcode = '22023';
  end if;
  if p_action = any (public.audit_admin_actions()) and not public.has_org_role(p_org, 'admin') then
    raise exception 'write_audit_log: % is recorded by an admin', p_action using errcode = '42501';
  end if;

  insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
  values (p_org, v_user, p_action, p_target_type, p_target_id, coalesce(p_meta, '{}'::jsonb))
  returning id into v_id;

  return v_id;
end
$$;

create or replace function public.migration_0101_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
