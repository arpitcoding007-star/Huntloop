/**
 * DB-002 (audit pass 24): which SECURITY DEFINER functions the anon role may
 * execute, pinned.
 *
 * A definer function runs with its owner's rights, so one that anon can call
 * through PostgREST and that does not check `auth.uid()` (or is not meant for
 * the public, like `record_unsubscribe`) is a way around row-level security.
 * Supabase grants EXECUTE on every new function to anon by default
 * (supabase-stubs.ts reproduces that), so a migration must revoke it. This
 * list is every definer function still callable by anon after the
 * migrations, as reviewed on 7 Dec 2026: trigger functions (PostgREST cannot
 * call them), functions that check `auth.uid()` or membership first, and the
 * few that are public on purpose. A new one fails this check until it is
 * revoked from anon in its migration or added here deliberately.
 */
import { db, ok, fail } from "./harness.ts";

const ALLOWED = new Set<string>([
  "accept_invitation(p_token uuid)",
  // 0106: an assistant has no session. The token or code it presents is the authority.
  "agent_call(p_token text, p_tool text, p_args jsonb)",
  "agent_exchange_code(p_code text, p_verifier text, p_client_id text, p_redirect_uri text)",
  "agent_refresh(p_refresh text, p_client_id text)",
  "agent_revoke_token(p_token text)",
  "agent_session(p_token text)",
  "backlog_state_for_org(p_org uuid)",
  "bump_icp_version_for_org(p_org uuid, p_icp uuid, p_diff jsonb, p_quality integer)",
  "cancel_job(p_org uuid, p_job uuid)",
  "check_quota(p_org uuid, p_metric text)",
  "co_member_ids()",
  "consume_rate_limit(p_org uuid, p_action text, p_limit integer, p_window_seconds integer, p_per_user boolean)",
  "delete_organization(p_org uuid)",
  "delete_own_account()",
  "enforce_same_org_refs()",
  "enqueue_company_followups()",
  "erase_contact_for_org(p_org uuid, p_email text)",
  "exchange_decide_intro(p_intro uuid, p_accept boolean)",
  "exchange_intro_detail(p_intro uuid)",
  "exchange_mark_intro_read(p_intro uuid)",
  "exchange_mark_notification_read(p_org uuid, p_ids uuid[])",
  "exchange_mark_notifications_read(p_org uuid)",
  "exchange_market_demand(p_org uuid)",
  "exchange_matched_cards(p_org uuid)",
  "exchange_my_reports(p_org uuid)",
  "exchange_my_suspension(p_org uuid)",
  "exchange_profile_verification_is_platform_only()",
  "exchange_report(p_subject_type text, p_subject_id uuid, p_reason text, p_detail text)",
  "exchange_report_outcome(p_intro uuid, p_outcome text, p_reason text)",
  "exchange_request_intro(p_match uuid, p_message text)",
  "exchange_send_message(p_intro uuid, p_body text)",
  "exchange_set_match_state(p_match uuid, p_state text)",
  "exchange_share_contact(p_intro uuid)",
  "exchange_withdraw_intro(p_intro uuid)",
  "export_contact_for_org(p_org uuid, p_email text)",
  "export_organization(p_org uuid)",
  "fill_project_id()",
  "guard_invitation_owner()",
  "guard_membership_owner()",
  "handle_new_user()",
  "has_org_role(target_org uuid, min_role org_role)",
  "increment_usage(p_org uuid, p_metric text, p_amount bigint)",
  "issue_unsubscribe_token()",
  "merge_companies_for_org(p_org uuid, p_winner uuid, p_loser uuid, p_reason text)",
  "mfa_satisfied()",
  "notifications_archive(p_org uuid, p_ids uuid[])",
  "notifications_mark_read(p_org uuid, p_ids uuid[])",
  "notifications_set_muted(p_org uuid, p_categories text[])",
  "org_has_hubspot(p_org uuid)",
  "organizations_default_project()",
  "project_message_activity()",
  "project_message_event_activity()",
  "project_opportunity_activity()",
  "project_outcome_activity()",
  "project_override_activity()",
  "record_override(p_org uuid, p_subject text, p_entity_type text, p_entity_id uuid, p_system text, p_human text, p_reason text, p_score uuid)",
  "record_unsubscribe(p_token uuid, p_reason text)",
  "retry_job(p_org uuid, p_job uuid)",
  "saved_views_cap()",
  "user_org_ids()",
  "write_audit_log(p_org uuid, p_action text, p_target_type text, p_target_id uuid, p_meta jsonb)",
]);

console.log("\nDB-002 — definer functions anon can execute are the reviewed list");
{
  const { rows } = await db.query<{ fn: string }>(
    `select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as fn
       from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosecdef
        and has_function_privilege('anon', p.oid, 'execute')`,
  );
  const now = new Set(rows.map((r) => r.fn));
  const added = [...now].filter((f) => !ALLOWED.has(f)).sort();
  const gone = [...ALLOWED].filter((f) => !now.has(f)).sort();
  if (added.length === 0) ok(`no definer function outside the list is executable by anon (${now.size} reviewed)`);
  else fail("no definer function outside the list is executable by anon", `revoke from anon, or review and add: ${added.join(", ")}`);
  if (gone.length === 0) ok("every listed function still exists and is still executable by anon");
  else fail("every listed function still exists and is still executable by anon", `remove from the list: ${gone.join(", ")}`);

  /* Before the tenancy block re-grants every table: what 0106 itself leaves. */
  const open = (
    await db.query<{ t: string }>(
      `select t || ' to ' || r as t from unnest(array['agent_tokens','agent_auth_codes']) t, unnest(array['anon','authenticated']) r
        where has_table_privilege(r, 'public.' || t, 'select')
       union all
       select t || ' writable by ' || r from unnest(array['agent_settings','agent_grants','agent_requests','agent_tokens','agent_auth_codes']) t,
              unnest(array['anon','authenticated']) r
        where has_table_privilege(r, 'public.' || t, 'insert, update, delete')`,
    )
  ).rows.map((r) => r.t);
  if (open.length === 0) ok("no session can read an assistant's tokens or write its access records (0106)");
  else fail("no session can read an assistant's tokens or write its access records (0106)", open.join(", "));

  const roles = (await db.query<{ n: number }>(`select count(*)::int as n from pg_roles where rolname in ('anon', 'authenticated', 'service_role')`)).rows[0]?.n;
  if (roles === 3) ok("the Supabase roles exist before the migrations, so their REVOKEs run");
  else fail("the Supabase roles exist before the migrations, so their REVOKEs run", `${roles} of 3 roles`);
}
