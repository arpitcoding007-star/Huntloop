---
description: Generated column-level schema reference, introspected from the migrations. Do not edit by hand.
---

# Schema reference (generated)

> **Generated** by `packages/db/scripts/schema-reference.ts` by applying all 109 migrations
> (`0001_identity.sql` … `0109_one_outcome_per_deal.sql`) to an in-memory Postgres (PGlite) and reading the catalog.
> The interpretation (what each table is for) is in Data model and Database
> under docs/architecture. Re-generate rather than editing.

**Totals:** 138 tables · 7 views · 387 public functions · 10 enum types · 308 RLS policies · 508 indexes · 206 triggers.

**RLS enabled on:** 138 of 138 tables.

## Contents

[`activities`](#activities) · [`agent_auth_codes`](#agent_auth_codes) · [`agent_grants`](#agent_grants) · [`agent_requests`](#agent_requests) · [`agent_settings`](#agent_settings) · [`agent_tokens`](#agent_tokens) · [`ai_decisions`](#ai_decisions) · [`ai_memory_settings`](#ai_memory_settings) · [`ai_runs`](#ai_runs) · [`assistant_instructions`](#assistant_instructions) · [`assistant_runs`](#assistant_runs) · [`attention_snoozes`](#attention_snoozes) · [`audit_logs`](#audit_logs) · [`campaigns`](#campaigns) · [`companies`](#companies) · [`company_competitor_signals`](#company_competitor_signals) · [`company_domains`](#company_domains) · [`company_merges`](#company_merges) · [`company_problems`](#company_problems) · [`company_triggers`](#company_triggers) · [`competitor_evidence`](#competitor_evidence) · [`competitor_profiles`](#competitor_profiles) · [`competitors`](#competitors) · [`consent_events`](#consent_events) · [`consent_grants`](#consent_grants) · [`consent_purposes`](#consent_purposes) · [`contact_address_codes`](#contact_address_codes) · [`contact_addresses`](#contact_addresses) · [`contact_fit_scores`](#contact_fit_scores) · [`contact_frequency`](#contact_frequency) · [`contact_points`](#contact_points) · [`contact_reveals`](#contact_reveals) · [`contact_send_lanes`](#contact_send_lanes) · [`conversation_messages`](#conversation_messages) · [`conversations`](#conversations) · [`demand_signals`](#demand_signals) · [`demand_state`](#demand_state) · [`demand_themes`](#demand_themes) · [`discovery_queries`](#discovery_queries) · [`discovery_results`](#discovery_results) · [`discovery_runs`](#discovery_runs) · [`enrichment_records`](#enrichment_records) · [`enrollments`](#enrollments) · [`events`](#events) · [`evidence`](#evidence) · [`evidence_citations`](#evidence_citations) · [`exchange_categories`](#exchange_categories) · [`exchange_intake_sessions`](#exchange_intake_sessions) · [`exchange_intros`](#exchange_intros) · [`exchange_matches`](#exchange_matches) · [`exchange_messages`](#exchange_messages) · [`exchange_needs`](#exchange_needs) · [`exchange_notifications`](#exchange_notifications) · [`exchange_offering_evidence`](#exchange_offering_evidence) · [`exchange_offerings`](#exchange_offerings) · [`exchange_outcomes`](#exchange_outcomes) · [`exchange_policy`](#exchange_policy) · [`exchange_provider_profiles`](#exchange_provider_profiles) · [`exchange_reports`](#exchange_reports) · [`exchange_reveal_log`](#exchange_reveal_log) · [`exchange_suspensions`](#exchange_suspensions) · [`experiment_exposures`](#experiment_exposures) · [`external_ids`](#external_ids) · [`hubspot_connections`](#hubspot_connections) · [`human_overrides`](#human_overrides) · [`icp_versions`](#icp_versions) · [`icps`](#icps) · [`invitations`](#invitations) · [`job_executions`](#job_executions) · [`join_requests`](#join_requests) · [`kn_aliases`](#kn_aliases) · [`kn_attributes`](#kn_attributes) · [`kn_channels`](#kn_channels) · [`kn_contributions`](#kn_contributions) · [`kn_documents`](#kn_documents) · [`kn_entities`](#kn_entities) · [`kn_entity_versions`](#kn_entity_versions) · [`kn_facts`](#kn_facts) · [`kn_identifiers`](#kn_identifiers) · [`kn_ingest_jobs`](#kn_ingest_jobs) · [`kn_search`](#kn_search) · [`kn_sources`](#kn_sources) · [`kn_tombstones`](#kn_tombstones) · [`learning_experiments`](#learning_experiments) · [`learning_findings`](#learning_findings) · [`learning_runs`](#learning_runs) · [`list_members`](#list_members) · [`lists`](#lists) · [`mailboxes`](#mailboxes) · [`memberships`](#memberships) · [`memories`](#memories) · [`memory_evidence`](#memory_evidence) · [`merge_candidates`](#merge_candidates) · [`message_events`](#message_events) · [`message_unsubscribe_tokens`](#message_unsubscribe_tokens) · [`messages`](#messages) · [`notification_preferences`](#notification_preferences) · [`notifications`](#notifications) · [`opportunities`](#opportunities) · [`opportunity_scores`](#opportunity_scores) · [`organizations`](#organizations) · [`outbound_deliveries`](#outbound_deliveries) · [`outbound_endpoints`](#outbound_endpoints) · [`outcomes`](#outcomes) · [`people`](#people) · [`people_kept_apart`](#people_kept_apart) · [`person_merges`](#person_merges) · [`personas`](#personas) · [`plans`](#plans) · [`platform_pauses`](#platform_pauses) · [`preference_signals`](#preference_signals) · [`preference_state`](#preference_state) · [`products`](#products) · [`profiles`](#profiles) · [`project_members`](#project_members) · [`projects`](#projects) · [`provider_accounts`](#provider_accounts) · [`provider_breakers`](#provider_breakers) · [`provider_cache`](#provider_cache) · [`provider_calls`](#provider_calls) · [`public_research`](#public_research) · [`public_research_attempts`](#public_research_attempts) · [`rate_limits`](#rate_limits) · [`saved_views`](#saved_views) · [`score_health`](#score_health) · [`score_recompute_requests`](#score_recompute_requests) · [`scoring_rules`](#scoring_rules) · [`sequence_steps`](#sequence_steps) · [`sequences`](#sequences) · [`site_reads`](#site_reads) · [`source_documents`](#source_documents) · [`source_events`](#source_events) · [`sources`](#sources) · [`subscriptions`](#subscriptions) · [`suppressions`](#suppressions) · [`threads`](#threads) · [`usage_counters`](#usage_counters) · [`user_questions`](#user_questions)

---

## activities

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | null |  |
| `company_id` | uuid | null |  |
| `person_id` | uuid | null |  |
| `kind` | text | NOT NULL |  |
| `channel` | text | NOT NULL |  |
| `direction` | text | NOT NULL |  |
| `actor_type` | text | NOT NULL |  |
| `actor_id` | uuid | null |  |
| `occurred_at` | timestamp with time zone | NOT NULL |  |
| `summary` | text | NOT NULL |  |
| `body` | text | null |  |
| `ref_type` | text | null |  |
| `ref_id` | uuid | null |  |
| `payload` | jsonb | NOT NULL | `'{}'::jsonb` |
| `origin` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `product_feedback` | boolean | NOT NULL | `false` |

**Constraints**

- CHECK `activities_actor_type_check`: `CHECK ((actor_type = ANY (ARRAY['user'::text, 'system'::text, 'contact'::text])))`
- CHECK `activities_body_check`: `CHECK (((body IS NULL) OR (length(body) <= 10000)))`
- CHECK `activities_body_is_manual`: `CHECK (((body IS NULL) OR (origin = 'manual'::text)))`
- CHECK `activities_channel_check`: `CHECK ((channel = ANY (ARRAY['email'::text, 'linkedin'::text, 'phone'::text, 'meeting'::text, 'chat'::text, 'other'::text, 'system'::text])))`
- CHECK `activities_direction_check`: `CHECK ((direction = ANY (ARRAY['outbound'::text, 'inbound'::text, 'internal'::text])))`
- CHECK `activities_has_subject`: `CHECK (((opportunity_id IS NOT NULL) OR (company_id IS NOT NULL)))`
- CHECK `activities_kind_check`: `CHECK ((kind = ANY (ARRAY['discovered'::text, 'email_sent'::text, 'email_received'::text, 'email_bounced'::text, 'email_complained'::text, 'email_unsubscribed'::text, 'draft_rejected'::text, 'stage_changed'::text, 'priority_changed'::text, 'owner_changed'::text, 'override_recorded'::text, 'outcome_recorded'::text, 'note'::text, 'call'::text, 'meeting'::text, 'message'::text, 'connection_request'::text])))`
- CHECK `activities_manual_shape`: `CHECK (((origin <> 'manual'::text) OR ((actor_id IS NOT NULL) AND (actor_type = 'user'::text) AND (kind = ANY (ARRAY['note'::text, 'call'::text, 'meeting'::text, 'message'::text, 'connection_request'::text])))))`
- CHECK `activities_origin_check`: `CHECK ((origin = ANY (ARRAY['trigger'::text, 'manual'::text, 'backfill'::text])))`
- CHECK `activities_ref_pair`: `CHECK (((ref_type IS NULL) = (ref_id IS NULL)))`
- CHECK `activities_ref_type_check`: `CHECK (((ref_type IS NULL) OR (ref_type = ANY (ARRAY['opportunity'::text, 'message'::text, 'message_event'::text, 'outcome'::text, 'human_override'::text]))))`
- CHECK `activities_summary_check`: `CHECK (((length(summary) >= 1) AND (length(summary) <= 500)))`
- FK `activities_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `activities_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `activities_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE`
- FK `activities_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `activities_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE SET NULL`
- PK `activities_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `activities_company_fk_idx`: `activities USING btree (company_id)`
- `activities_company_idx`: `activities USING btree (org_id, company_id, occurred_at DESC) WHERE (deleted_at IS NULL)`
- `activities_kind_idx`: `activities USING btree (org_id, kind, occurred_at DESC) WHERE (deleted_at IS NULL)`
- `activities_opportunity_fk_idx`: `activities USING btree (opportunity_id)`
- `activities_opportunity_idx`: `activities USING btree (org_id, opportunity_id, occurred_at DESC) WHERE (deleted_at IS NULL)`
- `activities_person_idx`: `activities USING btree (org_id, person_id) WHERE (person_id IS NOT NULL)`
- `activities_projection_key`: `UNIQUE activities USING btree (org_id, ref_type, ref_id, kind) WHERE (ref_id IS NOT NULL)`

**Policies**

- `activities_insert_manual`: INSERT WITH CHECK `(has_org_role(org_id, 'member'::org_role) AND (origin = 'manual'::text) AND (actor_id = auth.uid()))`
- `activities_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = activities.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = activities.opportunity_id))))`
- `activities_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `activities_update_manual`: UPDATE USING `((origin = 'manual'::text) AND has_org_role(org_id, 'member'::org_role) AND ((actor_id = auth.uid()) OR has_org_role(org_id, 'admin'::org_role)))` WITH CHECK `((origin = 'manual'::text) AND has_org_role(org_id, 'member'::org_role) AND ((actor_id = auth.uid()) OR has_org_role(org_id, 'admin'::org_role)))`

**Triggers**

- `activities_demand`
- `activities_demand_erasure`
- `activities_guard_authorship`
- `activities_same_org`
- `activities_touch`

## agent_auth_codes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `code_hash` | text | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `client_hash` | text | NOT NULL |  |
| `client_name` | text | NOT NULL |  |
| `redirect_hash` | text | NOT NULL |  |
| `redirect_host` | text | NOT NULL |  |
| `scopes` | text[] | NOT NULL |  |
| `aal` | text | NOT NULL |  |
| `code_challenge` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `expires_at` | timestamp with time zone | NOT NULL |  |
| `used_at` | timestamp with time zone | null |  |
| `grant_id` | uuid | null |  |

**Constraints**

- FK `agent_auth_codes_grant_id_fkey`: `FOREIGN KEY (grant_id) REFERENCES agent_grants(id) ON DELETE CASCADE`
- FK `agent_auth_codes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `agent_auth_codes_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `agent_auth_codes_pkey`: `PRIMARY KEY (code_hash)`

**Indexes**

- `agent_auth_codes_grant_idx`: `agent_auth_codes USING btree (grant_id)`
- `agent_auth_codes_org_idx`: `agent_auth_codes USING btree (org_id)`
- `agent_auth_codes_user_idx`: `agent_auth_codes USING btree (user_id)`

**Policies**

- `agent_auth_codes_nobody`: ALL USING `false` WITH CHECK `false`

## agent_grants

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `client_hash` | text | NOT NULL |  |
| `client_name` | text | NOT NULL |  |
| `redirect_host` | text | NOT NULL |  |
| `scopes` | text[] | NOT NULL |  |
| `aal` | text | NOT NULL | `'aal1'::text` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `expires_at` | timestamp with time zone | NOT NULL |  |
| `last_used_at` | timestamp with time zone | null |  |
| `revoked_at` | timestamp with time zone | null |  |
| `revoked_reason` | text | null |  |

**Constraints**

- CHECK `agent_grants_aal_check`: `CHECK ((aal = ANY (ARRAY['aal1'::text, 'aal2'::text])))`
- CHECK `agent_grants_client_name_check`: `CHECK (((char_length(client_name) >= 1) AND (char_length(client_name) <= 80)))`
- CHECK `agent_grants_redirect_host_check`: `CHECK (((char_length(redirect_host) >= 1) AND (char_length(redirect_host) <= 255)))`
- CHECK `agent_grants_revoked_reason_check`: `CHECK (((revoked_reason IS NULL) OR (revoked_reason = ANY (ARRAY['person'::text, 'admin'::text, 'switched_off'::text, 'left_workspace'::text, 'token_reused'::text, 'client'::text]))))`
- CHECK `agent_grants_scopes_check`: `CHECK (((scopes <@ ARRAY['read'::text, 'write'::text]) AND ('read'::text = ANY (scopes))))`
- FK `agent_grants_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `agent_grants_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `agent_grants_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `agent_grants_org_idx`: `agent_grants USING btree (org_id, created_at DESC)`
- `agent_grants_user_idx`: `agent_grants USING btree (user_id)`

**Policies**

- `agent_grants_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((user_id = auth.uid()) OR has_org_role(org_id, 'admin'::org_role)))`

## agent_requests

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `grant_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `tool` | text | NOT NULL |  |
| `outcome` | text | NOT NULL |  |
| `target_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `agent_requests_outcome_check`: `CHECK ((outcome = ANY (ARRAY['ok'::text, 'refused'::text, 'limited'::text, 'invalid'::text, 'not_found'::text, 'failed'::text])))`
- CHECK `agent_requests_tool_check`: `CHECK (((char_length(tool) >= 1) AND (char_length(tool) <= 60)))`
- FK `agent_requests_grant_id_fkey`: `FOREIGN KEY (grant_id) REFERENCES agent_grants(id) ON DELETE CASCADE`
- FK `agent_requests_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `agent_requests_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `agent_requests_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `agent_requests_grant_idx`: `agent_requests USING btree (grant_id, created_at DESC)`
- `agent_requests_org_idx`: `agent_requests USING btree (org_id, created_at DESC)`
- `agent_requests_user_idx`: `agent_requests USING btree (user_id)`

**Policies**

- `agent_requests_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((user_id = auth.uid()) OR has_org_role(org_id, 'admin'::org_role)))`

## agent_settings

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `enabled` | boolean | NOT NULL | `false` |
| `allow_writes` | boolean | NOT NULL | `true` |
| `updated_by` | uuid | null |  |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `agent_settings_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `agent_settings_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `agent_settings_pkey`: `PRIMARY KEY (org_id)`

**Indexes**

- `agent_settings_updated_by_idx`: `agent_settings USING btree (updated_by)`

**Policies**

- `agent_settings_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## agent_tokens

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `grant_id` | uuid | NOT NULL |  |
| `access_hash` | text | NOT NULL |  |
| `refresh_hash` | text | NOT NULL |  |
| `access_expires_at` | timestamp with time zone | NOT NULL |  |
| `refresh_expires_at` | timestamp with time zone | NOT NULL |  |
| `rotated_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `agent_tokens_grant_id_fkey`: `FOREIGN KEY (grant_id) REFERENCES agent_grants(id) ON DELETE CASCADE`
- PK `agent_tokens_pkey`: `PRIMARY KEY (id)`
- UNIQUE `agent_tokens_access_hash_key`: `UNIQUE (access_hash)`
- UNIQUE `agent_tokens_refresh_hash_key`: `UNIQUE (refresh_hash)`

**Indexes**

- `agent_tokens_grant_idx`: `agent_tokens USING btree (grant_id)`

**Policies**

- `agent_tokens_nobody`: ALL USING `false` WITH CHECK `false`

## ai_decisions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `run_id` | uuid | null |  |
| `decision_type` | text | NOT NULL |  |
| `output` | jsonb | NOT NULL |  |
| `confidence` | confidence | null |  |
| `human_override` | jsonb | null |  |
| `overridden_by` | uuid | null |  |
| `overridden_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `quality_rating` | text | null |  |
| `quality_note` | text | null |  |
| `rated_by` | uuid | null |  |
| `rated_at` | timestamp with time zone | null |  |
| `entity_type` | text | null |  |
| `entity_id` | uuid | null |  |

**Constraints**

- CHECK `ai_decisions_quality_rating_check`: `CHECK ((quality_rating = ANY (ARRAY['excellent'::text, 'good'::text, 'average'::text, 'poor'::text])))`
- FK `ai_decisions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `ai_decisions_overridden_by_fkey`: `FOREIGN KEY (overridden_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `ai_decisions_rated_by_fkey`: `FOREIGN KEY (rated_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `ai_decisions_run_id_fkey`: `FOREIGN KEY (run_id) REFERENCES ai_runs(id) ON DELETE SET NULL`
- PK `ai_decisions_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `ai_decisions_entity_idx`: `ai_decisions USING btree (org_id, entity_type, entity_id, created_at DESC)`
- `ai_decisions_rated_idx`: `ai_decisions USING btree (org_id, decision_type, rated_at DESC) WHERE (quality_rating IS NOT NULL)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `ai_decisions_same_org`
- `ai_decisions_touch`

## ai_memory_settings

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | null |  |
| `policy` | jsonb | NOT NULL | `'{}'::jsonb` |
| `updated_by` | uuid | null |  |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `ai_memory_settings_policy_shape`: `CHECK (((jsonb_typeof(policy) = 'object'::text) AND (pg_column_size(policy) <= 2048)))`
- FK `ai_memory_settings_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `ai_memory_settings_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `ai_memory_settings_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `ai_memory_settings_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `ai_memory_settings_one_per_scope`: `UNIQUE ai_memory_settings USING btree (org_id, COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid))`
- `ai_memory_settings_updated_by_fk_idx`: `ai_memory_settings USING btree (updated_by) WHERE (updated_by IS NOT NULL)`
- `ai_memory_settings_user_fk_idx`: `ai_memory_settings USING btree (user_id) WHERE (user_id IS NOT NULL)`

**Policies**

- `ai_memory_settings_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((user_id IS NULL) OR (user_id = auth.uid())))`
- `ai_memory_settings_write_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `ai_memory_settings_write_workspace`: ALL USING `((user_id IS NULL) AND has_org_role(org_id, 'admin'::org_role))` WITH CHECK `((user_id IS NULL) AND has_org_role(org_id, 'admin'::org_role))`

## ai_runs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `task` | text | NOT NULL |  |
| `model` | text | NOT NULL |  |
| `prompt_version` | text | NOT NULL |  |
| `input_hash` | text | null |  |
| `input_tokens` | integer | NOT NULL | `0` |
| `output_tokens` | integer | NOT NULL | `0` |
| `cache_read_tokens` | integer | NOT NULL | `0` |
| `cost_cents` | numeric | NOT NULL | `0` |
| `latency_ms` | integer | null |  |
| `status` | text | NOT NULL | `'started'::text` |
| `error` | text | null |  |
| `entity_type` | text | null |  |
| `entity_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `applied_memory_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `memory_mode` | text | null |  |
| `project_id` | uuid | null |  |

**Constraints**

- CHECK `ai_runs_memory_mode_known`: `CHECK (((memory_mode IS NULL) OR (memory_mode = ANY (ARRAY['workspace'::text, 'project'::text, 'product'::text, 'conversation'::text, 'off'::text]))))`
- CHECK `ai_runs_status_check`: `CHECK ((status = ANY (ARRAY['started'::text, 'succeeded'::text, 'failed'::text])))`
- FK `ai_runs_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `ai_runs_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL`
- PK `ai_runs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `ai_runs_cost_idx`: `ai_runs USING btree (org_id, task, created_at DESC)`
- `ai_runs_dedupe_idx`: `ai_runs USING btree (org_id, task, input_hash)`
- `ai_runs_project_idx`: `ai_runs USING btree (project_id) WHERE (project_id IS NOT NULL)`

**Policies**

- `ai_runs_project_access`: ALL USING `((project_id IS NULL) OR (project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids)))` WITH CHECK `((project_id IS NULL) OR (project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids)))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `ai_runs_same_org`
- `ai_runs_touch`

## assistant_instructions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | null |  |
| `body` | text | NOT NULL |  |
| `updated_by` | uuid | null |  |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `assistant_instructions_body_check`: `CHECK (((length(btrim(body)) >= 1) AND (length(btrim(body)) <= 2000)))`
- FK `assistant_instructions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `assistant_instructions_updated_by_fkey`: `FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `assistant_instructions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `assistant_instructions_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `assistant_instructions_one_per_scope`: `UNIQUE assistant_instructions USING btree (org_id, COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid))`
- `assistant_instructions_updated_by_fk_idx`: `assistant_instructions USING btree (updated_by) WHERE (updated_by IS NOT NULL)`
- `assistant_instructions_user_fk_idx`: `assistant_instructions USING btree (user_id) WHERE (user_id IS NOT NULL)`

**Policies**

- `assistant_instructions_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((user_id IS NULL) OR (user_id = auth.uid())))`
- `assistant_instructions_write_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `assistant_instructions_write_workspace`: ALL USING `((user_id IS NULL) AND has_org_role(org_id, 'admin'::org_role))` WITH CHECK `((user_id IS NULL) AND has_org_role(org_id, 'admin'::org_role))`

## assistant_runs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `conversation_id` | uuid | null |  |
| `tool` | text | NOT NULL |  |
| `input` | jsonb | NOT NULL | `'{}'::jsonb` |
| `estimate` | jsonb | NOT NULL | `'{}'::jsonb` |
| `cap` | integer | null |  |
| `status` | text | NOT NULL | `'proposed'::text` |
| `approved_by` | uuid | null |  |
| `approved_at` | timestamp with time zone | null |  |
| `result_ref` | text | null |  |
| `error` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `assistant_runs_cap_check`: `CHECK (((cap IS NULL) OR (cap >= 0)))`
- CHECK `assistant_runs_check`: `CHECK ((((status = ANY (ARRAY['approved'::text, 'running'::text, 'done'::text])) = (approved_at IS NOT NULL)) OR (status = ANY (ARRAY['failed'::text, 'cancelled'::text]))))`
- CHECK `assistant_runs_estimate_check`: `CHECK ((jsonb_typeof(estimate) = 'object'::text))`
- CHECK `assistant_runs_input_check`: `CHECK (((jsonb_typeof(input) = 'object'::text) AND (pg_column_size(input) <= 8192)))`
- CHECK `assistant_runs_status_check`: `CHECK ((status = ANY (ARRAY['proposed'::text, 'approved'::text, 'declined'::text, 'running'::text, 'done'::text, 'failed'::text, 'cancelled'::text])))`
- CHECK `assistant_runs_tool_check`: `CHECK (((length(tool) >= 1) AND (length(tool) <= 64)))`
- FK `assistant_runs_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `assistant_runs_conversation_id_fkey`: `FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL`
- FK `assistant_runs_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `assistant_runs_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `assistant_runs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `assistant_runs_approved_by_fk_idx`: `assistant_runs USING btree (approved_by) WHERE (approved_by IS NOT NULL)`
- `assistant_runs_conversation_idx`: `assistant_runs USING btree (conversation_id) WHERE (conversation_id IS NOT NULL)`
- `assistant_runs_owner_idx`: `assistant_runs USING btree (org_id, user_id, created_at DESC)`
- `assistant_runs_user_fk_idx`: `assistant_runs USING btree (user_id)`

**Policies**

- `assistant_runs_conversation_id_project`: ALL USING `((conversation_id IS NULL) OR (EXISTS ( SELECT 1    FROM conversations p   WHERE (p.id = assistant_runs.conversation_id))))` WITH CHECK `((conversation_id IS NULL) OR (EXISTS ( SELECT 1    FROM conversations p   WHERE (p.id = assistant_runs.conversation_id))))`
- `assistant_runs_own_insert`: INSERT WITH CHECK `((user_id = auth.uid()) AND has_org_role(org_id, 'member'::org_role))`
- `assistant_runs_own_read`: SELECT USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `assistant_runs_own_update`: UPDATE USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`

**Triggers**

- `assistant_runs_same_org`

## attention_snoozes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `item_key` | text | NOT NULL |  |
| `snoozed_until` | timestamp with time zone | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `attention_snoozes_item_key_check`: `CHECK (((length(item_key) >= 3) AND (length(item_key) <= 200)))`
- FK `attention_snoozes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `attention_snoozes_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `attention_snoozes_pkey`: `PRIMARY KEY (org_id, user_id, item_key)`

**Policies**

- `snoozes_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND has_org_role(org_id, 'viewer'::org_role))`

## audit_logs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `actor_id` | uuid | null |  |
| `action` | text | NOT NULL |  |
| `target_type` | text | null |  |
| `target_id` | uuid | null |  |
| `meta` | jsonb | NOT NULL | `'{}'::jsonb` |
| `ip` | inet | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `audit_logs_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `audit_logs_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `audit_logs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `audit_logs_org_idx`: `audit_logs USING btree (org_id, created_at DESC)`

**Policies**

- `audit_read`: SELECT USING `has_org_role(org_id, 'admin'::org_role)`

## campaigns

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `product_id` | uuid | null |  |
| `status` | text | NOT NULL | `'draft'::text` |
| `autonomy_level` | integer | NOT NULL | `0` |
| `schedule` | jsonb | NOT NULL | `'{}'::jsonb` |
| `sending_config` | jsonb | NOT NULL | `'{}'::jsonb` |
| `started_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `campaigns_autonomy_level_check`: `CHECK (((autonomy_level >= 0) AND (autonomy_level <= 5)))`
- CHECK `campaigns_status_check`: `CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text, 'archived'::text])))`
- FK `campaigns_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE SET NULL`
- FK `campaigns_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `campaigns_product_id_fkey`: `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL`
- FK `campaigns_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `campaigns_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `campaigns_project_idx`: `campaigns USING btree (project_id)`

**Policies**

- `campaigns_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `campaigns_fill_project`
- `campaigns_same_org`
- `campaigns_touch`

## companies

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `canonical_domain` | text | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `website` | text | null |  |
| `industry` | text | null |  |
| `employee_count` | integer | null |  |
| `revenue_band` | text | null |  |
| `country` | text | null |  |
| `region` | text | null |  |
| `business_model` | text | null |  |
| `description` | text | null |  |
| `tech_stack` | text[] | NOT NULL | `'{}'::text[]` |
| `funding` | jsonb | NOT NULL | `'{}'::jsonb` |
| `leadership` | jsonb | NOT NULL | `'[]'::jsonb` |
| `last_researched_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `discovered_via` | text | NOT NULL | `'manual'::text` |
| `parent_company_id` | uuid | null |  |
| `relationship_kind` | text | null |  |
| `merged_into_id` | uuid | null |  |
| `discovery_run_id` | uuid | null |  |
| `last_signal_checked_at` | timestamp with time zone | null |  |
| `last_enriched_at` | timestamp with time zone | null |  |
| `research_requested_at` | timestamp with time zone | null |  |
| `research_asked_at` | timestamp with time zone | null |  |
| `origin` | text | NOT NULL | `'engine'::text` |
| `enrich_requested_at` | timestamp with time zone | null |  |
| `resolve_checked_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `companies_not_own_merge_target`: `CHECK (((merged_into_id IS NULL) OR (merged_into_id <> id)))`
- CHECK `companies_not_own_parent`: `CHECK (((parent_company_id IS NULL) OR (parent_company_id <> id)))`
- CHECK `companies_origin_check`: `CHECK ((origin = ANY (ARRAY['engine'::text, 'import'::text, 'exchange'::text])))`
- CHECK `companies_relationship_kind_check`: `CHECK (((relationship_kind IS NULL) OR (relationship_kind = ANY (ARRAY['subsidiary'::text, 'division'::text, 'brand'::text, 'acquired'::text]))))`
- FK `companies_discovery_run_id_fkey`: `FOREIGN KEY (discovery_run_id) REFERENCES discovery_runs(id) ON DELETE SET NULL`
- FK `companies_merged_into_id_fkey`: `FOREIGN KEY (merged_into_id) REFERENCES companies(id) ON DELETE SET NULL`
- FK `companies_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `companies_parent_company_id_fkey`: `FOREIGN KEY (parent_company_id) REFERENCES companies(id) ON DELETE SET NULL`
- PK `companies_pkey`: `PRIMARY KEY (id)`
- UNIQUE `companies_org_id_canonical_domain_key`: `UNIQUE (org_id, canonical_domain)`

**Indexes**

- `companies_discovery_run_idx`: `companies USING btree (org_id, discovery_run_id) WHERE (discovery_run_id IS NOT NULL)`
- `companies_exchange_origin_idx`: `companies USING btree (org_id) WHERE (origin = 'exchange'::text)`
- `companies_parent_idx`: `companies USING btree (org_id, parent_company_id) WHERE (parent_company_id IS NOT NULL)`
- `companies_research_asked_idx`: `companies USING btree (research_asked_at) WHERE ((research_asked_at IS NOT NULL) AND (deleted_at IS NULL))`
- `companies_resolve_due_idx`: `companies USING btree (created_at) WHERE ((resolve_checked_at IS NULL) AND (deleted_at IS NULL) AND (merged_into_id IS NULL))`
- `companies_signal_stale_idx`: `companies USING btree (last_signal_checked_at) WHERE (deleted_at IS NULL)`
- `companies_unresearched_idx`: `companies USING btree (research_requested_at NULLS FIRST) WHERE ((last_researched_at IS NULL) AND (deleted_at IS NULL))`

**Policies**

- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `companies_became_exchange`
- `companies_enqueue_followups`
- `companies_firewall`
- `companies_origin_permanent`
- `companies_propagate_removal`
- `companies_same_org`
- `companies_touch`

## company_competitor_signals

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | NOT NULL |  |
| `competitor_id` | uuid | NOT NULL |  |
| `relationship` | text | NOT NULL |  |
| `claim_kind` | claim_kind | NOT NULL | `'inference'::claim_kind` |
| `confidence` | confidence | NOT NULL | `'low'::confidence` |
| `evidence_id` | uuid | null |  |
| `observed_at` | timestamp with time zone | null |  |
| `detected_by` | text | NOT NULL | `'system'::text` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `company_competitor_signals_relationship_check`: `CHECK ((relationship = ANY (ARRAY['uses'::text, 'evaluating'::text, 'mentions'::text, 'former'::text, 'partner'::text])))`
- FK `company_competitor_signals_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `company_competitor_signals_competitor_id_fkey`: `FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE`
- FK `company_competitor_signals_evidence_id_fkey`: `FOREIGN KEY (evidence_id) REFERENCES evidence(id) ON DELETE SET NULL`
- FK `company_competitor_signals_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `company_competitor_signals_pkey`: `PRIMARY KEY (id)`
- UNIQUE `company_competitor_signals_org_id_company_id_competitor_id__key`: `UNIQUE (org_id, company_id, competitor_id, relationship)`

**Indexes**

- `company_competitor_signals_company_idx`: `company_competitor_signals USING btree (org_id, company_id)`
- `company_competitor_signals_competitor_idx`: `company_competitor_signals USING btree (org_id, competitor_id, observed_at DESC)`

**Policies**

- `company_competitor_signals_competitor_id_project`: ALL USING `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = company_competitor_signals.competitor_id))))` WITH CHECK `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = company_competitor_signals.competitor_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `company_competitor_signals_same_org`
- `company_competitor_signals_touch`

## company_domains

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | NOT NULL |  |
| `domain` | text | NOT NULL |  |
| `kind` | text | NOT NULL | `'alternate'::text` |
| `evidence_id` | uuid | null |  |
| `asserted_by` | text | NOT NULL | `'system'::text` |
| `confidence` | confidence | NOT NULL | `'medium'::confidence` |
| `verified_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `company_domains_domain_check`: `CHECK (((domain = lower(domain)) AND (domain !~ '[/\s]'::text) AND (domain !~~ '%:%'::text) AND (domain ~~ '%.%'::text)))`
- CHECK `company_domains_kind_check`: `CHECK ((kind = ANY (ARRAY['primary'::text, 'alternate'::text, 'redirect'::text, 'former'::text, 'acquired'::text])))`
- FK `company_domains_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `company_domains_evidence_id_fkey`: `FOREIGN KEY (evidence_id) REFERENCES evidence(id) ON DELETE SET NULL`
- FK `company_domains_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `company_domains_pkey`: `PRIMARY KEY (id)`
- UNIQUE `company_domains_org_id_domain_key`: `UNIQUE (org_id, domain)`

**Indexes**

- `company_domains_company_idx`: `company_domains USING btree (org_id, company_id)`
- `company_domains_one_primary`: `UNIQUE company_domains USING btree (org_id, company_id) WHERE (kind = 'primary'::text)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `company_domains_same_org`
- `company_domains_touch`

## company_merges

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `winner_id` | uuid | NOT NULL |  |
| `loser_id` | uuid | null |  |
| `moved` | jsonb | NOT NULL | `'{}'::jsonb` |
| `reason` | text | NOT NULL |  |
| `method` | text | NOT NULL | `'manual'::text` |
| `confidence` | confidence | NOT NULL | `'high'::confidence` |
| `merged_by` | uuid | null |  |
| `merged_at` | timestamp with time zone | NOT NULL | `now()` |
| `reverted_at` | timestamp with time zone | null |  |
| `reverted_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `company_merges_method_check`: `CHECK ((method = ANY (ARRAY['manual'::text, 'auto'::text])))`
- FK `company_merges_loser_id_fkey`: `FOREIGN KEY (loser_id) REFERENCES companies(id) ON DELETE SET NULL`
- FK `company_merges_merged_by_fkey`: `FOREIGN KEY (merged_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `company_merges_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `company_merges_reverted_by_fkey`: `FOREIGN KEY (reverted_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `company_merges_winner_id_fkey`: `FOREIGN KEY (winner_id) REFERENCES companies(id) ON DELETE CASCADE`
- PK `company_merges_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `company_merges_loser_idx`: `company_merges USING btree (org_id, loser_id)`
- `company_merges_org_idx`: `company_merges USING btree (org_id, merged_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `company_merges_same_org`

## company_problems

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | NOT NULL |  |
| `problem` | text | NOT NULL |  |
| `severity` | integer | null |  |
| `evidence_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `company_problems_severity_check`: `CHECK (((severity >= 0) AND (severity <= 100)))`
- FK `company_problems_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `company_problems_evidence_id_fkey`: `FOREIGN KEY (evidence_id) REFERENCES evidence(id) ON DELETE SET NULL`
- FK `company_problems_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `company_problems_pkey`: `PRIMARY KEY (id)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `company_problems_same_org`
- `company_problems_touch`

## company_triggers

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | NOT NULL |  |
| `trigger_type` | text | NOT NULL |  |
| `event_date` | timestamp with time zone | NOT NULL |  |
| `strength` | integer | null |  |
| `evidence_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `company_triggers_strength_check`: `CHECK (((strength >= 0) AND (strength <= 100)))`
- FK `company_triggers_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `company_triggers_evidence_id_fkey`: `FOREIGN KEY (evidence_id) REFERENCES evidence(id) ON DELETE SET NULL`
- FK `company_triggers_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `company_triggers_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `company_triggers_company_fk_idx`: `company_triggers USING btree (company_id)`
- `company_triggers_recent_idx`: `company_triggers USING btree (org_id, company_id, event_date DESC) WHERE (deleted_at IS NULL)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `company_triggers_same_org`
- `company_triggers_touch`

## competitor_evidence

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `competitor_id` | uuid | NOT NULL |  |
| `evidence_id` | uuid | NOT NULL |  |
| `field` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `competitor_evidence_competitor_id_fkey`: `FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE`
- FK `competitor_evidence_evidence_id_fkey`: `FOREIGN KEY (evidence_id) REFERENCES evidence(id) ON DELETE CASCADE`
- FK `competitor_evidence_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `competitor_evidence_pkey`: `PRIMARY KEY (id)`
- UNIQUE `competitor_evidence_org_id_competitor_id_evidence_id_field_key`: `UNIQUE (org_id, competitor_id, evidence_id, field)`

**Indexes**

- `competitor_evidence_competitor_idx`: `competitor_evidence USING btree (org_id, competitor_id, created_at DESC)`

**Policies**

- `competitor_evidence_competitor_id_project`: ALL USING `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = competitor_evidence.competitor_id))))` WITH CHECK `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = competitor_evidence.competitor_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `competitor_evidence_same_org`

## competitor_profiles

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `competitor_id` | uuid | NOT NULL |  |
| `positioning` | text | null |  |
| `value_prop` | text | null |  |
| `target_markets` | text[] | NOT NULL | `'{}'::text[]` |
| `products` | jsonb | NOT NULL | `'[]'::jsonb` |
| `differentiators` | jsonb | NOT NULL | `'[]'::jsonb` |
| `pricing_model` | text | null |  |
| `pricing_detail` | text | null |  |
| `customer_examples` | jsonb | NOT NULL | `'[]'::jsonb` |
| `strengths` | jsonb | NOT NULL | `'[]'::jsonb` |
| `weaknesses` | jsonb | NOT NULL | `'[]'::jsonb` |
| `claims` | jsonb | NOT NULL | `'{}'::jsonb` |
| `icp_overlap` | jsonb | NOT NULL | `'[]'::jsonb` |
| `ai_run_id` | uuid | null |  |
| `researched_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `competitor_profiles_ai_run_id_fkey`: `FOREIGN KEY (ai_run_id) REFERENCES ai_runs(id) ON DELETE SET NULL`
- FK `competitor_profiles_competitor_id_fkey`: `FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE`
- FK `competitor_profiles_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `competitor_profiles_pkey`: `PRIMARY KEY (id)`
- UNIQUE `competitor_profiles_org_id_competitor_id_key`: `UNIQUE (org_id, competitor_id)`

**Policies**

- `competitor_profiles_competitor_id_project`: ALL USING `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = competitor_profiles.competitor_id))))` WITH CHECK `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = competitor_profiles.competitor_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `competitor_profiles_same_org`
- `competitor_profiles_touch`

## competitors

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | null |  |
| `name` | text | NOT NULL |  |
| `domain` | text | null |  |
| `origin` | text | NOT NULL | `'user'::text` |
| `status` | text | NOT NULL | `'active'::text` |
| `tier` | text | null |  |
| `our_advantage` | text | null |  |
| `their_advantage` | text | null |  |
| `last_researched_at` | timestamp with time zone | null |  |
| `created_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `research_requested_at` | timestamp with time zone | null |  |
| `prospect_customers` | boolean | NOT NULL | `false` |
| `customers_sought_at` | timestamp with time zone | null |  |
| `provenance` | text | NOT NULL | `'researched'::text` |
| `source_ref` | text | null |  |
| `confirmed_by` | uuid | null |  |
| `confirmed_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `competitors_origin_check`: `CHECK ((origin = ANY (ARRAY['user'::text, 'onboarding'::text, 'discovered'::text, 'mention'::text])))`
- CHECK `competitors_provenance_known`: `CHECK ((provenance = ANY (ARRAY['stated'::text, 'researched'::text, 'learned'::text, 'assumed'::text])))`
- CHECK `competitors_status_check`: `CHECK ((status = ANY (ARRAY['proposed'::text, 'active'::text, 'dismissed'::text])))`
- CHECK `competitors_tier_check`: `CHECK (((tier IS NULL) OR (tier = ANY (ARRAY['direct'::text, 'adjacent'::text, 'incumbent'::text, 'diy'::text]))))`
- FK `competitors_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL`
- FK `competitors_confirmed_by_fkey`: `FOREIGN KEY (confirmed_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `competitors_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `competitors_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `competitors_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `competitors_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `competitors_confirmed_by_fk_idx`: `competitors USING btree (confirmed_by) WHERE (confirmed_by IS NOT NULL)`
- `competitors_domain_idx`: `UNIQUE competitors USING btree (org_id, project_id, domain) WHERE ((domain IS NOT NULL) AND (deleted_at IS NULL))`
- `competitors_name_idx`: `UNIQUE competitors USING btree (org_id, project_id, lower(name)) WHERE (deleted_at IS NULL)`
- `competitors_project_idx`: `competitors USING btree (project_id)`
- `competitors_prospect_idx`: `competitors USING btree (org_id) WHERE (prospect_customers AND (deleted_at IS NULL) AND (status = 'active'::text))`
- `competitors_research_requested_idx`: `competitors USING btree (research_requested_at) WHERE ((research_requested_at IS NOT NULL) AND (deleted_at IS NULL))`
- `competitors_status_idx`: `competitors USING btree (org_id, status) WHERE (deleted_at IS NULL)`

**Policies**

- `competitors_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `competitors_fill_project`
- `competitors_same_org`
- `competitors_touch`

## consent_events

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `purpose` | text | NOT NULL |  |
| `user_id` | uuid | null |  |
| `org_id` | uuid | null |  |
| `action` | text | NOT NULL |  |
| `scope` | text | NOT NULL |  |
| `fields` | text[] | NOT NULL | `'{}'::text[]` |
| `purpose_version` | integer | NOT NULL |  |
| `surface` | text | NOT NULL |  |
| `actor_id` | uuid | null |  |
| `at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `consent_events_action_check`: `CHECK ((action = ANY (ARRAY['granted'::text, 'withdrawn'::text, 'changed'::text])))`
- CHECK `consent_events_check`: `CHECK (((user_id IS NULL) <> (org_id IS NULL)))`
- CHECK `consent_events_scope_check`: `CHECK ((scope = ANY (ARRAY['private'::text, 'connections'::text, 'network'::text])))`
- FK `consent_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `consent_events_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `consent_events_purpose_fkey`: `FOREIGN KEY (purpose) REFERENCES consent_purposes(key)`
- FK `consent_events_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `consent_events_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `consent_events_actor_idx`: `consent_events USING btree (actor_id)`
- `consent_events_org_idx`: `consent_events USING btree (org_id, at DESC)`
- `consent_events_purpose_idx`: `consent_events USING btree (purpose)`
- `consent_events_user_idx`: `consent_events USING btree (user_id, at DESC)`

**Policies**

- `consent_events_read`: SELECT USING `((user_id = auth.uid()) OR ((org_id IS NOT NULL) AND has_org_role(org_id, 'admin'::org_role)))`

## consent_grants

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `purpose` | text | NOT NULL |  |
| `user_id` | uuid | null |  |
| `org_id` | uuid | null |  |
| `granted` | boolean | NOT NULL |  |
| `scope` | text | NOT NULL | `'private'::text` |
| `fields` | text[] | NOT NULL | `'{}'::text[]` |
| `purpose_version` | integer | NOT NULL |  |
| `surface` | text | NOT NULL |  |
| `granted_at` | timestamp with time zone | null |  |
| `withdrawn_at` | timestamp with time zone | null |  |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `consent_grants_check`: `CHECK (((user_id IS NULL) <> (org_id IS NULL)))`
- CHECK `consent_grants_check1`: `CHECK ((granted OR ((scope = 'private'::text) AND (cardinality(fields) = 0))))`
- CHECK `consent_grants_check2`: `CHECK ((granted = ((granted_at IS NOT NULL) AND (withdrawn_at IS NULL))))`
- CHECK `consent_grants_scope_check`: `CHECK ((scope = ANY (ARRAY['private'::text, 'connections'::text, 'network'::text])))`
- CHECK `consent_grants_surface_check`: `CHECK ((surface = ANY (ARRAY['onboarding'::text, 'settings'::text, 'profile'::text, 'company'::text, 'import'::text, 'integration'::text, 'invite'::text, 'api'::text])))`
- FK `consent_grants_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `consent_grants_purpose_fkey`: `FOREIGN KEY (purpose) REFERENCES consent_purposes(key)`
- FK `consent_grants_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `consent_grants_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `consent_grants_org_idx`: `consent_grants USING btree (org_id)`
- `consent_grants_org_key`: `UNIQUE consent_grants USING btree (purpose, org_id) WHERE (org_id IS NOT NULL)`
- `consent_grants_person_key`: `UNIQUE consent_grants USING btree (purpose, user_id) WHERE (user_id IS NOT NULL)`
- `consent_grants_user_idx`: `consent_grants USING btree (user_id)`

**Policies**

- `consent_grants_read`: SELECT USING `((user_id = auth.uid()) OR ((org_id IS NOT NULL) AND has_org_role(org_id, 'member'::org_role)))`

## consent_purposes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `key` | text | NOT NULL |  |
| `subject` | text | NOT NULL |  |
| `version` | integer | NOT NULL | `1` |
| `label` | text | NOT NULL |  |
| `description` | text | NOT NULL |  |
| `fields` | text[] | NOT NULL | `'{}'::text[]` |
| `max_scope` | text | NOT NULL |  |
| `requires` | text | null |  |
| `sort` | integer | NOT NULL | `100` |

**Constraints**

- CHECK `consent_purposes_description_check`: `CHECK (((char_length(description) >= 10) AND (char_length(description) <= 600)))`
- CHECK `consent_purposes_key_check`: `CHECK ((key ~ '^[a-z][a-z_]{2,40}$'::text))`
- CHECK `consent_purposes_label_check`: `CHECK (((char_length(label) >= 3) AND (char_length(label) <= 120)))`
- CHECK `consent_purposes_max_scope_check`: `CHECK ((max_scope = ANY (ARRAY['private'::text, 'connections'::text, 'network'::text])))`
- CHECK `consent_purposes_requires_check`: `CHECK (((requires IS NULL) OR (requires = ANY (ARRAY['verified_work_email'::text, 'work_phone'::text, 'held_domain'::text, 'site_crawl_authorized'::text]))))`
- CHECK `consent_purposes_subject_check`: `CHECK ((subject = ANY (ARRAY['person'::text, 'organization'::text])))`
- CHECK `consent_purposes_version_check`: `CHECK ((version >= 1))`
- PK `consent_purposes_pkey`: `PRIMARY KEY (key)`

**Policies**

- `consent_purposes_read`: SELECT USING `true`

## contact_address_codes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `address_id` | uuid | NOT NULL |  |
| `code_hash` | text | null |  |
| `requested_at` | timestamp with time zone | NOT NULL | `now()` |
| `expires_at` | timestamp with time zone | NOT NULL |  |
| `attempts` | integer | NOT NULL | `0` |
| `issued` | integer | NOT NULL | `1` |
| `issued_day` | date | NOT NULL | `CURRENT_DATE` |

**Constraints**

- CHECK `contact_address_codes_code_hash_check`: `CHECK (((code_hash IS NULL) OR (code_hash ~ '^[0-9a-f]{64}$'::text)))`
- FK `contact_address_codes_address_id_fkey`: `FOREIGN KEY (address_id) REFERENCES contact_addresses(id) ON DELETE CASCADE`
- PK `contact_address_codes_pkey`: `PRIMARY KEY (address_id)`

## contact_addresses

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `user_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `value` | text | NOT NULL |  |
| `class` | text | NOT NULL |  |
| `org_id` | uuid | null |  |
| `ownership_verified_at` | timestamp with time zone | null |  |
| `ownership_method` | text | null |  |
| `affiliation_verified_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `contact_addresses_check`: `CHECK ((((kind = 'email'::text) AND (class = ANY (ARRAY['work'::text, 'business_designated'::text, 'personal'::text, 'company_email'::text]))) OR ((kind = 'phone'::text) AND (class = ANY (ARRAY['work_phone'::text, 'company_phone'::text, 'personal_phone'::text])))))`
- CHECK `contact_addresses_check1`: `CHECK (((ownership_verified_at IS NULL) = (ownership_method IS NULL)))`
- CHECK `contact_addresses_check2`: `CHECK (((affiliation_verified_at IS NULL) OR (ownership_verified_at IS NOT NULL)))`
- CHECK `contact_addresses_class_check`: `CHECK ((class = ANY (ARRAY['work'::text, 'business_designated'::text, 'personal'::text, 'company_email'::text, 'work_phone'::text, 'company_phone'::text, 'personal_phone'::text])))`
- CHECK `contact_addresses_kind_check`: `CHECK ((kind = ANY (ARRAY['email'::text, 'phone'::text])))`
- CHECK `contact_addresses_ownership_method_check`: `CHECK ((ownership_method = ANY (ARRAY['sign_in'::text, 'code'::text])))`
- CHECK `contact_addresses_value_check`: `CHECK (((char_length(value) >= 5) AND (char_length(value) <= 320)))`
- FK `contact_addresses_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE SET NULL`
- FK `contact_addresses_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `contact_addresses_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `contact_addresses_lookup_idx`: `contact_addresses USING btree (lower(value)) WHERE (kind = 'email'::text)`
- `contact_addresses_org_idx`: `contact_addresses USING btree (org_id)`
- `contact_addresses_value_key`: `UNIQUE contact_addresses USING btree (user_id, kind, lower(value))`

**Policies**

- `contact_addresses_own`: SELECT USING `(user_id = auth.uid())`

## contact_fit_scores

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `person_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `icp_version_id` | uuid | null |  |
| `persona_id` | uuid | null |  |
| `score` | integer | NOT NULL |  |
| `base_score` | integer | null |  |
| `dimensions` | jsonb | NOT NULL | `'{}'::jsonb` |
| `rule_trace` | jsonb | NOT NULL | `'[]'::jsonb` |
| `confidence` | confidence | NOT NULL | `'medium'::confidence` |
| `reason` | text | NOT NULL |  |
| `recommended_angle` | text | null |  |
| `computed_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `contact_fit_scores_base_score_check`: `CHECK (((base_score IS NULL) OR ((base_score >= 0) AND (base_score <= 100))))`
- CHECK `contact_fit_scores_score_check`: `CHECK (((score >= 0) AND (score <= 100)))`
- FK `contact_fit_scores_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE SET NULL`
- FK `contact_fit_scores_icp_version_id_fkey`: `FOREIGN KEY (icp_version_id) REFERENCES icp_versions(id) ON DELETE SET NULL`
- FK `contact_fit_scores_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `contact_fit_scores_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE`
- FK `contact_fit_scores_persona_id_fkey`: `FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE SET NULL`
- PK `contact_fit_scores_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `contact_fit_current_idx`: `contact_fit_scores USING btree (org_id, person_id, computed_at DESC)`
- `contact_fit_ranking_idx`: `contact_fit_scores USING btree (org_id, icp_id, score DESC, computed_at DESC)`

**Policies**

- `contact_fit_scores_icp_id_project`: ALL USING `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = contact_fit_scores.icp_id))))` WITH CHECK `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = contact_fit_scores.icp_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `contact_fit_scores_same_org`

## contact_frequency

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `email` | text | NOT NULL |  |
| `last_sent_at` | timestamp with time zone | null |  |
| `sends_total` | integer | NOT NULL | `0` |
| `sends_30d` | integer | NOT NULL | `0` |
| `window_start` | timestamp with time zone | NOT NULL | `now()` |
| `last_reply_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `contact_frequency_sends_30d_check`: `CHECK ((sends_30d >= 0))`
- CHECK `contact_frequency_sends_total_check`: `CHECK ((sends_total >= 0))`
- FK `contact_frequency_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `contact_frequency_pkey`: `PRIMARY KEY (id)`
- UNIQUE `contact_frequency_org_id_email_key`: `UNIQUE (org_id, email)`

**Indexes**

- `contact_frequency_recent_idx`: `contact_frequency USING btree (org_id, last_sent_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `contact_frequency_touch`

## contact_points

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `person_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `value` | text | NOT NULL |  |
| `verification_status` | text | NOT NULL | `'unverified'::text` |
| `confidence` | confidence | null |  |
| `provider` | text | null |  |
| `verified_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `source_class` | text | null |  |
| `ownership_verified_at` | timestamp with time zone | null |  |
| `evidence_url` | text | null |  |
| `evidence_quote` | text | null |  |
| `licence` | text | null |  |

**Constraints**

- CHECK `contact_points_evidence_quote_check`: `CHECK (((evidence_quote IS NULL) OR (char_length(evidence_quote) <= 300)))`
- CHECK `contact_points_evidence_url_check`: `CHECK (((evidence_url IS NULL) OR (evidence_url ~ '^https?://'::text)))`
- CHECK `contact_points_kind_check`: `CHECK ((kind = ANY (ARRAY['email'::text, 'phone'::text, 'linkedin'::text])))`
- CHECK `contact_points_licence_check`: `CHECK (((licence IS NULL) OR (char_length(licence) <= 60)))`
- CHECK `contact_points_source_class_check`: `CHECK (((source_class IS NULL) OR (source_class = ANY (ARRAY['workspace'::text, 'import'::text, 'engine'::text, 'licensed'::text, 'public_site'::text, 'member_shared'::text, 'company_published'::text]))))`
- CHECK `contact_points_verification_status_check`: `CHECK (((verification_status IS NULL) OR (verification_status = ANY (ARRAY['unverified'::text, 'provider_verified'::text, 'deliverable'::text, 'risky'::text, 'undeliverable'::text, 'unknown'::text]))))`
- FK `contact_points_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `contact_points_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE`
- PK `contact_points_pkey`: `PRIMARY KEY (id)`
- UNIQUE `contact_points_org_id_kind_value_key`: `UNIQUE (org_id, kind, value)`

**Indexes**

- `contact_points_person_fk_idx`: `contact_points USING btree (person_id)`
- `contact_points_person_idx`: `contact_points USING btree (org_id, person_id) WHERE (deleted_at IS NULL)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `contact_points_firewall`
- `contact_points_same_org`
- `contact_points_touch`

## contact_reveals

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `person_id` | uuid | null |  |
| `actor_id` | uuid | null |  |
| `address_id` | uuid | null |  |
| `kind` | text | NOT NULL | `'email'::text` |
| `outcome` | text | NOT NULL |  |
| `detail` | text | null |  |
| `cost_cents` | integer | NOT NULL | `0` |
| `queued_at` | timestamp with time zone | null |  |
| `finished_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `contact_reveals_cost_cents_check`: `CHECK ((cost_cents >= 0))`
- CHECK `contact_reveals_detail_check`: `CHECK (((detail IS NULL) OR (char_length(detail) <= 200)))`
- CHECK `contact_reveals_kind_check`: `CHECK ((kind = ANY (ARRAY['email'::text, 'phone'::text])))`
- CHECK `contact_reveals_outcome_check`: `CHECK ((outcome = ANY (ARRAY['workspace'::text, 'member'::text, 'public_site'::text, 'licensed'::text, 'pending'::text, 'not_found'::text, 'refused'::text, 'limited'::text])))`
- FK `contact_reveals_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `contact_reveals_address_id_fkey`: `FOREIGN KEY (address_id) REFERENCES contact_addresses(id) ON DELETE SET NULL`
- FK `contact_reveals_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `contact_reveals_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE SET NULL`
- PK `contact_reveals_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `contact_reveals_actor_idx`: `contact_reveals USING btree (actor_id)`
- `contact_reveals_address_idx`: `contact_reveals USING btree (address_id)`
- `contact_reveals_org_idx`: `contact_reveals USING btree (org_id, created_at DESC)`
- `contact_reveals_pending_idx`: `contact_reveals USING btree (created_at) WHERE ((outcome = 'pending'::text) AND (queued_at IS NULL))`
- `contact_reveals_person_idx`: `contact_reveals USING btree (person_id)`

**Policies**

- `contact_reveals_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## contact_send_lanes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `address` | text | NOT NULL |  |
| `message_id` | uuid | NOT NULL |  |
| `claimed_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `contact_send_lanes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `contact_send_lanes_pkey`: `PRIMARY KEY (org_id, address)`

**Policies**

- `no_session_access`: ALL USING `false` WITH CHECK `false`

## conversation_messages

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `conversation_id` | uuid | NOT NULL |  |
| `role` | text | NOT NULL |  |
| `content` | text | NOT NULL |  |
| `ai_run_id` | uuid | null |  |
| `cited_evidence_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `citations` | jsonb | NOT NULL | `'[]'::jsonb` |
| `actions` | jsonb | NOT NULL | `'[]'::jsonb` |
| `applied_memory_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |

**Constraints**

- CHECK `conversation_messages_role_check`: `CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))`
- FK `conversation_messages_conversation_id_fkey`: `FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE`
- FK `conversation_messages_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `conversation_messages_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `conversation_messages_conversation_fk_idx`: `conversation_messages USING btree (conversation_id)`
- `conversation_messages_idx`: `conversation_messages USING btree (org_id, conversation_id, created_at)`

**Policies**

- `conversation_messages_conversation_id_project`: ALL USING `((conversation_id IS NULL) OR (EXISTS ( SELECT 1    FROM conversations p   WHERE (p.id = conversation_messages.conversation_id))))` WITH CHECK `((conversation_id IS NULL) OR (EXISTS ( SELECT 1    FROM conversations p   WHERE (p.id = conversation_messages.conversation_id))))`
- `conversation_messages_owner`: ALL USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND (conversation_id IN ( SELECT conversations.id    FROM conversations   WHERE (conversations.user_id = auth.uid()))))` WITH CHECK `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND (conversation_id IN ( SELECT conversations.id    FROM conversations   WHERE (conversations.user_id = auth.uid()))))`

**Triggers**

- `conversation_messages_same_org`
- `conversation_messages_touch`

## conversations

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | null |  |
| `user_id` | uuid | NOT NULL |  |
| `title` | text | null |  |
| `last_message_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `scope` | text | NOT NULL | `'opportunity'::text` |
| `product_id` | uuid | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `conversations_scope_check`: `CHECK ((scope = ANY (ARRAY['opportunity'::text, 'workspace'::text])))`
- CHECK `conversations_scope_subject`: `CHECK (((scope = 'opportunity'::text) = (opportunity_id IS NOT NULL)))`
- FK `conversations_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE`
- FK `conversations_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `conversations_product_id_fkey`: `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL`
- FK `conversations_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- FK `conversations_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `conversations_pkey`: `PRIMARY KEY (id)`
- UNIQUE `conversations_org_id_opportunity_id_user_id_key`: `UNIQUE (org_id, opportunity_id, user_id)`

**Indexes**

- `conversations_project_idx`: `conversations USING btree (project_id)`
- `conversations_workspace_recent_idx`: `conversations USING btree (org_id, user_id, last_message_at DESC NULLS LAST) WHERE ((scope = 'workspace'::text) AND (deleted_at IS NULL))`

**Policies**

- `conversation_owner`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `conversations_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`

**Triggers**

- `conversations_fill_project`
- `conversations_same_org`
- `conversations_touch`

## demand_signals

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `statement` | text | NOT NULL |  |
| `source_type` | text | NOT NULL |  |
| `source_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | null |  |
| `company_id` | uuid | null |  |
| `claim_kind` | claim_kind | NOT NULL | `'inference'::claim_kind` |
| `theme_id` | uuid | null |  |
| `clustered_at` | timestamp with time zone | null |  |
| `occurred_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `demand_signals_kind_check`: `CHECK ((kind = ANY (ARRAY['request'::text, 'objection'::text, 'blocker'::text])))`
- CHECK `demand_signals_source_type_check`: `CHECK ((source_type = ANY (ARRAY['reply'::text, 'outcome'::text, 'note'::text])))`
- CHECK `demand_signals_statement_check`: `CHECK (((length(statement) >= 1) AND (length(statement) <= 500)))`
- FK `demand_signals_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL`
- FK `demand_signals_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE SET NULL`
- FK `demand_signals_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `demand_signals_theme_id_fkey`: `FOREIGN KEY (theme_id) REFERENCES demand_themes(id) ON DELETE SET NULL`
- PK `demand_signals_pkey`: `PRIMARY KEY (id)`
- UNIQUE `demand_signals_org_id_source_type_source_id_statement_key`: `UNIQUE (org_id, source_type, source_id, statement)`

**Indexes**

- `demand_signals_opportunity_idx`: `demand_signals USING btree (org_id, opportunity_id) WHERE (opportunity_id IS NOT NULL)`
- `demand_signals_theme_idx`: `demand_signals USING btree (org_id, theme_id)`
- `demand_signals_unclustered_idx`: `demand_signals USING btree (org_id, created_at) WHERE ((clustered_at IS NULL) AND (theme_id IS NULL))`

**Policies**

- `demand_signals_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = demand_signals.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = demand_signals.opportunity_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `demand_signals_same_org`

## demand_state

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `requested_at` | timestamp with time zone | null |  |
| `last_clustered_at` | timestamp with time zone | null |  |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `demand_state_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `demand_state_pkey`: `PRIMARY KEY (org_id)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `demand_state_touch`

## demand_themes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `title` | text | NOT NULL |  |
| `description` | text | null |  |
| `kind` | text | NOT NULL | `'request'::text` |
| `status` | text | NOT NULL | `'proposed'::text` |
| `merged_into` | uuid | null |  |
| `origin` | text | NOT NULL | `'model'::text` |
| `shipped_at` | timestamp with time zone | null |  |
| `decided_by` | uuid | null |  |
| `decided_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `demand_themes_description_check`: `CHECK (((description IS NULL) OR (length(description) <= 1000)))`
- CHECK `demand_themes_kind_check`: `CHECK ((kind = ANY (ARRAY['request'::text, 'objection'::text, 'blocker'::text])))`
- CHECK `demand_themes_origin_check`: `CHECK ((origin = ANY (ARRAY['model'::text, 'user'::text])))`
- CHECK `demand_themes_status_check`: `CHECK ((status = ANY (ARRAY['proposed'::text, 'open'::text, 'planned'::text, 'shipped'::text, 'wont'::text, 'rejected'::text, 'merged'::text])))`
- CHECK `demand_themes_title_check`: `CHECK (((length(title) >= 1) AND (length(title) <= 160)))`
- FK `demand_themes_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `demand_themes_merged_into_fkey`: `FOREIGN KEY (merged_into) REFERENCES demand_themes(id) ON DELETE SET NULL`
- FK `demand_themes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `demand_themes_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `demand_themes_org_idx`: `demand_themes USING btree (org_id, status, updated_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `demand_themes_same_org`
- `demand_themes_touch`

## discovery_queries

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `icp_version_id` | uuid | null |  |
| `name` | text | null |  |
| `filters` | jsonb | NOT NULL | `'{}'::jsonb` |
| `filters_hash` | text | NOT NULL |  |
| `unmappable` | jsonb | NOT NULL | `'[]'::jsonb` |
| `is_saved` | boolean | NOT NULL | `false` |
| `is_enabled` | boolean | NOT NULL | `false` |
| `interval_minutes` | integer | null |  |
| `next_run_at` | timestamp with time zone | null |  |
| `credit_budget` | integer | NOT NULL | `100` |
| `max_pages` | integer | NOT NULL | `5` |
| `created_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `discovery_queries_credit_budget_check`: `CHECK ((credit_budget >= 0))`
- CHECK `discovery_queries_interval_minutes_check`: `CHECK (((interval_minutes IS NULL) OR (interval_minutes >= 60)))`
- CHECK `discovery_queries_max_pages_check`: `CHECK (((max_pages >= 1) AND (max_pages <= 100)))`
- FK `discovery_queries_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `discovery_queries_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE SET NULL`
- FK `discovery_queries_icp_version_id_fkey`: `FOREIGN KEY (icp_version_id) REFERENCES icp_versions(id) ON DELETE SET NULL`
- FK `discovery_queries_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `discovery_queries_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `discovery_queries_pkey`: `PRIMARY KEY (id)`
- UNIQUE `discovery_queries_org_id_filters_hash_key`: `UNIQUE (org_id, filters_hash)`

**Indexes**

- `discovery_queries_due_idx`: `discovery_queries USING btree (next_run_at) WHERE ((is_enabled = true) AND (deleted_at IS NULL))`
- `discovery_queries_project_idx`: `discovery_queries USING btree (project_id)`
- `discovery_queries_saved_idx`: `discovery_queries USING btree (org_id, updated_at DESC) WHERE ((is_saved = true) AND (deleted_at IS NULL))`

**Policies**

- `discovery_queries_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `discovery_queries_fill_project`
- `discovery_queries_same_org`
- `discovery_queries_touch`

## discovery_results

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `run_id` | uuid | NOT NULL |  |
| `query_id` | uuid | null |  |
| `provider` | text | null |  |
| `provider_id` | text | null |  |
| `raw_name` | text | null |  |
| `raw_domain` | text | null |  |
| `rank` | integer | null |  |
| `outcome` | text | NOT NULL |  |
| `exclusion_reason` | text | null |  |
| `company_id` | uuid | null |  |
| `matched_filters` | jsonb | NOT NULL | `'[]'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `discovery_results_outcome_check`: `CHECK ((outcome = ANY (ARRAY['new'::text, 'matched'::text, 'excluded'::text, 'suppressed'::text, 'invalid'::text])))`
- CHECK `discovery_results_rank_check`: `CHECK (((rank IS NULL) OR (rank >= 0)))`
- FK `discovery_results_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL`
- FK `discovery_results_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `discovery_results_query_id_fkey`: `FOREIGN KEY (query_id) REFERENCES discovery_queries(id) ON DELETE SET NULL`
- FK `discovery_results_run_id_fkey`: `FOREIGN KEY (run_id) REFERENCES discovery_runs(id) ON DELETE CASCADE`
- PK `discovery_results_pkey`: `PRIMARY KEY (id)`
- UNIQUE `discovery_results_run_id_provider_provider_id_key`: `UNIQUE (run_id, provider, provider_id)`

**Indexes**

- `discovery_results_company_idx`: `discovery_results USING btree (org_id, company_id) WHERE (company_id IS NOT NULL)`
- `discovery_results_run_idx`: `discovery_results USING btree (run_id, rank)`
- `discovery_results_seen_idx`: `discovery_results USING btree (org_id, provider, provider_id)`

**Policies**

- `discovery_results_query_id_project`: ALL USING `((query_id IS NULL) OR (EXISTS ( SELECT 1    FROM discovery_queries p   WHERE (p.id = discovery_results.query_id))))` WITH CHECK `((query_id IS NULL) OR (EXISTS ( SELECT 1    FROM discovery_queries p   WHERE (p.id = discovery_results.query_id))))`
- `discovery_results_run_id_project`: ALL USING `((run_id IS NULL) OR (EXISTS ( SELECT 1    FROM discovery_runs p   WHERE (p.id = discovery_results.run_id))))` WITH CHECK `((run_id IS NULL) OR (EXISTS ( SELECT 1    FROM discovery_runs p   WHERE (p.id = discovery_results.run_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `discovery_results_same_org`

## discovery_runs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `channel` | text | NOT NULL |  |
| `query_id` | uuid | null |  |
| `source_id` | uuid | null |  |
| `provider` | text | null |  |
| `status` | text | NOT NULL | `'queued'::text` |
| `stop_reason` | text | null |  |
| `page_cursor` | text | null |  |
| `pages_fetched` | integer | NOT NULL | `0` |
| `total_available` | bigint | null |  |
| `results_returned` | integer | NOT NULL | `0` |
| `companies_new` | integer | NOT NULL | `0` |
| `companies_matched` | integer | NOT NULL | `0` |
| `results_excluded` | integer | NOT NULL | `0` |
| `credits_spent` | integer | NOT NULL | `0` |
| `error` | text | null |  |
| `requested_by` | uuid | null |  |
| `trigger` | text | NOT NULL | `'manual'::text` |
| `started_at` | timestamp with time zone | null |  |
| `finished_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `discovery_runs_channel_check`: `CHECK ((channel = ANY (ARRAY['provider'::text, 'source'::text, 'import'::text])))`
- CHECK `discovery_runs_channel_target`: `CHECK ((((channel = 'provider'::text) AND (query_id IS NOT NULL) AND (source_id IS NULL)) OR ((channel = 'source'::text) AND (source_id IS NOT NULL)) OR (channel = 'import'::text)))`
- CHECK `discovery_runs_companies_matched_check`: `CHECK ((companies_matched >= 0))`
- CHECK `discovery_runs_companies_new_check`: `CHECK ((companies_new >= 0))`
- CHECK `discovery_runs_credits_spent_check`: `CHECK ((credits_spent >= 0))`
- CHECK `discovery_runs_pages_fetched_check`: `CHECK ((pages_fetched >= 0))`
- CHECK `discovery_runs_results_excluded_check`: `CHECK ((results_excluded >= 0))`
- CHECK `discovery_runs_results_returned_check`: `CHECK ((results_returned >= 0))`
- CHECK `discovery_runs_status_check`: `CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'succeeded'::text, 'partial'::text, 'failed'::text, 'refused'::text])))`
- CHECK `discovery_runs_stop_reason_check`: `CHECK (((stop_reason IS NULL) OR (stop_reason = ANY (ARRAY['exhausted'::text, 'page_cap'::text, 'credit_budget'::text, 'org_budget'::text, 'breaker_open'::text, 'no_provider'::text, 'provider_error'::text, 'timeout'::text, 'cancelled'::text]))))`
- CHECK `discovery_runs_total_available_check`: `CHECK (((total_available IS NULL) OR (total_available >= 0)))`
- CHECK `discovery_runs_trigger_check`: `CHECK ((trigger = ANY (ARRAY['manual'::text, 'scheduled'::text, 'onboarding'::text])))`
- FK `discovery_runs_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `discovery_runs_query_id_fkey`: `FOREIGN KEY (query_id) REFERENCES discovery_queries(id) ON DELETE SET NULL`
- FK `discovery_runs_requested_by_fkey`: `FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `discovery_runs_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL`
- PK `discovery_runs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `discovery_runs_one_open_per_query`: `UNIQUE discovery_runs USING btree (query_id) WHERE ((status = ANY (ARRAY['queued'::text, 'running'::text])) AND (query_id IS NOT NULL))`
- `discovery_runs_query_idx`: `discovery_runs USING btree (org_id, query_id, created_at DESC)`
- `discovery_runs_recent_idx`: `discovery_runs USING btree (org_id, created_at DESC)`

**Policies**

- `discovery_runs_query_id_project`: ALL USING `((query_id IS NULL) OR (EXISTS ( SELECT 1    FROM discovery_queries p   WHERE (p.id = discovery_runs.query_id))))` WITH CHECK `((query_id IS NULL) OR (EXISTS ( SELECT 1    FROM discovery_queries p   WHERE (p.id = discovery_runs.query_id))))`
- `discovery_runs_source_id_project`: ALL USING `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = discovery_runs.source_id))))` WITH CHECK `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = discovery_runs.source_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `discovery_runs_same_org`
- `discovery_runs_touch`

## enrichment_records

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `entity_type` | text | NOT NULL |  |
| `entity_id` | uuid | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `field` | text | NOT NULL |  |
| `value` | text | null |  |
| `confidence` | confidence | null |  |
| `cost_cents` | integer | NOT NULL | `0` |
| `raw` | jsonb | null |  |
| `fetched_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `enrichment_records_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `enrichment_records_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `enrichment_entity_idx`: `enrichment_records USING btree (org_id, entity_type, entity_id, field, fetched_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `enrichment_records_firewall`
- `enrichment_records_touch`

## enrollments

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `campaign_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | NOT NULL |  |
| `status` | text | NOT NULL | `'active'::text` |
| `current_step` | integer | NOT NULL | `0` |
| `next_action_at` | timestamp with time zone | null |  |
| `parked_reason` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `last_step_at` | timestamp with time zone | null |  |
| `mailbox_id` | uuid | null |  |
| `redraft_note` | text | null |  |

**Constraints**

- CHECK `enrollments_redraft_note_check`: `CHECK (((redraft_note IS NULL) OR (length(redraft_note) <= 500)))`
- CHECK `enrollments_status_check`: `CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'parked'::text, 'stopped'::text])))`
- FK `enrollments_campaign_id_fkey`: `FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE`
- FK `enrollments_mailbox_id_fkey`: `FOREIGN KEY (mailbox_id) REFERENCES mailboxes(id) ON DELETE SET NULL`
- FK `enrollments_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE`
- FK `enrollments_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `enrollments_pkey`: `PRIMARY KEY (id)`
- UNIQUE `enrollments_org_id_campaign_id_opportunity_id_key`: `UNIQUE (org_id, campaign_id, opportunity_id)`

**Indexes**

- `enrollments_campaign_fk_idx`: `enrollments USING btree (campaign_id)`
- `enrollments_due_idx`: `enrollments USING btree (org_id, next_action_at) WHERE (status = 'active'::text)`
- `enrollments_opportunity_fk_idx`: `enrollments USING btree (opportunity_id)`

**Policies**

- `enrollments_campaign_id_project`: ALL USING `((campaign_id IS NULL) OR (EXISTS ( SELECT 1    FROM campaigns p   WHERE (p.id = enrollments.campaign_id))))` WITH CHECK `((campaign_id IS NULL) OR (EXISTS ( SELECT 1    FROM campaigns p   WHERE (p.id = enrollments.campaign_id))))`
- `enrollments_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = enrollments.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = enrollments.opportunity_id))))`
- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `enrollments_firewall`
- `enrollments_same_org`
- `enrollments_touch`

## events

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | null |  |
| `name` | text | NOT NULL |  |
| `properties` | jsonb | NOT NULL | `'{}'::jsonb` |
| `occurred_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `events_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `events_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `events_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `events_idx`: `events USING btree (org_id, name, occurred_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `events_touch`

## evidence

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `subject_type` | text | NOT NULL |  |
| `subject_id` | uuid | NOT NULL |  |
| `claim` | text | NOT NULL |  |
| `kind` | claim_kind | NOT NULL |  |
| `confidence` | confidence | null |  |
| `source_id` | uuid | null |  |
| `source_url` | text | null |  |
| `excerpt` | text | null |  |
| `event_date` | timestamp with time zone | null |  |
| `observed_at` | timestamp with time zone | NOT NULL | `now()` |
| `superseded_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `reliability` | text | null |  |
| `field` | text | null |  |
| `contradicted` | boolean | NOT NULL | `false` |
| `claim_hash` | text | null | `md5(btrim(regexp_replace(regexp_replace(lower(claim), '[^a-z0-9 ]'::text, ' '::text, 'g'::text), '\s+'::text, ' '::text, 'g'::text)))` |
| `live_source_key` | text | null | ` CASE     WHEN ((field IS NOT NULL) AND (deleted_at IS NULL)) THEN ((COALESCE((source_id)::text, ''::text) \|\| '\|'::text) \|\| COALESCE(source_url, ''::text))     ELSE NULL::text END` |

**Constraints**

- CHECK `evidence_fact_needs_source`: `CHECK (((kind <> 'fact'::claim_kind) OR (source_url IS NOT NULL)))`
- CHECK `evidence_reliability_check`: `CHECK (((reliability IS NULL) OR (reliability = ANY (ARRAY['first_party'::text, 'provider_attested'::text, 'press'::text, 'user_asserted'::text, 'inferred'::text]))))`
- CHECK `evidence_subject_type_check`: `CHECK ((subject_type = ANY (ARRAY['company'::text, 'opportunity'::text, 'contact'::text, 'signal'::text, 'competitor'::text])))`
- CHECK `evidence_unknown_has_no_confidence`: `CHECK (((kind <> 'unknown'::claim_kind) OR (confidence IS NULL)))`
- FK `evidence_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `evidence_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL`
- FK `evidence_superseded_by_fkey`: `FOREIGN KEY (superseded_by) REFERENCES evidence(id) ON DELETE SET NULL`
- PK `evidence_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `evidence_claim_hash_idx`: `evidence USING btree (org_id, subject_type, subject_id, claim_hash) WHERE (deleted_at IS NULL)`
- `evidence_competitor_idx`: `evidence USING btree (org_id, subject_id, observed_at DESC) WHERE ((subject_type = 'competitor'::text) AND (deleted_at IS NULL))`
- `evidence_field_idx`: `evidence USING btree (org_id, subject_type, subject_id, field) WHERE ((field IS NOT NULL) AND (deleted_at IS NULL))`
- `evidence_live_source_key_uidx`: `UNIQUE evidence USING btree (org_id, subject_type, subject_id, field, live_source_key)`
- `evidence_one_per_source_field`: `UNIQUE evidence USING btree (org_id, subject_type, subject_id, field, COALESCE((source_id)::text, ''::text), COALESCE(source_url, ''::text)) WHERE ((field IS NOT NULL) AND (deleted_at IS NULL))`
- `evidence_subject_idx`: `evidence USING btree (org_id, subject_type, subject_id, event_date DESC) WHERE ((deleted_at IS NULL) AND (superseded_by IS NULL))`

**Policies**

- `evidence_source_id_project`: ALL USING `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = evidence.source_id))))` WITH CHECK `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = evidence.source_id))))`
- `evidence_subject_project`: ALL USING ` CASE subject_type     WHEN 'opportunity'::text THEN (EXISTS ( SELECT 1        FROM opportunities p       WHERE (p.id = evidence.subject_id)))     WHEN 'competitor'::text THEN (EXISTS ( SELECT 1        FROM competitors p       WHERE (p.id = evidence.subject_id)))     ELSE true END` WITH CHECK ` CASE subject_type     WHEN 'opportunity'::text THEN (EXISTS ( SELECT 1        FROM opportunities p       WHERE (p.id = evidence.subject_id)))     WHEN 'competitor'::text THEN (EXISTS ( SELECT 1        FROM competitors p       WHERE (p.id = evidence.subject_id)))     ELSE true END`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `evidence_same_org`
- `evidence_touch`

## evidence_citations

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `evidence_id` | uuid | NOT NULL |  |
| `source_id` | uuid | null |  |
| `source_url` | text | null |  |
| `excerpt` | text | null |  |
| `observed_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `evidence_citations_evidence_id_fkey`: `FOREIGN KEY (evidence_id) REFERENCES evidence(id) ON DELETE CASCADE`
- FK `evidence_citations_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `evidence_citations_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE SET NULL`
- PK `evidence_citations_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `evidence_citations_evidence_idx`: `evidence_citations USING btree (org_id, evidence_id, observed_at DESC)`
- `evidence_citations_unique_source`: `UNIQUE evidence_citations USING btree (org_id, evidence_id, COALESCE((source_id)::text, ''::text), COALESCE(source_url, ''::text))`

**Policies**

- `evidence_citations_source_id_project`: ALL USING `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = evidence_citations.source_id))))` WITH CHECK `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = evidence_citations.source_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## exchange_categories

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `slug` | text | NOT NULL |  |
| `parent_id` | uuid | null |  |
| `name` | text | NOT NULL |  |
| `description` | text | null |  |
| `kind` | text | NOT NULL | `'both'::text` |
| `attributes` | jsonb | NOT NULL | `'[]'::jsonb` |
| `regulated` | boolean | NOT NULL | `false` |
| `matching_enabled` | boolean | NOT NULL | `false` |
| `active` | boolean | NOT NULL | `true` |
| `sort` | smallint | NOT NULL | `0` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_categories_attributes_check`: `CHECK ((jsonb_typeof(attributes) = 'array'::text))`
- CHECK `exchange_categories_check`: `CHECK (((parent_id IS NULL) OR (parent_id <> id)))`
- CHECK `exchange_categories_kind_check`: `CHECK ((kind = ANY (ARRAY['goods'::text, 'services'::text, 'both'::text])))`
- CHECK `exchange_categories_name_check`: `CHECK (((length(name) >= 1) AND (length(name) <= 120)))`
- CHECK `exchange_categories_slug_check`: `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- FK `exchange_categories_parent_id_fkey`: `FOREIGN KEY (parent_id) REFERENCES exchange_categories(id) ON DELETE RESTRICT`
- PK `exchange_categories_pkey`: `PRIMARY KEY (id)`
- UNIQUE `exchange_categories_slug_key`: `UNIQUE (slug)`

**Indexes**

- `exchange_categories_parent_idx`: `exchange_categories USING btree (parent_id, sort)`

**Policies**

- `exchange_categories_read`: SELECT USING `active`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_categories_regulated`
- `exchange_categories_touch`

## exchange_intake_sessions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL | `auth.uid()` |
| `direction` | text | NOT NULL |  |
| `category_id` | uuid | null |  |
| `requirement` | jsonb | NOT NULL | `'{}'::jsonb` |
| `transcript` | jsonb | NOT NULL | `'[]'::jsonb` |
| `turns` | smallint | NOT NULL | `0` |
| `status` | text | NOT NULL | `'active'::text` |
| `need_id` | uuid | null |  |
| `offering_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_intake_sessions_direction_check`: `CHECK ((direction = ANY (ARRAY['buy'::text, 'sell'::text, 'partner'::text])))`
- CHECK `exchange_intake_sessions_requirement_check`: `CHECK ((jsonb_typeof(requirement) = 'object'::text))`
- CHECK `exchange_intake_sessions_status_check`: `CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'abandoned'::text])))`
- CHECK `exchange_intake_sessions_transcript_check`: `CHECK ((jsonb_typeof(transcript) = 'array'::text))`
- CHECK `exchange_intake_sessions_turns_check`: `CHECK (((turns >= 0) AND (turns <= 50)))`
- FK `exchange_intake_sessions_category_id_fkey`: `FOREIGN KEY (category_id) REFERENCES exchange_categories(id) ON DELETE SET NULL`
- FK `exchange_intake_sessions_need_id_fkey`: `FOREIGN KEY (need_id) REFERENCES exchange_needs(id) ON DELETE SET NULL`
- FK `exchange_intake_sessions_offering_id_fkey`: `FOREIGN KEY (offering_id) REFERENCES exchange_offerings(id) ON DELETE SET NULL`
- FK `exchange_intake_sessions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_intake_sessions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `exchange_intake_sessions_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_intake_sessions_category_fk_idx`: `exchange_intake_sessions USING btree (category_id)`
- `exchange_intake_sessions_need_fk_idx`: `exchange_intake_sessions USING btree (need_id)`
- `exchange_intake_sessions_offering_fk_idx`: `exchange_intake_sessions USING btree (offering_id)`
- `exchange_intake_sessions_org_fk_idx`: `exchange_intake_sessions USING btree (org_id)`
- `exchange_intake_sessions_user_idx`: `exchange_intake_sessions USING btree (user_id, updated_at DESC)`

**Policies**

- `exchange_intake_sessions_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND has_org_role(org_id, 'member'::org_role))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_intake_sessions_same_org`
- `exchange_intake_sessions_touch`

## exchange_intros

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `need_id` | uuid | NOT NULL |  |
| `offering_id` | uuid | NOT NULL |  |
| `match_id` | uuid | null |  |
| `buyer_org_id` | uuid | NOT NULL |  |
| `provider_org_id` | uuid | NOT NULL |  |
| `direction` | text | NOT NULL |  |
| `state` | text | NOT NULL | `'requested'::text` |
| `message` | text | null |  |
| `requested_by` | uuid | null |  |
| `decided_by` | uuid | null |  |
| `decided_at` | timestamp with time zone | null |  |
| `contact` | jsonb | null |  |
| `contact_shared_at` | timestamp with time zone | null |  |
| `opportunity_id` | uuid | null |  |
| `last_activity_at` | timestamp with time zone | NOT NULL | `now()` |
| `buyer_read_at` | timestamp with time zone | null |  |
| `provider_read_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_intros_check`: `CHECK ((buyer_org_id <> provider_org_id))`
- CHECK `exchange_intros_check1`: `CHECK ((((state = ANY (ARRAY['accepted'::text, 'declined'::text])) = (decided_at IS NOT NULL)) OR (state = ANY (ARRAY['closed'::text, 'stale'::text, 'withdrawn'::text]))))`
- CHECK `exchange_intros_contact_check`: `CHECK (((contact IS NULL) OR (jsonb_typeof(contact) = 'object'::text)))`
- CHECK `exchange_intros_direction_check`: `CHECK ((direction = ANY (ARRAY['buyer'::text, 'provider'::text])))`
- CHECK `exchange_intros_message_check`: `CHECK (((message IS NULL) OR (length(message) <= 1000)))`
- CHECK `exchange_intros_state_check`: `CHECK ((state = ANY (ARRAY['requested'::text, 'accepted'::text, 'declined'::text, 'withdrawn'::text, 'closed'::text, 'stale'::text])))`
- FK `exchange_intros_buyer_org_id_fkey`: `FOREIGN KEY (buyer_org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_intros_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `exchange_intros_match_id_fkey`: `FOREIGN KEY (match_id) REFERENCES exchange_matches(id) ON DELETE SET NULL`
- FK `exchange_intros_need_id_fkey`: `FOREIGN KEY (need_id) REFERENCES exchange_needs(id) ON DELETE CASCADE`
- FK `exchange_intros_offering_id_fkey`: `FOREIGN KEY (offering_id) REFERENCES exchange_offerings(id) ON DELETE CASCADE`
- FK `exchange_intros_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE SET NULL`
- FK `exchange_intros_provider_org_id_fkey`: `FOREIGN KEY (provider_org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_intros_requested_by_fkey`: `FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `exchange_intros_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_intros_buyer_idx`: `exchange_intros USING btree (buyer_org_id, last_activity_at DESC)`
- `exchange_intros_decided_by_fk_idx`: `exchange_intros USING btree (decided_by)`
- `exchange_intros_match_fk_idx`: `exchange_intros USING btree (match_id)`
- `exchange_intros_need_fk_idx`: `exchange_intros USING btree (need_id)`
- `exchange_intros_offering_fk_idx`: `exchange_intros USING btree (offering_id)`
- `exchange_intros_one_live`: `UNIQUE exchange_intros USING btree (need_id, offering_id) WHERE (state = ANY (ARRAY['requested'::text, 'accepted'::text]))`
- `exchange_intros_opportunity_fk_idx`: `exchange_intros USING btree (opportunity_id)`
- `exchange_intros_provider_idx`: `exchange_intros USING btree (provider_org_id, last_activity_at DESC)`
- `exchange_intros_requested_by_fk_idx`: `exchange_intros USING btree (requested_by)`

**Policies**

- `exchange_intros_read`: SELECT USING `(buyer_org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_intros_quota`
- `exchange_intros_suspended`
- `exchange_intros_touch`

## exchange_matches

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `need_id` | uuid | NOT NULL |  |
| `offering_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `provider_org_id` | uuid | null |  |
| `score` | smallint | null |  |
| `dimensions` | jsonb | NOT NULL | `'{}'::jsonb` |
| `explanation` | text | null |  |
| `cited` | jsonb | NOT NULL | `'[]'::jsonb` |
| `computed_at` | timestamp with time zone | NOT NULL | `now()` |
| `buyer_state` | text | NOT NULL | `'new'::text` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `explained` | jsonb | null |  |

**Constraints**

- CHECK `exchange_matches_buyer_state_check`: `CHECK ((buyer_state = ANY (ARRAY['new'::text, 'shortlisted'::text, 'dismissed'::text])))`
- CHECK `exchange_matches_cited_check`: `CHECK ((jsonb_typeof(cited) = 'array'::text))`
- CHECK `exchange_matches_dimensions_check`: `CHECK ((jsonb_typeof(dimensions) = 'object'::text))`
- CHECK `exchange_matches_explained_check`: `CHECK (((explained IS NULL) OR (jsonb_typeof(explained) = 'object'::text)))`
- CHECK `exchange_matches_score_check`: `CHECK (((score IS NULL) OR ((score >= 0) AND (score <= 100))))`
- FK `exchange_matches_need_id_fkey`: `FOREIGN KEY (need_id) REFERENCES exchange_needs(id) ON DELETE CASCADE`
- FK `exchange_matches_offering_id_fkey`: `FOREIGN KEY (offering_id) REFERENCES exchange_offerings(id) ON DELETE CASCADE`
- FK `exchange_matches_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_matches_provider_org_id_fkey`: `FOREIGN KEY (provider_org_id) REFERENCES organizations(id) ON DELETE SET NULL`
- PK `exchange_matches_pkey`: `PRIMARY KEY (id)`
- UNIQUE `exchange_matches_need_id_offering_id_key`: `UNIQUE (need_id, offering_id)`

**Indexes**

- `exchange_matches_offering_idx`: `exchange_matches USING btree (offering_id)`
- `exchange_matches_org_idx`: `exchange_matches USING btree (org_id, need_id, score DESC NULLS LAST)`
- `exchange_matches_provider_org_fk_idx`: `exchange_matches USING btree (provider_org_id)`

**Policies**

- `exchange_matches_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_matches_guard`
- `exchange_matches_touch`

## exchange_messages

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `intro_id` | uuid | NOT NULL |  |
| `sender_org_id` | uuid | null |  |
| `sender_user_id` | uuid | null |  |
| `sender_side` | text | NOT NULL |  |
| `body` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_messages_body_check`: `CHECK (((length(body) >= 1) AND (length(body) <= 4000)))`
- CHECK `exchange_messages_sender_side_check`: `CHECK ((sender_side = ANY (ARRAY['buyer'::text, 'provider'::text])))`
- FK `exchange_messages_intro_id_fkey`: `FOREIGN KEY (intro_id) REFERENCES exchange_intros(id) ON DELETE CASCADE`
- FK `exchange_messages_sender_org_id_fkey`: `FOREIGN KEY (sender_org_id) REFERENCES organizations(id) ON DELETE SET NULL`
- FK `exchange_messages_sender_user_id_fkey`: `FOREIGN KEY (sender_user_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `exchange_messages_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_messages_intro_idx`: `exchange_messages USING btree (intro_id, created_at)`
- `exchange_messages_sender_org_fk_idx`: `exchange_messages USING btree (sender_org_id)`
- `exchange_messages_sender_user_fk_idx`: `exchange_messages USING btree (sender_user_id)`

**Policies**

- `exchange_messages_read`: SELECT USING `exchange_is_intro_party(intro_id)`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_messages_suspended`

## exchange_needs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `created_by` | uuid | null | `auth.uid()` |
| `kind` | text | NOT NULL | `'buy'::text` |
| `category_id` | uuid | null |  |
| `summary` | text | NOT NULL |  |
| `requirement` | jsonb | NOT NULL | `'{}'::jsonb` |
| `quantity` | numeric | null |  |
| `unit` | text | null |  |
| `budget_min` | numeric | null |  |
| `budget_max` | numeric | null |  |
| `currency` | text | null |  |
| `country` | text | null |  |
| `region` | text | null |  |
| `deliver_to` | text | null |  |
| `decide_by` | date | null |  |
| `timeline` | text | null |  |
| `urgency_inferred` | text | null |  |
| `visibility` | smallint | NOT NULL | `1` |
| `status` | text | NOT NULL | `'open'::text` |
| `last_confirmed_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `intent_dimensions` | jsonb | NOT NULL | `'{}'::jsonb` |
| `intent_band` | text | null |  |
| `search` | tsvector | null | `to_tsvector('simple'::regconfig, COALESCE(summary, ''::text))` |

**Constraints**

- CHECK `exchange_needs_budget_max_check`: `CHECK (((budget_max IS NULL) OR (budget_max >= (0)::numeric)))`
- CHECK `exchange_needs_budget_min_check`: `CHECK (((budget_min IS NULL) OR (budget_min >= (0)::numeric)))`
- CHECK `exchange_needs_check`: `CHECK (((budget_min IS NULL) OR (budget_max IS NULL) OR (budget_min <= budget_max)))`
- CHECK `exchange_needs_check1`: `CHECK ((((budget_min IS NULL) AND (budget_max IS NULL)) OR (currency IS NOT NULL)))`
- CHECK `exchange_needs_country_check`: `CHECK (((country IS NULL) OR (country ~ '^[A-Z]{2}$'::text)))`
- CHECK `exchange_needs_currency_check`: `CHECK (((currency IS NULL) OR (currency ~ '^[A-Z]{3}$'::text)))`
- CHECK `exchange_needs_deliver_to_check`: `CHECK (((deliver_to IS NULL) OR (length(deliver_to) <= 200)))`
- CHECK `exchange_needs_intent_band_check`: `CHECK (((intent_band IS NULL) OR (intent_band = ANY (ARRAY['hot'::text, 'warm'::text, 'cool'::text]))))`
- CHECK `exchange_needs_intent_dimensions_check`: `CHECK ((jsonb_typeof(intent_dimensions) = 'object'::text))`
- CHECK `exchange_needs_kind_check`: `CHECK ((kind = ANY (ARRAY['buy'::text, 'partner'::text])))`
- CHECK `exchange_needs_quantity_check`: `CHECK (((quantity IS NULL) OR (quantity > (0)::numeric)))`
- CHECK `exchange_needs_region_check`: `CHECK (((region IS NULL) OR (length(region) <= 120)))`
- CHECK `exchange_needs_requirement_check`: `CHECK ((jsonb_typeof(requirement) = 'object'::text))`
- CHECK `exchange_needs_status_check`: `CHECK ((status = ANY (ARRAY['draft'::text, 'open'::text, 'paused'::text, 'fulfilled'::text, 'expired'::text, 'withdrawn'::text])))`
- CHECK `exchange_needs_summary_check`: `CHECK (((length(summary) >= 1) AND (length(summary) <= 500)))`
- CHECK `exchange_needs_timeline_check`: `CHECK (((timeline IS NULL) OR (timeline = ANY (ARRAY['this_month'::text, 'this_quarter'::text, 'later'::text, 'exploring'::text]))))`
- CHECK `exchange_needs_unit_check`: `CHECK (((unit IS NULL) OR (length(unit) <= 40)))`
- CHECK `exchange_needs_urgency_inferred_check`: `CHECK (((urgency_inferred IS NULL) OR (urgency_inferred = ANY (ARRAY['high'::text, 'medium'::text, 'low'::text]))))`
- CHECK `exchange_needs_visibility_check`: `CHECK (((visibility >= 0) AND (visibility <= 3)))`
- FK `exchange_needs_category_id_fkey`: `FOREIGN KEY (category_id) REFERENCES exchange_categories(id) ON DELETE SET NULL`
- FK `exchange_needs_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `exchange_needs_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `exchange_needs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_needs_created_by_fk_idx`: `exchange_needs USING btree (created_by)`
- `exchange_needs_open_idx`: `exchange_needs USING btree (category_id, country) WHERE ((status = 'open'::text) AND (deleted_at IS NULL))`
- `exchange_needs_org_idx`: `exchange_needs USING btree (org_id, created_at DESC) WHERE (deleted_at IS NULL)`
- `exchange_needs_search_idx`: `exchange_needs USING gin (search)`

**Policies**

- `exchange_needs_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `exchange_needs_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `exchange_needs_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_needs_declared`
- `exchange_needs_limits`
- `exchange_needs_purpose`
- `exchange_needs_quota`
- `exchange_needs_touch`
- `exchange_needs_visibility`

## exchange_notifications

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `need_id` | uuid | null |  |
| `intro_id` | uuid | null |  |
| `match_id` | uuid | null |  |
| `title` | text | NOT NULL |  |
| `body` | text | null |  |
| `href` | text | NOT NULL |  |
| `channel` | text | NOT NULL |  |
| `hot` | boolean | NOT NULL | `false` |
| `dedupe_key` | text | NOT NULL |  |
| `email_sent_at` | timestamp with time zone | null |  |
| `read_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_notifications_body_check`: `CHECK (((body IS NULL) OR (length(body) <= 600)))`
- CHECK `exchange_notifications_channel_check`: `CHECK ((channel = ANY (ARRAY['instant'::text, 'digest'::text, 'none'::text])))`
- CHECK `exchange_notifications_href_check`: `CHECK ((href ~ '^/'::text))`
- CHECK `exchange_notifications_kind_check`: `CHECK ((kind = ANY (ARRAY['match_alert'::text, 'intro_requested'::text, 'intro_accepted'::text, 'intro_declined'::text, 'new_message'::text, 'reconfirm'::text])))`
- CHECK `exchange_notifications_title_check`: `CHECK (((length(title) >= 1) AND (length(title) <= 300)))`
- FK `exchange_notifications_intro_id_fkey`: `FOREIGN KEY (intro_id) REFERENCES exchange_intros(id) ON DELETE CASCADE`
- FK `exchange_notifications_match_id_fkey`: `FOREIGN KEY (match_id) REFERENCES exchange_matches(id) ON DELETE CASCADE`
- FK `exchange_notifications_need_id_fkey`: `FOREIGN KEY (need_id) REFERENCES exchange_needs(id) ON DELETE CASCADE`
- FK `exchange_notifications_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_notifications_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `exchange_notifications_pkey`: `PRIMARY KEY (id)`
- UNIQUE `exchange_notifications_dedupe_key_key`: `UNIQUE (dedupe_key)`

**Indexes**

- `exchange_notifications_intro_fk_idx`: `exchange_notifications USING btree (intro_id)`
- `exchange_notifications_match_fk_idx`: `exchange_notifications USING btree (match_id)`
- `exchange_notifications_need_fk_idx`: `exchange_notifications USING btree (need_id)`
- `exchange_notifications_org_fk_idx`: `exchange_notifications USING btree (org_id)`
- `exchange_notifications_unsent_idx`: `exchange_notifications USING btree (channel, created_at) WHERE (email_sent_at IS NULL)`
- `exchange_notifications_user_idx`: `exchange_notifications USING btree (user_id, created_at DESC)`

**Policies**

- `exchange_notifications_own`: SELECT USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_notifications_suspended`

## exchange_offering_evidence

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `offering_id` | uuid | NOT NULL |  |
| `org_id` | uuid | null |  |
| `kind` | text | NOT NULL | `'fact'::text` |
| `claim` | text | NOT NULL |  |
| `source_url` | text | null |  |
| `source_title` | text | null |  |
| `observed_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_by` | uuid | null | `auth.uid()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_offering_evidence_check`: `CHECK (((kind <> 'fact'::text) OR (source_url IS NOT NULL)))`
- CHECK `exchange_offering_evidence_claim_check`: `CHECK (((length(claim) >= 1) AND (length(claim) <= 500)))`
- CHECK `exchange_offering_evidence_kind_check`: `CHECK ((kind = ANY (ARRAY['fact'::text, 'inference'::text, 'unknown'::text])))`
- CHECK `exchange_offering_evidence_source_title_check`: `CHECK (((source_title IS NULL) OR (length(source_title) <= 200)))`
- CHECK `exchange_offering_evidence_source_url_check`: `CHECK (((source_url IS NULL) OR ((source_url ~ '^https?://'::text) AND (length(source_url) <= 2048))))`
- FK `exchange_offering_evidence_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `exchange_offering_evidence_offering_id_fkey`: `FOREIGN KEY (offering_id) REFERENCES exchange_offerings(id) ON DELETE CASCADE`
- FK `exchange_offering_evidence_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `exchange_offering_evidence_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_offering_evidence_created_by_fk_idx`: `exchange_offering_evidence USING btree (created_by)`
- `exchange_offering_evidence_offering_idx`: `exchange_offering_evidence USING btree (offering_id)`
- `exchange_offering_evidence_org_fk_idx`: `exchange_offering_evidence USING btree (org_id)`

**Policies**

- `exchange_offering_evidence_delete`: DELETE USING `((org_id IS NOT NULL) AND has_org_role(org_id, 'member'::org_role))`
- `exchange_offering_evidence_insert`: INSERT WITH CHECK `((org_id IS NOT NULL) AND has_org_role(org_id, 'member'::org_role))`
- `exchange_offering_evidence_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) OR (EXISTS ( SELECT 1    FROM exchange_offerings o   WHERE ((o.id = exchange_offering_evidence.offering_id) AND (o.status = 'active'::text) AND (o.deleted_at IS NULL)))))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_offering_evidence_follows`
- `exchange_offering_evidence_same_org`

## exchange_offerings

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `provider_id` | uuid | NOT NULL |  |
| `org_id` | uuid | null |  |
| `category_id` | uuid | null |  |
| `title` | text | NOT NULL |  |
| `description` | text | null |  |
| `attributes` | jsonb | NOT NULL | `'{}'::jsonb` |
| `price_model` | text | null |  |
| `price_from` | numeric | null |  |
| `price_to` | numeric | null |  |
| `currency` | text | null |  |
| `moq` | numeric | null |  |
| `capacity` | text | null |  |
| `availability` | text | null |  |
| `availability_as_of` | timestamp with time zone | null |  |
| `serves_global` | boolean | NOT NULL | `false` |
| `serves_countries` | text[] | NOT NULL | `'{}'::text[]` |
| `product_id` | uuid | null |  |
| `status` | text | NOT NULL | `'draft'::text` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `search` | tsvector | null | `to_tsvector('simple'::regconfig, ((COALESCE(title, ''::text) \|\| ' '::text) \|\| COALESCE(description, ''::text)))` |

**Constraints**

- CHECK `exchange_offerings_attributes_check`: `CHECK ((jsonb_typeof(attributes) = 'object'::text))`
- CHECK `exchange_offerings_availability_check`: `CHECK (((availability IS NULL) OR (availability = ANY (ARRAY['in_stock'::text, 'made_to_order'::text, 'available'::text, 'limited'::text, 'unavailable'::text]))))`
- CHECK `exchange_offerings_capacity_check`: `CHECK (((capacity IS NULL) OR (length(capacity) <= 200)))`
- CHECK `exchange_offerings_check`: `CHECK (((price_from IS NULL) OR (price_to IS NULL) OR (price_from <= price_to)))`
- CHECK `exchange_offerings_check1`: `CHECK ((((price_from IS NULL) AND (price_to IS NULL)) OR (currency IS NOT NULL)))`
- CHECK `exchange_offerings_check2`: `CHECK (((availability IS NULL) OR (availability_as_of IS NOT NULL)))`
- CHECK `exchange_offerings_currency_check`: `CHECK (((currency IS NULL) OR (currency ~ '^[A-Z]{3}$'::text)))`
- CHECK `exchange_offerings_moq_check`: `CHECK (((moq IS NULL) OR (moq > (0)::numeric)))`
- CHECK `exchange_offerings_price_from_check`: `CHECK (((price_from IS NULL) OR (price_from >= (0)::numeric)))`
- CHECK `exchange_offerings_price_model_check`: `CHECK (((price_model IS NULL) OR (price_model = ANY (ARRAY['fixed'::text, 'range'::text, 'quote'::text, 'subscription'::text, 'hourly'::text]))))`
- CHECK `exchange_offerings_price_to_check`: `CHECK (((price_to IS NULL) OR (price_to >= (0)::numeric)))`
- CHECK `exchange_offerings_serves_countries_check`: `CHECK ((array_position(serves_countries, NULL::text) IS NULL))`
- CHECK `exchange_offerings_status_check`: `CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text])))`
- CHECK `exchange_offerings_title_check`: `CHECK (((length(title) >= 1) AND (length(title) <= 200)))`
- FK `exchange_offerings_category_id_fkey`: `FOREIGN KEY (category_id) REFERENCES exchange_categories(id) ON DELETE SET NULL`
- FK `exchange_offerings_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_offerings_product_id_fkey`: `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL`
- FK `exchange_offerings_provider_id_fkey`: `FOREIGN KEY (provider_id) REFERENCES exchange_provider_profiles(id) ON DELETE CASCADE`
- PK `exchange_offerings_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_offerings_match_idx`: `exchange_offerings USING btree (category_id) WHERE ((status = 'active'::text) AND (deleted_at IS NULL))`
- `exchange_offerings_org_idx`: `exchange_offerings USING btree (org_id) WHERE (org_id IS NOT NULL)`
- `exchange_offerings_product_fk_idx`: `exchange_offerings USING btree (product_id)`
- `exchange_offerings_provider_idx`: `exchange_offerings USING btree (provider_id)`
- `exchange_offerings_search_idx`: `exchange_offerings USING gin (search)`

**Policies**

- `exchange_offerings_insert`: INSERT WITH CHECK `(EXISTS ( SELECT 1    FROM exchange_provider_profiles p   WHERE ((p.id = exchange_offerings.provider_id) AND (p.org_id IS NOT NULL) AND has_org_role(p.org_id, 'member'::org_role))))`
- `exchange_offerings_read`: SELECT USING `(((status = 'active'::text) AND (deleted_at IS NULL)) OR (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `exchange_offerings_update`: UPDATE USING `((org_id IS NOT NULL) AND has_org_role(org_id, 'member'::org_role))` WITH CHECK `((org_id IS NOT NULL) AND has_org_role(org_id, 'member'::org_role))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_offerings_follow_provider`
- `exchange_offerings_same_org`
- `exchange_offerings_touch`

## exchange_outcomes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `intro_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `side` | text | NOT NULL |  |
| `outcome` | text | NOT NULL |  |
| `reason` | text | null |  |
| `reported_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_outcomes_outcome_check`: `CHECK ((outcome = ANY (ARRAY['won'::text, 'lost'::text, 'no_decision'::text, 'not_a_fit'::text])))`
- CHECK `exchange_outcomes_reason_check`: `CHECK (((reason IS NULL) OR (length(reason) <= 500)))`
- CHECK `exchange_outcomes_side_check`: `CHECK ((side = ANY (ARRAY['buyer'::text, 'provider'::text])))`
- FK `exchange_outcomes_intro_id_fkey`: `FOREIGN KEY (intro_id) REFERENCES exchange_intros(id) ON DELETE CASCADE`
- FK `exchange_outcomes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_outcomes_reported_by_fkey`: `FOREIGN KEY (reported_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `exchange_outcomes_pkey`: `PRIMARY KEY (id)`
- UNIQUE `exchange_outcomes_intro_id_side_key`: `UNIQUE (intro_id, side)`

**Indexes**

- `exchange_outcomes_org_fk_idx`: `exchange_outcomes USING btree (org_id)`
- `exchange_outcomes_reported_by_fk_idx`: `exchange_outcomes USING btree (reported_by)`

**Policies**

- `exchange_outcomes_read`: SELECT USING `exchange_is_intro_party(intro_id)`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

## exchange_policy

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | boolean | NOT NULL | `true` |
| `require_company_address` | boolean | NOT NULL | `false` |
| `regulated_hides_anonymous_cards` | boolean | NOT NULL | `false` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `enabled` | boolean | NOT NULL | `false` |

**Constraints**

- CHECK `exchange_policy_id_check`: `CHECK (id)`
- PK `exchange_policy_pkey`: `PRIMARY KEY (id)`

**Policies**

- `no_session_access`: ALL USING `false` WITH CHECK `false`

**Triggers**

- `exchange_policy_applies`

## exchange_provider_profiles

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | null |  |
| `kind` | text | NOT NULL | `'company'::text` |
| `name` | text | NOT NULL |  |
| `domain` | text | null |  |
| `description` | text | null |  |
| `country` | text | null |  |
| `source` | text | NOT NULL | `'claimed'::text` |
| `claimed_at` | timestamp with time zone | null |  |
| `verified_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `exchange_provider_profiles_check`: `CHECK (((org_id IS NULL) = (claimed_at IS NULL)))`
- CHECK `exchange_provider_profiles_country_check`: `CHECK (((country IS NULL) OR (country ~ '^[A-Z]{2}$'::text)))`
- CHECK `exchange_provider_profiles_domain_check`: `CHECK (((domain IS NULL) OR (domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'::text)))`
- CHECK `exchange_provider_profiles_kind_check`: `CHECK ((kind = ANY (ARRAY['company'::text, 'individual'::text])))`
- CHECK `exchange_provider_profiles_name_check`: `CHECK (((length(name) >= 1) AND (length(name) <= 200)))`
- CHECK `exchange_provider_profiles_source_check`: `CHECK ((source = ANY (ARRAY['claimed'::text, 'public'::text])))`
- FK `exchange_provider_profiles_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `exchange_provider_profiles_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_provider_profiles_domain_key`: `UNIQUE exchange_provider_profiles USING btree (domain) WHERE ((domain IS NOT NULL) AND (deleted_at IS NULL))`
- `exchange_provider_profiles_org_idx`: `exchange_provider_profiles USING btree (org_id) WHERE (org_id IS NOT NULL)`

**Policies**

- `exchange_provider_profiles_insert`: INSERT WITH CHECK `((org_id IS NOT NULL) AND has_org_role(org_id, 'admin'::org_role))`
- `exchange_provider_profiles_read`: SELECT USING `(deleted_at IS NULL)`
- `exchange_provider_profiles_update`: UPDATE USING `((org_id IS NOT NULL) AND has_org_role(org_id, 'admin'::org_role))` WITH CHECK `((org_id IS NOT NULL) AND has_org_role(org_id, 'admin'::org_role))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

**Triggers**

- `exchange_provider_profiles_purpose`
- `exchange_provider_profiles_touch`
- `exchange_provider_profiles_verification`

## exchange_reports

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `reporter_org_id` | uuid | NOT NULL |  |
| `reporter_user_id` | uuid | null | `auth.uid()` |
| `subject_type` | text | NOT NULL |  |
| `subject_id` | uuid | NOT NULL |  |
| `subject_org_id` | uuid | null |  |
| `reason` | text | NOT NULL |  |
| `detail` | text | null |  |
| `state` | text | NOT NULL | `'open'::text` |
| `resolution` | text | null |  |
| `resolved_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_reports_detail_check`: `CHECK (((detail IS NULL) OR (length(detail) <= 1000)))`
- CHECK `exchange_reports_reason_check`: `CHECK ((reason = ANY (ARRAY['spam'::text, 'fake_buyer'::text, 'misrepresentation'::text, 'prohibited'::text, 'harassment'::text, 'privacy'::text, 'other'::text])))`
- CHECK `exchange_reports_resolution_check`: `CHECK (((resolution IS NULL) OR (length(resolution) <= 1000)))`
- CHECK `exchange_reports_state_check`: `CHECK ((state = ANY (ARRAY['open'::text, 'actioned'::text, 'dismissed'::text])))`
- CHECK `exchange_reports_subject_type_check`: `CHECK ((subject_type = ANY (ARRAY['need'::text, 'offering'::text, 'provider'::text, 'intro'::text, 'message'::text])))`
- FK `exchange_reports_reporter_org_id_fkey`: `FOREIGN KEY (reporter_org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_reports_reporter_user_id_fkey`: `FOREIGN KEY (reporter_user_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `exchange_reports_subject_org_id_fkey`: `FOREIGN KEY (subject_org_id) REFERENCES organizations(id) ON DELETE SET NULL`
- PK `exchange_reports_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_reports_one_open`: `UNIQUE exchange_reports USING btree (reporter_org_id, subject_type, subject_id) WHERE (state = 'open'::text)`
- `exchange_reports_queue_idx`: `exchange_reports USING btree (state, created_at)`
- `exchange_reports_reporter_org_idx`: `exchange_reports USING btree (reporter_org_id, created_at DESC)`
- `exchange_reports_reporter_user_fk_idx`: `exchange_reports USING btree (reporter_user_id)`
- `exchange_reports_subject_org_fk_idx`: `exchange_reports USING btree (subject_org_id)`

**Policies**

- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`
- `no_session_access`: ALL USING `false` WITH CHECK `false`

## exchange_reveal_log

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `need_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `viewer_org_id` | uuid | null |  |
| `viewer_name` | text | null |  |
| `level` | smallint | NOT NULL |  |
| `what` | text | NOT NULL | `'card'::text` |
| `day` | date | NOT NULL | `CURRENT_DATE` |
| `views` | integer | NOT NULL | `1` |
| `first_seen_at` | timestamp with time zone | NOT NULL | `now()` |
| `last_seen_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `exchange_reveal_log_level_check`: `CHECK (((level >= 1) AND (level <= 3)))`
- CHECK `exchange_reveal_log_views_check`: `CHECK ((views > 0))`
- CHECK `exchange_reveal_log_what_check`: `CHECK ((what = ANY (ARRAY['card'::text, 'intro'::text])))`
- FK `exchange_reveal_log_need_id_fkey`: `FOREIGN KEY (need_id) REFERENCES exchange_needs(id) ON DELETE CASCADE`
- FK `exchange_reveal_log_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_reveal_log_viewer_org_id_fkey`: `FOREIGN KEY (viewer_org_id) REFERENCES organizations(id) ON DELETE SET NULL`
- PK `exchange_reveal_log_pkey`: `PRIMARY KEY (id)`
- UNIQUE `exchange_reveal_log_need_id_viewer_org_id_what_day_key`: `UNIQUE (need_id, viewer_org_id, what, day)`

**Indexes**

- `exchange_reveal_log_org_idx`: `exchange_reveal_log USING btree (org_id, last_seen_at DESC)`
- `exchange_reveal_log_viewer_fk_idx`: `exchange_reveal_log USING btree (viewer_org_id)`

**Policies**

- `exchange_reveal_log_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`

## exchange_suspensions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `reason` | text | NOT NULL |  |
| `report_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `lifted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `exchange_suspensions_reason_check`: `CHECK ((length(TRIM(BOTH FROM reason)) > 0))`
- FK `exchange_suspensions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `exchange_suspensions_report_id_fkey`: `FOREIGN KEY (report_id) REFERENCES exchange_reports(id) ON DELETE SET NULL`
- PK `exchange_suspensions_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `exchange_suspensions_one_live`: `UNIQUE exchange_suspensions USING btree (org_id) WHERE (lifted_at IS NULL)`
- `exchange_suspensions_report_fk_idx`: `exchange_suspensions USING btree (report_id)`

**Policies**

- `exchange_switch_delete`: DELETE USING `exchange_open()`
- `exchange_switch_insert`: INSERT WITH CHECK `exchange_open()`
- `exchange_switch_update`: UPDATE USING `exchange_open()`
- `no_session_access`: ALL USING `false` WITH CHECK `false`

## experiment_exposures

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `experiment_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `arm` | text | NOT NULL |  |
| `first_exposed_at` | timestamp with time zone | NOT NULL | `now()` |
| `user_id` | uuid | null |  |

**Constraints**

- CHECK `experiment_exposures_arm_check`: `CHECK ((arm = ANY (ARRAY['treatment'::text, 'control'::text, 'baseline'::text])))`
- FK `experiment_exposures_experiment_id_fkey`: `FOREIGN KEY (experiment_id) REFERENCES learning_experiments(id) ON DELETE CASCADE`
- FK `experiment_exposures_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE`
- FK `experiment_exposures_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `experiment_exposures_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `experiment_exposures_pkey`: `PRIMARY KEY (experiment_id, opportunity_id)`

**Indexes**

- `experiment_exposures_opportunity_fk_idx`: `experiment_exposures USING btree (opportunity_id)`
- `experiment_exposures_org_idx`: `experiment_exposures USING btree (org_id, experiment_id)`
- `experiment_exposures_user_idx`: `experiment_exposures USING btree (experiment_id, user_id) WHERE (user_id IS NOT NULL)`

**Policies**

- `experiment_exposures_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = experiment_exposures.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = experiment_exposures.opportunity_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## external_ids

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `entity_type` | text | NOT NULL |  |
| `entity_id` | uuid | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `provider_id` | text | NOT NULL |  |
| `provider_updated_at` | timestamp with time zone | null |  |
| `first_seen_at` | timestamp with time zone | NOT NULL | `now()` |
| `last_seen_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `external_ids_entity_type_check`: `CHECK ((entity_type = ANY (ARRAY['company'::text, 'person'::text, 'competitor'::text, 'opportunity'::text])))`
- FK `external_ids_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `external_ids_pkey`: `PRIMARY KEY (id)`
- UNIQUE `external_ids_org_provider_type_id_key`: `UNIQUE (org_id, provider, entity_type, provider_id)`

**Indexes**

- `external_ids_entity_idx`: `external_ids USING btree (org_id, entity_type, entity_id)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `external_ids_touch`

## hubspot_connections

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `access_token` | text | NOT NULL |  |
| `hub_id` | text | null |  |
| `connected_by` | uuid | null |  |
| `connected_at` | timestamp with time zone | NOT NULL | `now()` |
| `last_synced_at` | timestamp with time zone | null |  |
| `last_sync_error` | text | null |  |
| `is_enabled` | boolean | NOT NULL | `true` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `hubspot_connections_connected_by_fkey`: `FOREIGN KEY (connected_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `hubspot_connections_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `hubspot_connections_pkey`: `PRIMARY KEY (id)`
- UNIQUE `hubspot_connections_org_id_key`: `UNIQUE (org_id)`

**Policies**

- `tenant_read`: SELECT USING `has_org_role(org_id, 'admin'::org_role)`
- `tenant_write`: ALL USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`

**Triggers**

- `hubspot_connections_touch`

## human_overrides

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `subject` | text | NOT NULL |  |
| `entity_type` | text | NOT NULL |  |
| `entity_id` | uuid | NOT NULL |  |
| `system_value` | text | null |  |
| `human_value` | text | NOT NULL |  |
| `reason` | text | null |  |
| `score_id` | uuid | null |  |
| `actor_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `consumed_at` | timestamp with time zone | null |  |
| `consumed_by` | uuid | null |  |

**Constraints**

- CHECK `human_overrides_entity_type_check`: `CHECK ((entity_type = ANY (ARRAY['opportunity'::text, 'person'::text, 'company'::text])))`
- CHECK `human_overrides_subject_check`: `CHECK ((subject = ANY (ARRAY['opportunity_priority'::text, 'opportunity_score'::text, 'primary_contact'::text, 'contact_fit'::text, 'company_excluded'::text])))`
- FK `human_overrides_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `human_overrides_consumed_by_fkey`: `FOREIGN KEY (consumed_by) REFERENCES learning_runs(id) ON DELETE SET NULL`
- FK `human_overrides_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `human_overrides_score_id_fkey`: `FOREIGN KEY (score_id) REFERENCES opportunity_scores(id) ON DELETE SET NULL`
- PK `human_overrides_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `human_overrides_entity_idx`: `human_overrides USING btree (org_id, entity_type, entity_id, created_at DESC)`
- `human_overrides_org_idx`: `human_overrides USING btree (org_id, created_at DESC)`
- `human_overrides_unconsumed_idx`: `human_overrides USING btree (org_id, created_at) WHERE (consumed_at IS NULL)`

**Policies**

- `human_overrides_score_id_project`: ALL USING `((score_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunity_scores p   WHERE (p.id = human_overrides.score_id))))` WITH CHECK `((score_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunity_scores p   WHERE (p.id = human_overrides.score_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `human_overrides_project_activity`
- `human_overrides_same_org`

## icp_versions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | NOT NULL |  |
| `version` | integer | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `criteria` | jsonb | NOT NULL |  |
| `negative_criteria` | jsonb | NOT NULL | `'{}'::jsonb` |
| `personas` | jsonb | NOT NULL | `'[]'::jsonb` |
| `diff` | jsonb | NOT NULL | `'{}'::jsonb` |
| `quality` | integer | null |  |
| `created_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `icp_versions_quality_check`: `CHECK (((quality IS NULL) OR ((quality >= 0) AND (quality <= 100))))`
- CHECK `icp_versions_version_check`: `CHECK ((version >= 1))`
- FK `icp_versions_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `icp_versions_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE CASCADE`
- FK `icp_versions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `icp_versions_pkey`: `PRIMARY KEY (id)`
- UNIQUE `icp_versions_org_id_icp_id_version_key`: `UNIQUE (org_id, icp_id, version)`

**Indexes**

- `icp_versions_recent_idx`: `icp_versions USING btree (org_id, icp_id, version DESC)`

**Policies**

- `icp_versions_icp_id_project`: ALL USING `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = icp_versions.icp_id))))` WITH CHECK `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = icp_versions.icp_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## icps

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `product_id` | uuid | null |  |
| `name` | text | NOT NULL |  |
| `criteria` | jsonb | NOT NULL | `'{}'::jsonb` |
| `negative_criteria` | jsonb | NOT NULL | `'{}'::jsonb` |
| `is_active` | boolean | NOT NULL | `true` |
| `version` | integer | NOT NULL | `1` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `quality_score` | integer | null |  |
| `addressable_estimate` | bigint | null |  |
| `addressable_source` | text | null |  |
| `addressable_at` | timestamp with time zone | null |  |
| `current_version_id` | uuid | null |  |
| `provenance` | text | NOT NULL | `'researched'::text` |
| `source_ref` | text | null |  |
| `confirmed_by` | uuid | null |  |
| `confirmed_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `icps_addressable_estimate_check`: `CHECK (((addressable_estimate IS NULL) OR (addressable_estimate >= 0)))`
- CHECK `icps_addressable_source_check`: `CHECK (((addressable_source IS NULL) OR (addressable_source = ANY (ARRAY['provider'::text, 'manual'::text]))))`
- CHECK `icps_criteria_is_object`: `CHECK ((jsonb_typeof(criteria) = 'object'::text))`
- CHECK `icps_criteria_known_keys`: `CHECK (jsonb_keys_within(criteria, ARRAY['segments'::text, 'sizes'::text, 'regions'::text, 'triggers'::text, 'industries'::text, 'employeeRange'::text, 'revenueBands'::text, 'technologies'::text, 'businessModels'::text, 'painPoints'::text, 'useCases'::text, 'buyingSignals'::text, 'keywords'::text, 'exampleCompanies'::text, 'notes'::text]))`
- CHECK `icps_negative_is_object`: `CHECK ((jsonb_typeof(negative_criteria) = 'object'::text))`
- CHECK `icps_negative_known_keys`: `CHECK (jsonb_keys_within(negative_criteria, ARRAY['exclusions'::text, 'industries'::text, 'regions'::text, 'sizes'::text, 'technologies'::text, 'businessModels'::text, 'employeeRange'::text, 'keywords'::text, 'domains'::text, 'signals'::text, 'notes'::text]))`
- CHECK `icps_provenance_known`: `CHECK ((provenance = ANY (ARRAY['stated'::text, 'researched'::text, 'learned'::text, 'assumed'::text])))`
- CHECK `icps_quality_score_check`: `CHECK (((quality_score IS NULL) OR ((quality_score >= 0) AND (quality_score <= 100))))`
- FK `icps_confirmed_by_fkey`: `FOREIGN KEY (confirmed_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `icps_current_version_id_fkey`: `FOREIGN KEY (current_version_id) REFERENCES icp_versions(id) ON DELETE SET NULL`
- FK `icps_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `icps_product_id_fkey`: `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL`
- FK `icps_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `icps_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `icps_confirmed_by_fk_idx`: `icps USING btree (confirmed_by) WHERE (confirmed_by IS NOT NULL)`
- `icps_org_active_idx`: `icps USING btree (org_id) WHERE (is_active AND (deleted_at IS NULL))`
- `icps_project_idx`: `icps USING btree (project_id)`

**Policies**

- `icps_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `icps_fill_project`
- `icps_purpose`
- `icps_retire_discovery`
- `icps_same_org`
- `icps_touch`

## invitations

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `email` | text | NOT NULL |  |
| `role` | org_role | NOT NULL | `'member'::org_role` |
| `token` | uuid | NOT NULL | `gen_random_uuid()` |
| `invited_by` | uuid | null |  |
| `expires_at` | timestamp with time zone | NOT NULL | `(now() + '14 days'::interval)` |
| `accepted_at` | timestamp with time zone | null |  |
| `accepted_by` | uuid | null |  |
| `revoked_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `invitations_accepted_by_fkey`: `FOREIGN KEY (accepted_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `invitations_invited_by_fkey`: `FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `invitations_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `invitations_pkey`: `PRIMARY KEY (id)`
- UNIQUE `invitations_token_key`: `UNIQUE (token)`

**Indexes**

- `invitations_pending_idx`: `UNIQUE invitations USING btree (org_id, lower(email)) WHERE ((accepted_at IS NULL) AND (revoked_at IS NULL))`

**Policies**

- `invitation_admin`: ALL USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`

**Triggers**

- `invitations_guard_owner`
- `invitations_touch`

## job_executions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | null |  |
| `job_name` | text | NOT NULL |  |
| `status` | text | NOT NULL | `'queued'::text` |
| `attempts` | integer | NOT NULL | `0` |
| `payload` | jsonb | NOT NULL | `'{}'::jsonb` |
| `error` | text | null |  |
| `started_at` | timestamp with time zone | null |  |
| `finished_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `run_at` | timestamp with time zone | NOT NULL | `now()` |
| `max_attempts` | integer | NOT NULL | `3` |
| `locked_at` | timestamp with time zone | null |  |
| `locked_by` | text | null |  |
| `result` | jsonb | null |  |
| `idempotency_key` | text | null |  |

**Constraints**

- CHECK `job_executions_status_check`: `CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'succeeded'::text, 'failed'::text, 'cancelled'::text])))`
- FK `job_executions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `job_executions_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `job_executions_due_idx`: `job_executions USING btree (run_at) WHERE (status = 'queued'::text)`
- `job_executions_due_org_idx`: `job_executions USING btree (org_id, run_at) WHERE (status = 'queued'::text)`
- `job_executions_idempotency_idx`: `UNIQUE job_executions USING btree (job_name, idempotency_key, org_id) NULLS NOT DISTINCT WHERE ((idempotency_key IS NOT NULL) AND (status = ANY (ARRAY['queued'::text, 'running'::text])))`
- `job_executions_idx`: `job_executions USING btree (org_id, job_name, created_at DESC)`
- `job_executions_name_key_idx`: `job_executions USING btree (job_name, idempotency_key) WHERE (idempotency_key IS NOT NULL)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `job_executions_firewall`
- `job_executions_touch`

## join_requests

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `email` | text | NOT NULL |  |
| `status` | text | NOT NULL | `'pending'::text` |
| `decided_by` | uuid | null |  |
| `decided_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `admins_notified_at` | timestamp with time zone | null |  |
| `requester_notified_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `join_requests_status_check`: `CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'declined'::text])))`
- FK `join_requests_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `join_requests_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `join_requests_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `join_requests_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `join_requests_approved_unnotified_idx`: `join_requests USING btree (decided_at) WHERE ((requester_notified_at IS NULL) AND (status = 'approved'::text))`
- `join_requests_org_idx`: `join_requests USING btree (org_id) WHERE (status = 'pending'::text)`
- `join_requests_pending_idx`: `UNIQUE join_requests USING btree (org_id, user_id) WHERE (status = 'pending'::text)`
- `join_requests_unnotified_idx`: `join_requests USING btree (created_at) WHERE ((admins_notified_at IS NULL) AND (status = 'pending'::text))`

**Policies**

- `join_request_admin`: ALL USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`

**Triggers**

- `join_requests_notify`
- `join_requests_touch`

## kn_aliases

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `entity_id` | uuid | NOT NULL |  |
| `alias` | text | NOT NULL |  |
| `lang` | text | null |  |
| `kind` | text | NOT NULL |  |

**Constraints**

- CHECK `kn_aliases_alias_check`: `CHECK (((char_length(alias) >= 1) AND (char_length(alias) <= 300)))`
- CHECK `kn_aliases_kind_check`: `CHECK ((kind = ANY (ARRAY['legal'::text, 'trade'::text, 'former'::text, 'abbrev'::text])))`
- FK `kn_aliases_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- PK `kn_aliases_pkey`: `PRIMARY KEY (entity_id, alias)`

## kn_attributes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `key` | text | NOT NULL |  |
| `datatype` | text | NOT NULL |  |
| `unit` | text | null |  |
| `enum_values` | text[] | null |  |
| `volatility` | text | NOT NULL |  |
| `refresh_days` | integer | NOT NULL |  |
| `sensitivity` | text | NOT NULL | `'public'::text` |
| `shareable` | boolean | NOT NULL | `true` |

**Constraints**

- CHECK `kn_attributes_check`: `CHECK (((datatype = ANY (ARRAY['enum'::text, 'enum_set'::text])) = (enum_values IS NOT NULL)))`
- CHECK `kn_attributes_datatype_check`: `CHECK ((datatype = ANY (ARRAY['bool'::text, 'int'::text, 'numeric_range'::text, 'money_range'::text, 'enum'::text, 'enum_set'::text, 'text'::text, 'url'::text, 'date'::text])))`
- CHECK `kn_attributes_key_check`: `CHECK ((key ~ '^(org\|person\|offering\|brand\|site)\.[a-z0-9_]+$'::text))`
- CHECK `kn_attributes_refresh_days_check`: `CHECK ((refresh_days > 0))`
- CHECK `kn_attributes_sensitivity_check`: `CHECK ((sensitivity = ANY (ARRAY['public'::text, 'personal'::text, 'special'::text])))`
- CHECK `kn_attributes_volatility_check`: `CHECK ((volatility = ANY (ARRAY['stable'::text, 'slow'::text, 'fast'::text, 'live'::text])))`
- PK `kn_attributes_pkey`: `PRIMARY KEY (key)`

## kn_channels

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `entity_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `purpose` | text | NOT NULL |  |
| `value` | text | NOT NULL |  |
| `published_by` | text | NOT NULL | `'own_site'::text` |
| `source_id` | uuid | NOT NULL |  |
| `document_id` | uuid | null |  |
| `quote` | text | NOT NULL |  |
| `status` | text | NOT NULL | `'active'::text` |
| `first_seen_at` | timestamp with time zone | NOT NULL | `now()` |
| `last_verified_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `kn_channels_kind_check`: `CHECK ((kind = ANY (ARRAY['email'::text, 'form'::text, 'booking'::text])))`
- CHECK `kn_channels_published_by_check`: `CHECK ((published_by = ANY (ARRAY['own_site'::text, 'owner'::text])))`
- CHECK `kn_channels_purpose_check`: `CHECK ((purpose = ANY (ARRAY['sales'::text, 'support'::text, 'partnerships'::text, 'careers'::text, 'press'::text, 'procurement'::text, 'security'::text, 'privacy'::text, 'billing'::text, 'general'::text])))`
- CHECK `kn_channels_quote_check`: `CHECK (((char_length(quote) >= 1) AND (char_length(quote) <= 300)))`
- CHECK `kn_channels_status_check`: `CHECK ((status = ANY (ARRAY['active'::text, 'bounced'::text, 'retired'::text])))`
- CHECK `kn_channels_value_check`: `CHECK (((char_length(value) >= 3) AND (char_length(value) <= 320)))`
- FK `kn_channels_document_id_fkey`: `FOREIGN KEY (document_id) REFERENCES kn_documents(id) ON DELETE SET NULL`
- FK `kn_channels_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- FK `kn_channels_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES kn_sources(id)`
- PK `kn_channels_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `kn_channels_document_idx`: `kn_channels USING btree (document_id)`
- `kn_channels_source_idx`: `kn_channels USING btree (source_id)`
- `kn_channels_value_key`: `UNIQUE kn_channels USING btree (entity_id, kind, lower(value))`

## kn_contributions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `fact_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `entity_id` | uuid | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `kn_contributions_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- FK `kn_contributions_fact_id_fkey`: `FOREIGN KEY (fact_id) REFERENCES kn_facts(id) ON DELETE CASCADE`
- FK `kn_contributions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `kn_contributions_pkey`: `PRIMARY KEY (fact_id)`

**Indexes**

- `kn_contributions_entity_idx`: `kn_contributions USING btree (entity_id)`
- `kn_contributions_org_idx`: `kn_contributions USING btree (org_id)`

**Policies**

- `kn_contributions_admin_read`: SELECT USING `has_org_role(org_id, 'admin'::org_role)`

## kn_documents

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `url` | text | NOT NULL |  |
| `domain` | text | NOT NULL |  |
| `fetched_at` | timestamp with time zone | NOT NULL | `now()` |
| `http_status` | integer | null |  |
| `etag` | text | null |  |
| `last_modified` | text | null |  |
| `content_hash` | text | null |  |
| `section_hashes` | jsonb | NOT NULL | `'{}'::jsonb` |
| `body_retained_until` | timestamp with time zone | null |  |
| `robots_ok` | boolean | NOT NULL | `true` |
| `rendered` | boolean | NOT NULL | `false` |

**Constraints**

- CHECK `kn_documents_url_check`: `CHECK ((url ~ '^https?://'::text))`
- PK `kn_documents_pkey`: `PRIMARY KEY (id)`
- UNIQUE `kn_documents_url_key`: `UNIQUE (url)`

**Indexes**

- `kn_documents_domain_idx`: `kn_documents USING btree (domain)`

## kn_entities

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `kind` | text | NOT NULL |  |
| `display_name` | text | NOT NULL |  |
| `primary_domain` | text | null |  |
| `country` | text | null |  |
| `status` | text | NOT NULL | `'active'::text` |
| `merged_into` | uuid | null |  |
| `visibility` | text | NOT NULL | `'public'::text` |
| `verified_at` | timestamp with time zone | null |  |
| `first_seen_at` | timestamp with time zone | NOT NULL | `now()` |
| `last_verified_at` | timestamp with time zone | null |  |
| `version` | integer | NOT NULL | `1` |

**Constraints**

- CHECK `kn_entities_check`: `CHECK (((status = 'merged'::text) = (merged_into IS NOT NULL)))`
- CHECK `kn_entities_country_check`: `CHECK (((country IS NULL) OR (country ~ '^[A-Z]{2}$'::text)))`
- CHECK `kn_entities_display_name_check`: `CHECK (((char_length(display_name) >= 1) AND (char_length(display_name) <= 300)))`
- CHECK `kn_entities_kind_check`: `CHECK ((kind = ANY (ARRAY['organization'::text, 'person'::text, 'offering'::text, 'brand'::text, 'site'::text])))`
- CHECK `kn_entities_status_check`: `CHECK ((status = ANY (ARRAY['active'::text, 'merged'::text, 'removed'::text])))`
- CHECK `kn_entities_visibility_check`: `CHECK ((visibility = ANY (ARRAY['public'::text, 'claimed_only'::text, 'hidden'::text])))`
- FK `kn_entities_merged_into_fkey`: `FOREIGN KEY (merged_into) REFERENCES kn_entities(id)`
- PK `kn_entities_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `kn_entities_domain_idx`: `kn_entities USING btree (primary_domain) WHERE (status = 'active'::text)`
- `kn_entities_merged_into_idx`: `kn_entities USING btree (merged_into) WHERE (merged_into IS NOT NULL)`

**Triggers**

- `kn_entities_retire_channels`

## kn_entity_versions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `entity_id` | uuid | NOT NULL |  |
| `version` | integer | NOT NULL |  |
| `change` | jsonb | NOT NULL |  |
| `actor` | text | NOT NULL |  |
| `at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `kn_entity_versions_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- PK `kn_entity_versions_pkey`: `PRIMARY KEY (entity_id, version)`

## kn_facts

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `entity_id` | uuid | NOT NULL |  |
| `attr_key` | text | NOT NULL |  |
| `v_bool` | boolean | null |  |
| `v_num` | numeric | null |  |
| `v_range` | numrange | null |  |
| `v_text` | text | null |  |
| `v_enum` | text[] | null |  |
| `v_json` | jsonb | null |  |
| `unit` | text | null |  |
| `currency` | text | null |  |
| `status` | text | NOT NULL |  |
| `confidence` | numeric | null |  |
| `source_id` | uuid | NOT NULL |  |
| `document_id` | uuid | null |  |
| `quote` | text | null |  |
| `observed_at` | timestamp with time zone | NOT NULL | `now()` |
| `valid_from` | timestamp with time zone | null |  |
| `valid_to` | timestamp with time zone | null |  |
| `last_verified_at` | timestamp with time zone | null |  |
| `expires_at` | timestamp with time zone | null |  |
| `licence` | text | NOT NULL |  |
| `superseded_by` | uuid | null |  |
| `created_by` | text | NOT NULL |  |

**Constraints**

- CHECK `kn_facts_check`: `CHECK (((status <> 'fact'::text) OR (quote IS NOT NULL) OR (created_by = 'owner'::text)))`
- CHECK `kn_facts_check1`: `CHECK (((confidence IS NULL) OR (status = 'inference'::text)))`
- CHECK `kn_facts_check2`: `CHECK (((status <> 'unknown'::text) OR ((v_bool IS NULL) AND (v_num IS NULL) AND (v_range IS NULL) AND (v_text IS NULL) AND (v_enum IS NULL) AND (v_json IS NULL))))`
- CHECK `kn_facts_confidence_check`: `CHECK (((confidence IS NULL) OR ((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))))`
- CHECK `kn_facts_created_by_check`: `CHECK ((created_by = ANY (ARRAY['ingest'::text, 'owner'::text, 'review'::text])))`
- CHECK `kn_facts_currency_check`: `CHECK (((currency IS NULL) OR (currency ~ '^[A-Z]{3}$'::text)))`
- CHECK `kn_facts_licence_check`: `CHECK ((licence = ANY (ARRAY['open'::text, 'owner_published'::text, 'public_web'::text, 'licensed_shared'::text])))`
- CHECK `kn_facts_quote_check`: `CHECK (((quote IS NULL) OR (char_length(quote) <= 1000)))`
- CHECK `kn_facts_status_check`: `CHECK ((status = ANY (ARRAY['fact'::text, 'inference'::text, 'unknown'::text, 'disputed'::text])))`
- CHECK `kn_facts_v_text_check`: `CHECK (((v_text IS NULL) OR (char_length(v_text) <= 2000)))`
- FK `kn_facts_attr_key_fkey`: `FOREIGN KEY (attr_key) REFERENCES kn_attributes(key)`
- FK `kn_facts_document_id_fkey`: `FOREIGN KEY (document_id) REFERENCES kn_documents(id) ON DELETE SET NULL`
- FK `kn_facts_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- FK `kn_facts_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES kn_sources(id)`
- FK `kn_facts_superseded_by_fkey`: `FOREIGN KEY (superseded_by) REFERENCES kn_facts(id)`
- PK `kn_facts_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `kn_facts_attr_idx`: `kn_facts USING btree (attr_key)`
- `kn_facts_current_idx`: `kn_facts USING btree (entity_id, attr_key) WHERE (superseded_by IS NULL)`
- `kn_facts_document_idx`: `kn_facts USING btree (document_id)`
- `kn_facts_entity_idx`: `kn_facts USING btree (entity_id)`
- `kn_facts_source_idx`: `kn_facts USING btree (source_id)`
- `kn_facts_superseded_idx`: `kn_facts USING btree (superseded_by)`

## kn_identifiers

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `entity_id` | uuid | NOT NULL |  |
| `scheme` | text | NOT NULL |  |
| `value` | text | NOT NULL |  |
| `source_id` | uuid | null |  |
| `active` | boolean | NOT NULL | `true` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `quote` | text | null |  |
| `document_id` | uuid | null |  |

**Constraints**

- CHECK `kn_identifiers_quote_check`: `CHECK (((quote IS NULL) OR (char_length(quote) <= 300)))`
- CHECK `kn_identifiers_scheme_check`: `CHECK ((scheme = ANY (ARRAY['domain'::text, 'lei'::text, 'wikidata'::text, 'uk_company'::text, 'in_cin'::text, 'in_gstin'::text, 'eu_vat'::text, 'gb_vat'::text, 'duns'::text, 'linkedin_company'::text, 'crunchbase'::text, 'sec_cik'::text])))`
- CHECK `kn_identifiers_value_check`: `CHECK (((char_length(value) >= 1) AND (char_length(value) <= 200)))`
- FK `kn_identifiers_document_id_fkey`: `FOREIGN KEY (document_id) REFERENCES kn_documents(id) ON DELETE SET NULL`
- FK `kn_identifiers_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- FK `kn_identifiers_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES kn_sources(id)`
- PK `kn_identifiers_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `kn_identifiers_document_idx`: `kn_identifiers USING btree (document_id)`
- `kn_identifiers_entity_idx`: `kn_identifiers USING btree (entity_id)`
- `kn_identifiers_live_key`: `UNIQUE kn_identifiers USING btree (scheme, value) WHERE active`
- `kn_identifiers_source_idx`: `kn_identifiers USING btree (source_id)`

## kn_ingest_jobs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `target_key` | text | NOT NULL |  |
| `reason` | text | NOT NULL |  |
| `priority` | integer | NOT NULL | `0` |
| `status` | text | NOT NULL | `'queued'::text` |
| `lease_owner` | text | null |  |
| `lease_until` | timestamp with time zone | null |  |
| `attempts` | integer | NOT NULL | `0` |
| `budget_cents` | numeric | NOT NULL | `0` |
| `requests` | integer | NOT NULL | `1` |
| `last_error` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `kn_ingest_jobs_budget_cents_check`: `CHECK ((budget_cents >= (0)::numeric))`
- CHECK `kn_ingest_jobs_reason_check`: `CHECK ((reason = ANY (ARRAY['tenant_view'::text, 'seed'::text, 'refresh'::text, 'owner_request'::text])))`
- CHECK `kn_ingest_jobs_status_check`: `CHECK ((status = ANY (ARRAY['queued'::text, 'leased'::text, 'done'::text, 'failed'::text, 'skipped'::text])))`
- CHECK `kn_ingest_jobs_target_key_check`: `CHECK (((char_length(target_key) >= 1) AND (char_length(target_key) <= 2048)))`
- PK `kn_ingest_jobs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `kn_ingest_jobs_open_target`: `UNIQUE kn_ingest_jobs USING btree (target_key) WHERE (status = ANY (ARRAY['queued'::text, 'leased'::text]))`
- `kn_ingest_jobs_ready_idx`: `kn_ingest_jobs USING btree (priority DESC, created_at) WHERE (status = 'queued'::text)`

## kn_search

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `entity_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `doc` | tsvector | NOT NULL |  |
| `facets` | jsonb | NOT NULL | `'{}'::jsonb` |
| `countries` | text[] | NOT NULL | `'{}'::text[]` |
| `quality_score` | numeric | NOT NULL | `0` |
| `freshness_score` | numeric | NOT NULL | `0` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `kn_search_entity_id_fkey`: `FOREIGN KEY (entity_id) REFERENCES kn_entities(id) ON DELETE CASCADE`
- PK `kn_search_pkey`: `PRIMARY KEY (entity_id)`

**Indexes**

- `kn_search_doc_idx`: `kn_search USING gin (doc)`
- `kn_search_name_idx`: `kn_search USING btree (lower(name) text_pattern_ops)`

## kn_sources

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `kind` | text | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `licence_terms_url` | text | null |  |
| `may_share` | boolean | NOT NULL | `false` |
| `retention_days` | integer | null |  |
| `attribution_required` | boolean | NOT NULL | `false` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `kn_sources_kind_check`: `CHECK ((kind = ANY (ARRAY['own_site'::text, 'owner'::text, 'open_dataset'::text, 'licensed_feed'::text, 'public_web'::text, 'registry'::text])))`
- CHECK `kn_sources_name_check`: `CHECK (((char_length(name) >= 1) AND (char_length(name) <= 200)))`
- CHECK `kn_sources_retention_days_check`: `CHECK (((retention_days IS NULL) OR (retention_days > 0)))`
- PK `kn_sources_pkey`: `PRIMARY KEY (id)`
- UNIQUE `kn_sources_name_key`: `UNIQUE (name)`

## kn_tombstones

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `scheme` | text | NOT NULL |  |
| `value_hash` | text | NOT NULL |  |
| `reason` | text | NOT NULL |  |
| `scope` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `kn_tombstones_reason_check`: `CHECK ((reason = ANY (ARRAY['owner_removal'::text, 'person_opt_out'::text, 'legal'::text, 'abuse'::text])))`
- CHECK `kn_tombstones_scheme_check`: `CHECK ((scheme = ANY (ARRAY['domain'::text, 'email'::text, 'person'::text, 'url'::text])))`
- CHECK `kn_tombstones_scope_check`: `CHECK ((scope = ANY (ARRAY['entity'::text, 'channel'::text, 'person'::text])))`
- CHECK `kn_tombstones_value_hash_check`: `CHECK ((value_hash ~ '^[0-9a-f]{64}$'::text))`
- PK `kn_tombstones_pkey`: `PRIMARY KEY (scheme, value_hash)`

## learning_experiments

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `finding_id` | uuid | null |  |
| `subject_type` | text | NOT NULL |  |
| `subject_id` | uuid | null |  |
| `subject_snapshot` | jsonb | NOT NULL | `'{}'::jsonb` |
| `design` | text | NOT NULL |  |
| `hypothesis` | text | NOT NULL |  |
| `metric` | text | NOT NULL | `'positive'::text` |
| `predicted_direction` | text | NOT NULL |  |
| `holdout_pct` | integer | NOT NULL |  |
| `min_per_arm` | integer | NOT NULL | `20` |
| `observation_days` | integer | NOT NULL | `30` |
| `max_days` | integer | NOT NULL | `120` |
| `status` | text | NOT NULL | `'pending'::text` |
| `result` | jsonb | null |  |
| `started_at` | timestamp with time zone | null |  |
| `evaluated_at` | timestamp with time zone | null |  |
| `decided_at` | timestamp with time zone | null |  |
| `decided_by` | uuid | null |  |
| `decision_note` | text | null |  |
| `created_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `subject_key` | text | null |  |

**Constraints**

- CHECK `learning_experiments_decided`: `CHECK (((status = ANY (ARRAY['kept'::text, 'reverted'::text, 'cancelled'::text])) = (decided_at IS NOT NULL)))`
- CHECK `learning_experiments_decision_note_check`: `CHECK (((decision_note IS NULL) OR (length(decision_note) <= 600)))`
- CHECK `learning_experiments_design_check`: `CHECK ((design = ANY (ARRAY['segment'::text, 'ab'::text])))`
- CHECK `learning_experiments_design_fits`: `CHECK ((((subject_type = 'scoring_rule'::text) AND (design = 'segment'::text)) OR ((subject_type = ANY (ARRAY['memory'::text, 'habit'::text])) AND (design = 'ab'::text))))`
- CHECK `learning_experiments_holdout_pct_check`: `CHECK (((holdout_pct >= 5) AND (holdout_pct <= 50)))`
- CHECK `learning_experiments_hypothesis_check`: `CHECK (((length(hypothesis) >= 1) AND (length(hypothesis) <= 600)))`
- CHECK `learning_experiments_max_days_check`: `CHECK (((max_days >= 14) AND (max_days <= 365)))`
- CHECK `learning_experiments_metric_check`: `CHECK ((metric = ANY (ARRAY['reply'::text, 'positive'::text, 'meeting'::text, 'won'::text])))`
- CHECK `learning_experiments_min_per_arm_check`: `CHECK (((min_per_arm >= 5) AND (min_per_arm <= 1000)))`
- CHECK `learning_experiments_observation_days_check`: `CHECK (((observation_days >= 7) AND (observation_days <= 180)))`
- CHECK `learning_experiments_predicted_direction_check`: `CHECK ((predicted_direction = ANY (ARRAY['up'::text, 'down'::text])))`
- CHECK `learning_experiments_started`: `CHECK (((status = ANY (ARRAY['pending'::text, 'cancelled'::text])) OR (started_at IS NOT NULL)))`
- CHECK `learning_experiments_status_check`: `CHECK ((status = ANY (ARRAY['pending'::text, 'running'::text, 'supported'::text, 'harmful'::text, 'inconclusive'::text, 'kept'::text, 'reverted'::text, 'cancelled'::text])))`
- CHECK `learning_experiments_subject_named`: `CHECK ( CASE     WHEN (subject_type = 'habit'::text) THEN ((subject_key IS NOT NULL) AND ((length(subject_key) >= 1) AND (length(subject_key) <= 200)) AND (subject_id IS NULL))     ELSE ((subject_id IS NOT NULL) AND (subject_key IS NULL)) END)`
- CHECK `learning_experiments_subject_type_check`: `CHECK ((subject_type = ANY (ARRAY['scoring_rule'::text, 'memory'::text, 'habit'::text])))`
- FK `learning_experiments_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `learning_experiments_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `learning_experiments_finding_id_fkey`: `FOREIGN KEY (finding_id) REFERENCES learning_findings(id) ON DELETE SET NULL`
- FK `learning_experiments_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `learning_experiments_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `learning_experiments_created_by_fk_idx`: `learning_experiments USING btree (created_by)`
- `learning_experiments_decided_by_fk_idx`: `learning_experiments USING btree (decided_by)`
- `learning_experiments_finding_fk_idx`: `learning_experiments USING btree (finding_id)`
- `learning_experiments_live_idx`: `learning_experiments USING btree (started_at) WHERE (status = ANY (ARRAY['running'::text, 'supported'::text, 'harmful'::text, 'inconclusive'::text]))`
- `learning_experiments_one_open`: `UNIQUE learning_experiments USING btree (org_id, subject_type, subject_id) WHERE (status = ANY (ARRAY['pending'::text, 'running'::text, 'supported'::text, 'harmful'::text, 'inconclusive'::text]))`
- `learning_experiments_one_open_habit`: `UNIQUE learning_experiments USING btree (org_id, subject_key) WHERE ((subject_type = 'habit'::text) AND (status = ANY (ARRAY['pending'::text, 'running'::text, 'supported'::text, 'harmful'::text, 'inconclusive'::text])))`
- `learning_experiments_org_idx`: `learning_experiments USING btree (org_id, status, created_at DESC)`

**Policies**

- `admin_update`: UPDATE USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`
- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `learning_experiments_notify`
- `learning_experiments_revert_habit`
- `learning_experiments_same_org`
- `learning_experiments_touch`

## learning_findings

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `run_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `headline` | text | NOT NULL |  |
| `detail` | text | NOT NULL |  |
| `recommendation` | text | NOT NULL |  |
| `confidence` | confidence | null |  |
| `cited_opportunity_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `cited_company_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `cited_source_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `supporting_count` | integer | NOT NULL | `0` |
| `contradicting_count` | integer | NOT NULL | `0` |
| `proposal` | jsonb | null |  |
| `status` | text | NOT NULL | `'pending'::text` |
| `decided_by` | uuid | null |  |
| `decided_at` | timestamp with time zone | null |  |
| `applied_type` | text | null |  |
| `applied_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `cited_person_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `cited_query_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `cited_competitor_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `cited_theme_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |

**Constraints**

- CHECK `learning_findings_applied_type_check`: `CHECK (((applied_type IS NULL) OR (applied_type = ANY (ARRAY['scoring_rule'::text, 'memory'::text, 'discovery_query'::text, 'persona'::text, 'icp'::text]))))`
- CHECK `learning_findings_decision`: `CHECK (((status = 'pending'::text) = (decided_at IS NULL)))`
- CHECK `learning_findings_kind_check`: `CHECK ((kind = ANY (ARRAY['source_performance'::text, 'scoring_adjustment'::text, 'style_guidance'::text, 'icp_refinement'::text, 'discovery_query'::text, 'persona_fit'::text, 'outreach_angle'::text, 'contact_selection'::text, 'competitive_positioning'::text, 'product_demand'::text])))`
- CHECK `learning_findings_status_check`: `CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))`
- FK `learning_findings_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `learning_findings_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `learning_findings_run_id_fkey`: `FOREIGN KEY (run_id) REFERENCES learning_runs(id) ON DELETE CASCADE`
- PK `learning_findings_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `learning_findings_pending_idx`: `learning_findings USING btree (org_id, status, created_at DESC) WHERE (status = 'pending'::text)`
- `learning_findings_run_idx`: `learning_findings USING btree (org_id, run_id, status)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `learning_findings_same_org`
- `learning_findings_touch`

## learning_runs

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `status` | text | NOT NULL | `'requested'::text` |
| `triggered_by` | uuid | null |  |
| `trigger` | text | NOT NULL | `'manual'::text` |
| `window_start` | timestamp with time zone | NOT NULL |  |
| `window_end` | timestamp with time zone | NOT NULL |  |
| `outcomes_considered` | integer | NOT NULL | `0` |
| `decisions_considered` | integer | NOT NULL | `0` |
| `ratings_considered` | integer | NOT NULL | `0` |
| `summary` | text | null |  |
| `error` | text | null |  |
| `ai_run_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `overrides_considered` | integer | NOT NULL | `0` |
| `targets` | text[] | NOT NULL | `'{}'::text[]` |

**Constraints**

- CHECK `learning_runs_status_check`: `CHECK ((status = ANY (ARRAY['requested'::text, 'running'::text, 'ready'::text, 'insufficient'::text, 'failed'::text])))`
- CHECK `learning_runs_trigger_check`: `CHECK ((trigger = ANY (ARRAY['manual'::text, 'scheduled'::text])))`
- CHECK `learning_runs_window`: `CHECK ((window_end > window_start))`
- FK `learning_runs_ai_run_id_fkey`: `FOREIGN KEY (ai_run_id) REFERENCES ai_runs(id) ON DELETE SET NULL`
- FK `learning_runs_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `learning_runs_triggered_by_fkey`: `FOREIGN KEY (triggered_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `learning_runs_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `learning_runs_one_open_per_org`: `UNIQUE learning_runs USING btree (org_id) WHERE ((status = ANY (ARRAY['requested'::text, 'running'::text])) AND (deleted_at IS NULL))`
- `learning_runs_recent_idx`: `learning_runs USING btree (org_id, created_at DESC) WHERE (deleted_at IS NULL)`
- `learning_runs_requested_idx`: `learning_runs USING btree (created_at) WHERE ((status = 'requested'::text) AND (deleted_at IS NULL))`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `learning_runs_same_org`
- `learning_runs_touch`

## list_members

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `list_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `person_id` | uuid | null |  |
| `company_id` | uuid | null |  |
| `added_by` | uuid | null |  |
| `added_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `list_members_check`: `CHECK (((person_id IS NULL) <> (company_id IS NULL)))`
- FK `list_members_added_by_fkey`: `FOREIGN KEY (added_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `list_members_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `list_members_list_id_fkey`: `FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE CASCADE`
- FK `list_members_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `list_members_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE`

**Indexes**

- `list_members_added_by_fk_idx`: `list_members USING btree (added_by) WHERE (added_by IS NOT NULL)`
- `list_members_company_fk_idx`: `list_members USING btree (company_id) WHERE (company_id IS NOT NULL)`
- `list_members_company_unique`: `UNIQUE list_members USING btree (list_id, company_id) WHERE (company_id IS NOT NULL)`
- `list_members_org_idx`: `list_members USING btree (org_id, list_id)`
- `list_members_person_fk_idx`: `list_members USING btree (person_id) WHERE (person_id IS NOT NULL)`
- `list_members_person_unique`: `UNIQUE list_members USING btree (list_id, person_id) WHERE (person_id IS NOT NULL)`

**Policies**

- `list_members_list_id_project`: ALL USING `((list_id IS NULL) OR (EXISTS ( SELECT 1    FROM lists p   WHERE (p.id = list_members.list_id))))` WITH CHECK `((list_id IS NULL) OR (EXISTS ( SELECT 1    FROM lists p   WHERE (p.id = list_members.list_id))))`
- `list_members_member_delete`: DELETE USING `has_org_role(org_id, 'member'::org_role)`
- `list_members_member_write`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `list_members_tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `list_members_same_org`
- `list_members_workspace_check`

## lists

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `owner_id` | uuid | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `entity` | text | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `filter` | jsonb | NOT NULL | `'{}'::jsonb` |
| `source` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `lists_check`: `CHECK (((kind = 'filter'::text) OR (filter = '{}'::jsonb)))`
- CHECK `lists_entity_check`: `CHECK ((entity = ANY (ARRAY['people'::text, 'companies'::text])))`
- CHECK `lists_filter_check`: `CHECK (((jsonb_typeof(filter) = 'object'::text) AND (pg_column_size(filter) <= 4096)))`
- CHECK `lists_kind_check`: `CHECK ((kind = ANY (ARRAY['static'::text, 'filter'::text])))`
- CHECK `lists_name_check`: `CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 80)))`
- CHECK `lists_source_check`: `CHECK (((source IS NULL) OR (source = ANY (ARRAY['import'::text, 'saved_view'::text, 'assistant'::text, 'manual'::text, 'inbox'::text]))))`
- FK `lists_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `lists_owner_id_fkey`: `FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- FK `lists_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `lists_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `lists_name_unique`: `UNIQUE lists USING btree (org_id, lower(name)) WHERE (deleted_at IS NULL)`
- `lists_org_idx`: `lists USING btree (org_id, updated_at DESC) WHERE (deleted_at IS NULL)`
- `lists_owner_fk_idx`: `lists USING btree (owner_id)`
- `lists_project_idx`: `lists USING btree (project_id)`

**Policies**

- `lists_member_insert`: INSERT WITH CHECK `((owner_id = auth.uid()) AND has_org_role(org_id, 'member'::org_role))`
- `lists_owner_update`: UPDATE USING `((owner_id = auth.uid()) OR has_org_role(org_id, 'admin'::org_role))` WITH CHECK `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `lists_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `lists_tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `lists_fill_project`
- `lists_same_org`

## mailboxes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `email` | text | NOT NULL |  |
| `display_name` | text | null |  |
| `oauth_token_enc` | text | null |  |
| `refresh_token_enc` | text | null |  |
| `daily_limit` | integer | NOT NULL | `50` |
| `sent_today` | integer | NOT NULL | `0` |
| `health_score` | integer | null |  |
| `warmup_stage` | text | null |  |
| `status` | text | NOT NULL | `'connected'::text` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `sent_today_on` | date | null |  |
| `token_expires_at` | timestamp with time zone | null |  |
| `last_sync_at` | timestamp with time zone | null |  |
| `sync_cursor` | text | null |  |
| `last_error` | text | null |  |
| `warmup_started_at` | timestamp with time zone | null | `now()` |
| `warmup_target` | integer | null |  |
| `domain_status` | text | null |  |
| `domain_report` | jsonb | null |  |
| `domain_checked_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `mailboxes_daily_limit_range`: `CHECK (((daily_limit >= 1) AND (daily_limit <= 500)))`
- CHECK `mailboxes_domain_status_check`: `CHECK ((domain_status = ANY (ARRAY['pass'::text, 'warn'::text, 'fail'::text])))`
- CHECK `mailboxes_health_score_check`: `CHECK (((health_score >= 0) AND (health_score <= 100)))`
- CHECK `mailboxes_provider_check`: `CHECK ((provider = ANY (ARRAY['gmail'::text, 'outlook'::text, 'smtp'::text])))`
- CHECK `mailboxes_status_check`: `CHECK ((status = ANY (ARRAY['connected'::text, 'disconnected'::text])))`
- FK `mailboxes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `mailboxes_pkey`: `PRIMARY KEY (id)`
- UNIQUE `mailboxes_org_id_email_key`: `UNIQUE (org_id, email)`

**Policies**

- `mailboxes_delete`: DELETE USING `has_org_role(org_id, 'admin'::org_role)`
- `mailboxes_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `mailboxes_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `mailboxes_guard_safety`
- `mailboxes_touch`

## memberships

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `role` | org_role | NOT NULL | `'member'::org_role` |
| `invited_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- FK `memberships_invited_by_fkey`: `FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `memberships_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `memberships_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `memberships_pkey`: `PRIMARY KEY (id)`
- UNIQUE `memberships_org_id_user_id_key`: `UNIQUE (org_id, user_id)`

**Indexes**

- `memberships_user_idx`: `memberships USING btree (user_id, org_id)`

**Policies**

- `membership_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `membership_write`: ALL USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`

**Triggers**

- `memberships_guard_owner`
- `memberships_notify_joined`
- `memberships_revoke_agents`
- `memberships_seat_limit`
- `memberships_touch`

## memories

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `scope` | memory_scope | NOT NULL |  |
| `scope_id` | uuid | null |  |
| `kind` | text | NOT NULL | `'durable'::text` |
| `key` | text | null |  |
| `content` | text | NOT NULL |  |
| `source` | text | NOT NULL | `'user'::text` |
| `confidence` | confidence | null |  |
| `created_by` | uuid | null |  |
| `expires_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `source_type` | text | NOT NULL | `'text'::text` |
| `tags` | text[] | NOT NULL | `'{}'::text[]` |
| `source_url` | text | null |  |
| `source_label` | text | null |  |
| `truncated` | boolean | NOT NULL | `false` |
| `origin` | text | NOT NULL | `'stated'::text` |
| `category` | text | null |  |
| `risk` | text | NOT NULL | `'low'::text` |
| `status` | text | NOT NULL | `'active'::text` |
| `applies_to` | text[] | NOT NULL | `'{}'::text[]` |
| `support` | integer | NOT NULL | `0` |
| `contradicts` | integer | NOT NULL | `0` |
| `last_reinforced_at` | timestamp with time zone | null |  |
| `last_applied_at` | timestamp with time zone | null |  |
| `shared_at` | timestamp with time zone | null |  |
| `promoted_from` | uuid | null |  |

**Constraints**

- CHECK `memories_category_check`: `CHECK (((category IS NULL) OR (category = ANY (ARRAY['writing_style'::text, 'output_format'::text, 'research'::text, 'targeting'::text, 'workflow'::text, 'context'::text, 'interface'::text]))))`
- CHECK `memories_contradicts_check`: `CHECK ((contradicts >= 0))`
- CHECK `memories_kind_check`: `CHECK ((kind = ANY (ARRAY['durable'::text, 'conversational'::text])))`
- CHECK `memories_origin_check`: `CHECK ((origin = ANY (ARRAY['stated'::text, 'learned'::text, 'promoted'::text])))`
- CHECK `memories_risk_check`: `CHECK ((risk = ANY (ARRAY['low'::text, 'high'::text])))`
- CHECK `memories_scope_id_presence`: `CHECK (((scope = 'organization'::memory_scope) = (scope_id IS NULL)))`
- CHECK `memories_shared_is_personal`: `CHECK (((shared_at IS NULL) OR (scope = 'user'::memory_scope)))`
- CHECK `memories_source_check`: `CHECK ((source = ANY (ARRAY['user'::text, 'derived'::text])))`
- CHECK `memories_source_type_check`: `CHECK ((source_type = ANY (ARRAY['text'::text, 'url'::text, 'file'::text, 'image'::text])))`
- CHECK `memories_status_check`: `CHECK ((status = ANY (ARRAY['proposed'::text, 'active'::text, 'paused'::text, 'rejected'::text])))`
- CHECK `memories_support_check`: `CHECK ((support >= 0))`
- FK `memories_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `memories_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `memories_promoted_from_fkey`: `FOREIGN KEY (promoted_from) REFERENCES memories(id) ON DELETE SET NULL`
- PK `memories_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `memories_retrieval_idx`: `memories USING btree (org_id, scope, scope_id) WHERE ((deleted_at IS NULL) AND (status = 'active'::text))`
- `memories_tags_idx`: `memories USING gin (tags) WHERE (deleted_at IS NULL)`

**Policies**

- `memories_project_access`: ALL USING `(((scope)::text <> 'project'::text) OR (scope_id IN ( SELECT accessible_project_ids() AS accessible_project_ids)))` WITH CHECK `(((scope)::text <> 'project'::text) OR (scope_id IN ( SELECT accessible_project_ids() AS accessible_project_ids)))`
- `memories_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((scope <> 'user'::memory_scope) OR (scope_id = auth.uid()) OR ((shared_at IS NOT NULL) AND has_org_role(org_id, 'admin'::org_role))))`
- `memories_subject_project`: ALL USING ` CASE (scope)::text     WHEN 'opportunity'::text THEN (EXISTS ( SELECT 1        FROM opportunities p       WHERE (p.id = memories.scope_id)))     WHEN 'product'::text THEN (EXISTS ( SELECT 1        FROM products p       WHERE (p.id = memories.scope_id)))     ELSE true END` WITH CHECK ` CASE (scope)::text     WHEN 'opportunity'::text THEN (EXISTS ( SELECT 1        FROM opportunities p       WHERE (p.id = memories.scope_id)))     WHEN 'product'::text THEN (EXISTS ( SELECT 1        FROM products p       WHERE (p.id = memories.scope_id)))     ELSE true END`
- `memories_write_own`: ALL USING `((scope = 'user'::memory_scope) AND (scope_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((scope = 'user'::memory_scope) AND (scope_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `memories_write_shared`: ALL USING `((scope <> 'user'::memory_scope) AND has_org_role(org_id, 'member'::org_role))` WITH CHECK `((scope <> 'user'::memory_scope) AND has_org_role(org_id, 'member'::org_role))`

**Triggers**

- `memories_experiments`
- `memories_origin`
- `memories_same_org`
- `memories_touch`

## memory_evidence

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `memory_id` | uuid | NOT NULL |  |
| `signal_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `memory_evidence_memory_id_fkey`: `FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE`
- FK `memory_evidence_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `memory_evidence_signal_id_fkey`: `FOREIGN KEY (signal_id) REFERENCES preference_signals(id) ON DELETE CASCADE`
- FK `memory_evidence_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `memory_evidence_pkey`: `PRIMARY KEY (memory_id, signal_id)`

**Policies**

- `memory_evidence_delete`: DELETE USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `memory_evidence_own`: SELECT USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`

## merge_candidates

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_a_id` | uuid | NOT NULL |  |
| `company_b_id` | uuid | NOT NULL |  |
| `matched_on` | text | NOT NULL |  |
| `confidence` | confidence | NOT NULL |  |
| `detail` | jsonb | NOT NULL | `'{}'::jsonb` |
| `status` | text | NOT NULL | `'pending'::text` |
| `decided_by` | uuid | null |  |
| `decided_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `merge_candidates_distinct`: `CHECK ((company_a_id <> company_b_id))`
- CHECK `merge_candidates_matched_on_check`: `CHECK ((matched_on = ANY (ARRAY['provider_id'::text, 'domain'::text, 'redirect'::text, 'normalized_name'::text, 'name_and_country'::text])))`
- CHECK `merge_candidates_status_check`: `CHECK ((status = ANY (ARRAY['pending'::text, 'merged'::text, 'rejected'::text])))`
- FK `merge_candidates_company_a_id_fkey`: `FOREIGN KEY (company_a_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `merge_candidates_company_b_id_fkey`: `FOREIGN KEY (company_b_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `merge_candidates_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `merge_candidates_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `merge_candidates_pkey`: `PRIMARY KEY (id)`
- UNIQUE `merge_candidates_org_id_company_a_id_company_b_id_key`: `UNIQUE (org_id, company_a_id, company_b_id)`

**Indexes**

- `merge_candidates_pending_idx`: `merge_candidates USING btree (org_id, created_at DESC) WHERE (status = 'pending'::text)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `merge_candidates_same_org`
- `merge_candidates_touch`

## message_events

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `message_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `payload` | jsonb | NOT NULL | `'{}'::jsonb` |
| `occurred_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `message_events_kind_check`: `CHECK ((kind = ANY (ARRAY['delivered'::text, 'bounced'::text, 'opened'::text, 'clicked'::text, 'replied'::text, 'complained'::text, 'unsubscribed'::text, 'failed'::text])))`
- FK `message_events_message_id_fkey`: `FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE`
- FK `message_events_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `message_events_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `message_events_lookup_idx`: `message_events USING btree (org_id, message_id, kind)`
- `message_events_message_idx`: `message_events USING btree (message_id)`

**Policies**

- `message_events_message_id_project`: ALL USING `((message_id IS NULL) OR (EXISTS ( SELECT 1    FROM messages p   WHERE (p.id = message_events.message_id))))` WITH CHECK `((message_id IS NULL) OR (EXISTS ( SELECT 1    FROM messages p   WHERE (p.id = message_events.message_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `message_events_project_activity`
- `message_events_touch`

## message_unsubscribe_tokens

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `message_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `token` | uuid | NOT NULL | `gen_random_uuid()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `message_unsubscribe_tokens_message_id_fkey`: `FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE`
- FK `message_unsubscribe_tokens_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `message_unsubscribe_tokens_pkey`: `PRIMARY KEY (message_id)`
- UNIQUE `message_unsubscribe_tokens_token_key`: `UNIQUE (token)`

**Policies**

- `no_session_access`: ALL USING `false` WITH CHECK `false`

## messages

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `enrollment_id` | uuid | null |  |
| `step_id` | uuid | null |  |
| `mailbox_id` | uuid | null |  |
| `thread_id` | uuid | null |  |
| `direction` | text | NOT NULL |  |
| `subject` | text | null |  |
| `body_html` | text | null |  |
| `body_text` | text | null |  |
| `ai_generated` | boolean | NOT NULL | `false` |
| `approved_by` | uuid | null |  |
| `evidence_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `scheduled_at` | timestamp with time zone | null |  |
| `sent_at` | timestamp with time zone | null |  |
| `provider_message_id` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `message_id_header` | text | null |  |
| `in_reply_to` | text | null |  |
| `from_email` | text | null |  |
| `to_email` | text | null |  |
| `error` | text | null |  |
| `outreach_angle` | text | null |  |
| `opportunity_id` | uuid | null |  |
| `contact_fit_id` | uuid | null |  |
| `send_attempted_at` | timestamp with time zone | null |  |
| `edited_by` | uuid | null |  |
| `edited_at` | timestamp with time zone | null |  |
| `original_subject` | text | null |  |
| `original_body_text` | text | null |  |
| `rejected_by` | uuid | null |  |
| `rejected_at` | timestamp with time zone | null |  |
| `rejection_reason` | text | null |  |
| `applied_memory_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `not_before` | timestamp with time zone | null |  |
| `wait_reason` | text | null |  |

**Constraints**

- CHECK `messages_direction_check`: `CHECK ((direction = ANY (ARRAY['outbound'::text, 'inbound'::text])))`
- CHECK `messages_rejection_reason_check`: `CHECK (((rejection_reason IS NULL) OR (length(rejection_reason) <= 500)))`
- CHECK `messages_sent_has_provider_id`: `CHECK (((direction <> 'outbound'::text) OR (sent_at IS NULL) OR (provider_message_id IS NOT NULL)))`
- FK `messages_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `messages_contact_fit_id_fkey`: `FOREIGN KEY (contact_fit_id) REFERENCES contact_fit_scores(id) ON DELETE SET NULL`
- FK `messages_edited_by_fkey`: `FOREIGN KEY (edited_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `messages_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE SET NULL`
- FK `messages_mailbox_id_fkey`: `FOREIGN KEY (mailbox_id) REFERENCES mailboxes(id) ON DELETE SET NULL`
- FK `messages_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE SET NULL`
- FK `messages_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `messages_rejected_by_fkey`: `FOREIGN KEY (rejected_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `messages_step_id_fkey`: `FOREIGN KEY (step_id) REFERENCES sequence_steps(id) ON DELETE SET NULL`
- FK `messages_thread_id_fkey`: `FOREIGN KEY (thread_id) REFERENCES threads(id) ON DELETE SET NULL`
- PK `messages_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `messages_angle_idx`: `messages USING btree (org_id, outreach_angle, sent_at DESC) WHERE ((outreach_angle IS NOT NULL) AND (sent_at IS NOT NULL))`
- `messages_awaiting_approval_idx`: `messages USING btree (org_id, created_at DESC) WHERE ((direction = 'outbound'::text) AND (sent_at IS NULL) AND (scheduled_at IS NULL) AND (deleted_at IS NULL))`
- `messages_one_per_enrollment_step`: `UNIQUE messages USING btree (enrollment_id, step_id) WHERE ((direction = 'outbound'::text) AND (enrollment_id IS NOT NULL) AND (step_id IS NOT NULL) AND (deleted_at IS NULL))`
- `messages_opportunity_fk_idx`: `messages USING btree (opportunity_id)`
- `messages_opportunity_idx`: `messages USING btree (org_id, opportunity_id, created_at DESC) WHERE (opportunity_id IS NOT NULL)`
- `messages_scheduled_idx`: `messages USING btree (scheduled_at) WHERE ((direction = 'outbound'::text) AND (sent_at IS NULL) AND (deleted_at IS NULL))`
- `messages_sendable_idx`: `messages USING btree (scheduled_at) WHERE ((direction = 'outbound'::text) AND (sent_at IS NULL) AND (error IS NULL) AND (deleted_at IS NULL))`
- `messages_step_fk_idx`: `messages USING btree (step_id)`
- `messages_thread_created_idx`: `messages USING btree (thread_id, created_at)`
- `messages_thread_idx`: `messages USING btree (org_id, thread_id, created_at)`

**Policies**

- `messages_enrollment_id_project`: ALL USING `((enrollment_id IS NULL) OR (EXISTS ( SELECT 1    FROM enrollments p   WHERE (p.id = messages.enrollment_id))))` WITH CHECK `((enrollment_id IS NULL) OR (EXISTS ( SELECT 1    FROM enrollments p   WHERE (p.id = messages.enrollment_id))))`
- `messages_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = messages.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = messages.opportunity_id))))`
- `messages_step_id_project`: ALL USING `((step_id IS NULL) OR (EXISTS ( SELECT 1    FROM sequence_steps p   WHERE (p.id = messages.step_id))))` WITH CHECK `((step_id IS NULL) OR (EXISTS ( SELECT 1    FROM sequence_steps p   WHERE (p.id = messages.step_id))))`
- `messages_thread_id_project`: ALL USING `((thread_id IS NULL) OR (EXISTS ( SELECT 1    FROM threads p   WHERE (p.id = messages.thread_id))))` WITH CHECK `((thread_id IS NULL) OR (EXISTS ( SELECT 1    FROM threads p   WHERE (p.id = messages.thread_id))))`
- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `messages_demand_erasure`
- `messages_guard_integrity`
- `messages_issue_unsubscribe_token`
- `messages_notify_reply`
- `messages_project_activity`
- `messages_same_org`
- `messages_touch`

## notification_preferences

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `daily_digest` | boolean | NOT NULL | `true` |
| `digest_hour` | smallint | NOT NULL | `8` |
| `timezone` | text | NOT NULL | `'UTC'::text` |
| `last_digest_on` | date | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `exchange_alerts` | text | NOT NULL | `'digest'::text` |
| `exchange_alert_category_ids` | uuid[] | NOT NULL | `'{}'::uuid[]` |
| `exchange_emails` | boolean | NOT NULL | `true` |
| `quiet_start_hour` | smallint | null |  |
| `quiet_end_hour` | smallint | null |  |
| `last_exchange_digest_on` | date | null |  |
| `assignment_emails` | boolean | NOT NULL | `true` |
| `muted_categories` | text[] | NOT NULL | `'{}'::text[]` |

**Constraints**

- CHECK `notification_preferences_digest_hour_check`: `CHECK (((digest_hour >= 0) AND (digest_hour <= 23)))`
- CHECK `notification_preferences_exchange_alerts_check`: `CHECK ((exchange_alerts = ANY (ARRAY['off'::text, 'digest'::text, 'instant'::text])))`
- CHECK `notification_preferences_quiet_end_hour_check`: `CHECK (((quiet_end_hour IS NULL) OR ((quiet_end_hour >= 0) AND (quiet_end_hour <= 23))))`
- CHECK `notification_preferences_quiet_start_hour_check`: `CHECK (((quiet_start_hour IS NULL) OR ((quiet_start_hour >= 0) AND (quiet_start_hour <= 23))))`
- CHECK `notification_preferences_timezone_check`: `CHECK (((length(timezone) >= 1) AND (length(timezone) <= 64)))`
- FK `notification_preferences_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `notification_preferences_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `notification_preferences_pkey`: `PRIMARY KEY (org_id, user_id)`

**Policies**

- `notification_preferences_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND has_org_role(org_id, 'viewer'::org_role))`

**Triggers**

- `notification_preferences_touch`

## notifications

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `category` | text | NOT NULL |  |
| `priority` | text | NOT NULL |  |
| `title` | text | NOT NULL |  |
| `body` | text | null |  |
| `href` | text | NOT NULL |  |
| `subject_type` | text | null |  |
| `subject_id` | uuid | null |  |
| `group_key` | text | null |  |
| `dedupe_key` | text | NOT NULL |  |
| `actor_id` | uuid | null |  |
| `read_at` | timestamp with time zone | null |  |
| `archived_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `emailed_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `notifications_body_check`: `CHECK (((body IS NULL) OR (length(body) <= 600)))`
- CHECK `notifications_category_check`: `CHECK ((category = ANY (ARRAY['for_you'::text, 'replies'::text, 'opportunities'::text, 'team'::text, 'system'::text])))`
- CHECK `notifications_href_check`: `CHECK ((href ~ '^/'::text))`
- CHECK `notifications_kind_check`: `CHECK ((kind = ANY (ARRAY['join_requested'::text, 'reply_received'::text, 'hot_opportunity'::text, 'assigned'::text, 'member_joined'::text, 'quota_warning'::text, 'quota_reached'::text, 'experiment_verdict'::text, 'score_drift'::text])))`
- CHECK `notifications_priority_check`: `CHECK ((priority = ANY (ARRAY['action'::text, 'important'::text, 'fyi'::text])))`
- CHECK `notifications_subject_type_check`: `CHECK (((subject_type IS NULL) OR (subject_type = ANY (ARRAY['join_request'::text, 'thread'::text, 'opportunity'::text, 'membership'::text, 'usage'::text, 'experiment'::text, 'score_health'::text]))))`
- CHECK `notifications_title_check`: `CHECK (((length(title) >= 1) AND (length(title) <= 300)))`
- FK `notifications_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `notifications_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `notifications_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `notifications_pkey`: `PRIMARY KEY (id)`
- UNIQUE `notifications_dedupe_key_key`: `UNIQUE (dedupe_key)`

**Indexes**

- `notifications_actor_fk_idx`: `notifications USING btree (actor_id)`
- `notifications_org_fk_idx`: `notifications USING btree (org_id)`
- `notifications_quota_unemailed_idx`: `notifications USING btree (created_at) WHERE ((emailed_at IS NULL) AND (kind = ANY (ARRAY['quota_warning'::text, 'quota_reached'::text])))`
- `notifications_subject_idx`: `notifications USING btree (subject_type, subject_id)`
- `notifications_unread_idx`: `notifications USING btree (user_id, org_id, priority) WHERE ((read_at IS NULL) AND (archived_at IS NULL))`
- `notifications_user_idx`: `notifications USING btree (user_id, org_id, created_at DESC)`

**Policies**

- `notifications_own`: SELECT USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`

## opportunities

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `primary_person_id` | uuid | null |  |
| `priority` | opportunity_priority | NOT NULL | `'watch'::opportunity_priority` |
| `priority_reason` | text | NOT NULL |  |
| `status` | opportunity_status | NOT NULL | `'discovered'::opportunity_status` |
| `owner_id` | uuid | null |  |
| `why_this_company` | text | null |  |
| `identified_problem` | text | null |  |
| `potential_gap` | text | null |  |
| `why_now` | text | null |  |
| `current_approach` | text | null |  |
| `potential_use_case` | text | null |  |
| `outreach_angle` | text | null |  |
| `confidence` | confidence | null |  |
| `first_seen_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `discovered_via` | text | NOT NULL | `'manual'::text` |
| `last_scored_at` | timestamp with time zone | null |  |
| `why_this_person` | text | null |  |
| `contact_selected_at` | timestamp with time zone | null |  |
| `contact_selected_by` | text | NOT NULL | `'system'::text` |
| `priority_set_by` | text | NOT NULL | `'system'::text` |
| `crm_sync_requested_at` | timestamp with time zone | null |  |
| `contacts_sought_at` | timestamp with time zone | null |  |
| `next_step` | text | null |  |
| `next_step_due_at` | timestamp with time zone | null |  |
| `next_step_set_by` | uuid | null |  |
| `next_step_set_at` | timestamp with time zone | null |  |
| `estimated_value_cents` | bigint | null |  |
| `estimated_value_currency` | text | NOT NULL | `'USD'::text` |
| `why_now_written_at` | timestamp with time zone | null |  |
| `origin` | text | NOT NULL | `'engine'::text` |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `opportunities_contact_selected_by_check`: `CHECK ((contact_selected_by = ANY (ARRAY['system'::text, 'user'::text])))`
- CHECK `opportunities_estimated_value_cents_check`: `CHECK (((estimated_value_cents IS NULL) OR ((estimated_value_cents >= 0) AND (estimated_value_cents <= '100000000000'::bigint))))`
- CHECK `opportunities_estimated_value_currency_check`: `CHECK ((estimated_value_currency ~ '^[A-Z]{3}$'::text))`
- CHECK `opportunities_next_step_check`: `CHECK (((next_step IS NULL) OR ((length(next_step) >= 1) AND (length(next_step) <= 280))))`
- CHECK `opportunities_origin_check`: `CHECK ((origin = ANY (ARRAY['engine'::text, 'import'::text, 'exchange'::text])))`
- CHECK `opportunities_priority_set_by_check`: `CHECK ((priority_set_by = ANY (ARRAY['system'::text, 'user'::text])))`
- FK `opportunities_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `opportunities_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE SET NULL`
- FK `opportunities_next_step_set_by_fkey`: `FOREIGN KEY (next_step_set_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `opportunities_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `opportunities_owner_id_fkey`: `FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `opportunities_primary_person_id_fkey`: `FOREIGN KEY (primary_person_id) REFERENCES people(id) ON DELETE SET NULL`
- FK `opportunities_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `opportunities_pkey`: `PRIMARY KEY (id)`
- UNIQUE `opportunities_org_id_company_id_icp_id_key`: `UNIQUE NULLS NOT DISTINCT (org_id, company_id, icp_id)`

**Indexes**

- `opportunities_company_fk_idx`: `opportunities USING btree (company_id)`
- `opportunities_contacts_unsought_idx`: `opportunities USING btree (org_id, priority) WHERE ((contacts_sought_at IS NULL) AND (deleted_at IS NULL))`
- `opportunities_crm_sync_requested_idx`: `opportunities USING btree (crm_sync_requested_at) WHERE ((crm_sync_requested_at IS NOT NULL) AND (deleted_at IS NULL))`
- `opportunities_exchange_origin_idx`: `opportunities USING btree (org_id) WHERE (origin = 'exchange'::text)`
- `opportunities_next_step_due_idx`: `opportunities USING btree (org_id, next_step_due_at) WHERE ((next_step_due_at IS NOT NULL) AND (deleted_at IS NULL))`
- `opportunities_owner_idx`: `opportunities USING btree (org_id, owner_id, status) WHERE (deleted_at IS NULL)`
- `opportunities_priority_idx`: `opportunities USING btree (org_id, priority, first_seen_at DESC) WHERE (deleted_at IS NULL)`
- `opportunities_project_idx`: `opportunities USING btree (project_id)`

**Policies**

- `opportunities_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `opportunities_fill_project`
- `opportunities_mark_exchange_company`
- `opportunities_moved_to_exchange`
- `opportunities_notify`
- `opportunities_origin_permanent`
- `opportunities_outbound`
- `opportunities_project_activity`
- `opportunities_same_org`
- `opportunities_stop_outreach`
- `opportunities_touch`

## opportunity_scores

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | NOT NULL |  |
| `model_version` | text | NOT NULL |  |
| `score` | integer | NOT NULL |  |
| `icp_fit` | integer | null |  |
| `problem_severity` | integer | null |  |
| `evidence_strength` | integer | null |  |
| `trigger_strength` | integer | null |  |
| `trigger_freshness` | integer | null |  |
| `buying_likelihood` | integer | null |  |
| `product_relevance` | integer | null |  |
| `decision_maker_accessibility` | integer | null |  |
| `confidence` | confidence | null |  |
| `explanation` | text | NOT NULL |  |
| `computed_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `model_score` | integer | null |  |
| `rule_trace` | jsonb | NOT NULL | `'[]'::jsonb` |
| `prompt_version` | text | null |  |
| `icp_version_id` | uuid | null |  |
| `rules_version` | text | null |  |
| `computed_reason` | text | null |  |
| `model_priority` | text | null |  |

**Constraints**

- CHECK `opportunity_scores_buying_likelihood_check`: `CHECK (((buying_likelihood >= 0) AND (buying_likelihood <= 100)))`
- CHECK `opportunity_scores_computed_reason_check`: `CHECK (((computed_reason IS NULL) OR (computed_reason = ANY (ARRAY['initial'::text, 'new_evidence'::text, 'rule_change'::text, 'icp_change'::text, 'manual'::text, 'scheduled'::text]))))`
- CHECK `opportunity_scores_decision_maker_accessibility_check`: `CHECK (((decision_maker_accessibility >= 0) AND (decision_maker_accessibility <= 100)))`
- CHECK `opportunity_scores_evidence_strength_check`: `CHECK (((evidence_strength >= 0) AND (evidence_strength <= 100)))`
- CHECK `opportunity_scores_icp_fit_check`: `CHECK (((icp_fit >= 0) AND (icp_fit <= 100)))`
- CHECK `opportunity_scores_model_priority_check`: `CHECK (((model_priority IS NULL) OR (model_priority = ANY (ARRAY['hot'::text, 'warm'::text, 'watch'::text, 'ignore'::text]))))`
- CHECK `opportunity_scores_model_score_check`: `CHECK (((model_score >= 0) AND (model_score <= 100)))`
- CHECK `opportunity_scores_problem_severity_check`: `CHECK (((problem_severity >= 0) AND (problem_severity <= 100)))`
- CHECK `opportunity_scores_product_relevance_check`: `CHECK (((product_relevance >= 0) AND (product_relevance <= 100)))`
- CHECK `opportunity_scores_score_check`: `CHECK (((score >= 0) AND (score <= 100)))`
- CHECK `opportunity_scores_trigger_freshness_check`: `CHECK (((trigger_freshness >= 0) AND (trigger_freshness <= 100)))`
- CHECK `opportunity_scores_trigger_strength_check`: `CHECK (((trigger_strength >= 0) AND (trigger_strength <= 100)))`
- FK `opportunity_scores_icp_version_id_fkey`: `FOREIGN KEY (icp_version_id) REFERENCES icp_versions(id) ON DELETE SET NULL`
- FK `opportunity_scores_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE`
- FK `opportunity_scores_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `opportunity_scores_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `opportunity_scores_current_idx`: `opportunity_scores USING btree (org_id, opportunity_id, computed_at DESC)`
- `opportunity_scores_drift_idx`: `opportunity_scores USING btree (org_id, model_version, computed_at DESC)`
- `opportunity_scores_opportunity_fk_idx`: `opportunity_scores USING btree (opportunity_id)`
- `opportunity_scores_prompt_drift_idx`: `opportunity_scores USING btree (org_id, prompt_version, computed_at DESC) WHERE (prompt_version IS NOT NULL)`

**Policies**

- `opportunity_scores_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = opportunity_scores.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = opportunity_scores.opportunity_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `opportunity_scores_same_org`
- `opportunity_scores_touch`

## organizations

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `name` | text | NOT NULL |  |
| `slug` | text | NOT NULL |  |
| `plan_id` | text | null | `'free'::text` |
| `trial_ends_at` | timestamp with time zone | null |  |
| `settings` | jsonb | NOT NULL | `'{}'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `min_days_between_contacts` | integer | NOT NULL | `2` |
| `max_sends_per_contact_30d` | integer | NOT NULL | `6` |
| `max_contacts_per_company` | integer | NOT NULL | `3` |
| `max_sends_per_day` | integer | null |  |
| `contact_retention_days` | integer | null |  |
| `onboarding_step` | text | NOT NULL | `'you'::text` |
| `onboarding_completed_at` | timestamp with time zone | null |  |
| `goals` | text[] | NOT NULL | `'{}'::text[]` |
| `primary_domain` | text | null |  |
| `is_discoverable` | boolean | NOT NULL | `true` |
| `workspace_kind` | text | NOT NULL | `'company'::text` |
| `purpose` | text | NOT NULL | `'seller'::text` |
| `objectives` | text[] | NOT NULL | `'{}'::text[]` |
| `assistant_permissions` | jsonb | NOT NULL | `'{"draft": true, "organize": true, "spend_without_asking": 5}'::jsonb` |
| `industry` | text | null |  |
| `company_size` | text | null |  |
| `business_type` | text | null |  |

**Constraints**

- CHECK `organizations_assistant_permissions_shape`: `CHECK (((jsonb_typeof(assistant_permissions) = 'object'::text) AND (pg_column_size(assistant_permissions) <= 1024)))`
- CHECK `organizations_business_type_check`: `CHECK (((business_type IS NULL) OR (business_type = ANY (ARRAY['saas'::text, 'manufacturer'::text, 'distributor'::text, 'reseller'::text, 'marketplace'::text, 'agency'::text, 'consultancy'::text, 'professional_services'::text, 'hardware'::text, 'ecommerce'::text, 'retail'::text, 'staffing'::text, 'nonprofit'::text, 'public_sector'::text, 'investor'::text, 'other'::text]))))`
- CHECK `organizations_company_size_check`: `CHECK (((company_size IS NULL) OR (company_size = ANY (ARRAY['1'::text, '2-10'::text, '11-50'::text, '51-200'::text, '201-500'::text, '501-1000'::text, '1001-5000'::text, '5001+'::text]))))`
- CHECK `organizations_contact_retention_days_check`: `CHECK (((contact_retention_days IS NULL) OR (contact_retention_days >= 30)))`
- CHECK `organizations_goals_known`: `CHECK (((cardinality(goals) <= 2) AND (goals <@ ARRAY['discover'::text, 'qualify'::text, 'enrich'::text, 'reach_out'::text, 'learn'::text])))`
- CHECK `organizations_industry_check`: `CHECK (((industry IS NULL) OR (industry = ANY (ARRAY['software'::text, 'fintech'::text, 'crypto'::text, 'cybersecurity'::text, 'ai_ml'::text, 'electronics'::text, 'semiconductors'::text, 'telecom'::text, 'ecommerce_retail'::text, 'consumer_goods'::text, 'manufacturing'::text, 'industrial_automation'::text, 'automotive'::text, 'aerospace_defense'::text, 'energy'::text, 'climate'::text, 'logistics'::text, 'real_estate'::text, 'construction'::text, 'healthcare'::text, 'biotech_pharma'::text, 'medical_devices'::text, 'financial_services'::text, 'insurance'::text, 'education'::text, 'media'::text, 'gaming'::text, 'travel_hospitality'::text, 'food_agriculture'::text, 'professional_services'::text, 'staffing_hr'::text, 'legal'::text, 'government'::text, 'nonprofit'::text, 'other'::text]))))`
- CHECK `organizations_max_contacts_per_company_check`: `CHECK ((max_contacts_per_company >= 1))`
- CHECK `organizations_max_sends_per_contact_30d_check`: `CHECK ((max_sends_per_contact_30d >= 0))`
- CHECK `organizations_max_sends_per_day_check`: `CHECK (((max_sends_per_day IS NULL) OR (max_sends_per_day >= 0)))`
- CHECK `organizations_min_days_between_contacts_check`: `CHECK ((min_days_between_contacts >= 0))`
- CHECK `organizations_objectives_known`: `CHECK (((cardinality(objectives) <= 8) AND (objectives <@ ARRAY['find_customers'::text, 'research'::text, 'work_list'::text, 'find_contacts'::text, 'write_outreach'::text, 'whats_working'::text, 'buy'::text, 'sell'::text])))`
- CHECK `organizations_onboarding_step_check`: `CHECK ((onboarding_step = ANY (ARRAY['you'::text, 'company'::text, 'goals'::text, 'icp'::text, 'sources'::text, 'building'::text, 'review'::text, 'done'::text])))`
- CHECK `organizations_purpose_check`: `CHECK ((purpose = ANY (ARRAY['seller'::text, 'buyer'::text, 'both'::text])))`
- CHECK `organizations_workspace_kind_check`: `CHECK ((workspace_kind = ANY (ARRAY['company'::text, 'personal'::text])))`
- FK `organizations_plan_fk`: `FOREIGN KEY (plan_id) REFERENCES plans(id)`
- PK `organizations_pkey`: `PRIMARY KEY (id)`
- UNIQUE `organizations_slug_key`: `UNIQUE (slug)`

**Indexes**

- `organizations_domain_idx`: `organizations USING btree (primary_domain) WHERE ((primary_domain IS NOT NULL) AND is_discoverable AND (deleted_at IS NULL))`
- `organizations_onboarding_idx`: `organizations USING btree (onboarding_step) WHERE (onboarding_completed_at IS NULL)`

**Policies**

- `org_read`: SELECT USING `(id IN ( SELECT user_org_ids() AS user_org_ids))`
- `org_write`: UPDATE USING `has_org_role(id, 'admin'::org_role)` WITH CHECK `has_org_role(id, 'admin'::org_role)`

**Triggers**

- `organizations_default_project`
- `organizations_guard_reserved`
- `organizations_touch`

## outbound_deliveries

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `endpoint_id` | uuid | NOT NULL |  |
| `event` | text | NOT NULL |  |
| `opportunity_id` | uuid | null |  |
| `dedupe_key` | text | NOT NULL |  |
| `status` | text | NOT NULL | `'pending'::text` |
| `attempts` | integer | NOT NULL | `0` |
| `next_attempt_at` | timestamp with time zone | NOT NULL | `now()` |
| `response_status` | integer | null |  |
| `error` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `delivered_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `outbound_deliveries_dedupe_key_check`: `CHECK (((length(dedupe_key) >= 1) AND (length(dedupe_key) <= 200)))`
- CHECK `outbound_deliveries_error_check`: `CHECK (((error IS NULL) OR (length(error) <= 500)))`
- CHECK `outbound_deliveries_event_check`: `CHECK ((event = ANY (ARRAY['opportunity.hot'::text, 'digest.daily'::text])))`
- CHECK `outbound_deliveries_status_check`: `CHECK ((status = ANY (ARRAY['pending'::text, 'delivered'::text, 'failed'::text])))`
- CHECK `outbound_deliveries_subject`: `CHECK (((event = 'opportunity.hot'::text) = (opportunity_id IS NOT NULL)))`
- FK `outbound_deliveries_endpoint_id_fkey`: `FOREIGN KEY (endpoint_id) REFERENCES outbound_endpoints(id) ON DELETE CASCADE`
- FK `outbound_deliveries_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE`
- FK `outbound_deliveries_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `outbound_deliveries_pkey`: `PRIMARY KEY (id)`
- UNIQUE `outbound_deliveries_endpoint_id_dedupe_key_key`: `UNIQUE (endpoint_id, dedupe_key)`

**Indexes**

- `outbound_deliveries_due_idx`: `outbound_deliveries USING btree (next_attempt_at) WHERE (status = 'pending'::text)`
- `outbound_deliveries_opportunity_idx`: `outbound_deliveries USING btree (opportunity_id) WHERE (opportunity_id IS NOT NULL)`
- `outbound_deliveries_org_idx`: `outbound_deliveries USING btree (org_id, created_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `has_org_role(org_id, 'admin'::org_role)`

## outbound_endpoints

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `target_enc` | text | NOT NULL |  |
| `target_host` | text | NOT NULL |  |
| `secret_enc` | text | null |  |
| `events` | text[] | NOT NULL |  |
| `is_enabled` | boolean | NOT NULL | `true` |
| `consecutive_failures` | integer | NOT NULL | `0` |
| `last_delivered_at` | timestamp with time zone | null |  |
| `last_error` | text | null |  |
| `disabled_reason` | text | null |  |
| `created_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `outbound_endpoints_consecutive_failures_check`: `CHECK ((consecutive_failures >= 0))`
- CHECK `outbound_endpoints_disabled_reason_check`: `CHECK (((disabled_reason IS NULL) OR (length(disabled_reason) <= 300)))`
- CHECK `outbound_endpoints_events_check`: `CHECK (((cardinality(events) > 0) AND (events <@ ARRAY['opportunity.hot'::text, 'digest.daily'::text])))`
- CHECK `outbound_endpoints_kind_check`: `CHECK ((kind = ANY (ARRAY['webhook'::text, 'slack'::text])))`
- CHECK `outbound_endpoints_last_error_check`: `CHECK (((last_error IS NULL) OR (length(last_error) <= 500)))`
- CHECK `outbound_endpoints_secret_enc_check`: `CHECK (((secret_enc IS NULL) OR (secret_enc ~~ 'v1.%'::text)))`
- CHECK `outbound_endpoints_target_enc_check`: `CHECK ((target_enc ~~ 'v1.%'::text))`
- CHECK `outbound_endpoints_target_host_check`: `CHECK (((length(target_host) >= 1) AND (length(target_host) <= 253)))`
- CHECK `outbound_endpoints_webhook_signed`: `CHECK (((kind <> 'webhook'::text) OR (secret_enc IS NOT NULL)))`
- FK `outbound_endpoints_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `outbound_endpoints_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `outbound_endpoints_pkey`: `PRIMARY KEY (id)`
- UNIQUE `outbound_endpoints_org_id_kind_key`: `UNIQUE (org_id, kind)`

**Indexes**

- `outbound_endpoints_created_by_idx`: `outbound_endpoints USING btree (created_by) WHERE (created_by IS NOT NULL)`

**Policies**

- `tenant_read`: SELECT USING `has_org_role(org_id, 'admin'::org_role)`
- `tenant_write`: ALL USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`

**Triggers**

- `outbound_endpoints_touch`

## outcomes

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | null |  |
| `campaign_id` | uuid | null |  |
| `kind` | text | NOT NULL |  |
| `value_cents` | bigint | null |  |
| `occurred_at` | timestamp with time zone | NOT NULL | `now()` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `score_id` | uuid | null |  |
| `person_id` | uuid | null |  |
| `outreach_angle` | text | null |  |
| `reason` | text | null |  |
| `reason_category` | text | null |  |
| `competitor_id` | uuid | null |  |
| `recorded_by` | uuid | null |  |

**Constraints**

- CHECK `outcomes_kind_check`: `CHECK ((kind = ANY (ARRAY['reply'::text, 'positive'::text, 'meeting'::text, 'proposal'::text, 'won'::text, 'lost'::text, 'disqualified'::text])))`
- CHECK `outcomes_reason_category_check`: `CHECK (((reason_category IS NULL) OR (reason_category = ANY (ARRAY['no_need'::text, 'no_budget'::text, 'timing'::text, 'chose_competitor'::text, 'missing_capability'::text, 'no_response'::text, 'not_a_fit'::text, 'wrong_contact'::text, 'other'::text]))))`
- CHECK `outcomes_reason_length`: `CHECK (((reason IS NULL) OR (length(reason) <= 1000)))`
- FK `outcomes_campaign_id_fkey`: `FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL`
- FK `outcomes_competitor_id_fkey`: `FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE SET NULL`
- FK `outcomes_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE SET NULL`
- FK `outcomes_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `outcomes_person_id_fkey`: `FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE SET NULL`
- FK `outcomes_recorded_by_fkey`: `FOREIGN KEY (recorded_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `outcomes_score_id_fkey`: `FOREIGN KEY (score_id) REFERENCES opportunity_scores(id) ON DELETE SET NULL`
- PK `outcomes_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `outcomes_learning_idx`: `outcomes USING btree (org_id, kind, occurred_at DESC)`
- `outcomes_once_per_deal`: `UNIQUE outcomes USING btree (org_id, opportunity_id, kind) WHERE ((opportunity_id IS NOT NULL) AND (kind = ANY (ARRAY['meeting'::text, 'proposal'::text, 'won'::text, 'lost'::text])))`
- `outcomes_opportunity_fk_idx`: `outcomes USING btree (opportunity_id)`
- `outcomes_score_idx`: `outcomes USING btree (org_id, score_id) WHERE (score_id IS NOT NULL)`

**Policies**

- `outcomes_campaign_id_project`: ALL USING `((campaign_id IS NULL) OR (EXISTS ( SELECT 1    FROM campaigns p   WHERE (p.id = outcomes.campaign_id))))` WITH CHECK `((campaign_id IS NULL) OR (EXISTS ( SELECT 1    FROM campaigns p   WHERE (p.id = outcomes.campaign_id))))`
- `outcomes_competitor_id_project`: ALL USING `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = outcomes.competitor_id))))` WITH CHECK `((competitor_id IS NULL) OR (EXISTS ( SELECT 1    FROM competitors p   WHERE (p.id = outcomes.competitor_id))))`
- `outcomes_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = outcomes.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = outcomes.opportunity_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `outcomes_demand`
- `outcomes_once`
- `outcomes_project_activity`
- `outcomes_same_org`
- `outcomes_touch`

## people

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `company_id` | uuid | NOT NULL |  |
| `first_name` | text | null |  |
| `last_name` | text | null |  |
| `title` | text | null |  |
| `seniority` | text | null |  |
| `linkedin_url` | text | null |  |
| `is_decision_maker` | boolean | NOT NULL | `false` |
| `source` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `department` | text | null |  |
| `seniority_rank` | integer | null |  |
| `employment_status` | text | NOT NULL | `'unknown'::text` |
| `employment_checked_at` | timestamp with time zone | null |  |
| `departed_note` | text | null |  |
| `last_verified_at` | timestamp with time zone | null |  |
| `persona_id` | uuid | null |  |
| `origin` | text | NOT NULL | `'engine'::text` |
| `merged_into_id` | uuid | null |  |

**Constraints**

- CHECK `people_employment_status_check`: `CHECK ((employment_status = ANY (ARRAY['current'::text, 'departed'::text, 'unknown'::text])))`
- CHECK `people_not_own_merge_target`: `CHECK (((merged_into_id IS NULL) OR (merged_into_id <> id)))`
- CHECK `people_origin_check`: `CHECK ((origin = ANY (ARRAY['engine'::text, 'import'::text, 'exchange'::text])))`
- CHECK `people_seniority_rank_check`: `CHECK (((seniority_rank IS NULL) OR ((seniority_rank >= 0) AND (seniority_rank <= 100))))`
- FK `people_company_id_fkey`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `people_merged_into_id_fkey`: `FOREIGN KEY (merged_into_id) REFERENCES people(id) ON DELETE SET NULL`
- FK `people_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `people_persona_id_fkey`: `FOREIGN KEY (persona_id) REFERENCES personas(id) ON DELETE SET NULL`
- PK `people_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `people_company_fk_idx`: `people USING btree (company_id)`
- `people_company_idx`: `people USING btree (org_id, company_id)`
- `people_company_rank_idx`: `people USING btree (org_id, company_id, seniority_rank DESC) WHERE (deleted_at IS NULL)`
- `people_exchange_origin_idx`: `people USING btree (org_id) WHERE (origin = 'exchange'::text)`
- `people_merged_into_idx`: `people USING btree (merged_into_id) WHERE (merged_into_id IS NOT NULL)`

**Policies**

- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_update`: UPDATE USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `people_origin_permanent`
- `people_same_org`
- `people_touch`

## people_kept_apart

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `person_a` | uuid | NOT NULL |  |
| `person_b` | uuid | NOT NULL |  |
| `decided_by` | uuid | null |  |
| `decided_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `people_kept_apart_ordered`: `CHECK ((person_a < person_b))`
- FK `people_kept_apart_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `people_kept_apart_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `people_kept_apart_person_a_fkey`: `FOREIGN KEY (person_a) REFERENCES people(id) ON DELETE CASCADE`
- FK `people_kept_apart_person_b_fkey`: `FOREIGN KEY (person_b) REFERENCES people(id) ON DELETE CASCADE`
- PK `people_kept_apart_pkey`: `PRIMARY KEY (person_a, person_b)`

**Indexes**

- `people_kept_apart_b_idx`: `people_kept_apart USING btree (person_b)`
- `people_kept_apart_by_idx`: `people_kept_apart USING btree (decided_by) WHERE (decided_by IS NOT NULL)`
- `people_kept_apart_org_idx`: `people_kept_apart USING btree (org_id)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## person_merges

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `winner_id` | uuid | NOT NULL |  |
| `loser_id` | uuid | NOT NULL |  |
| `moved` | jsonb | NOT NULL | `'{}'::jsonb` |
| `filled` | text[] | NOT NULL | `'{}'::text[]` |
| `reason` | text | NOT NULL |  |
| `merged_by` | uuid | null |  |
| `merged_at` | timestamp with time zone | NOT NULL | `now()` |
| `reverted_at` | timestamp with time zone | null |  |
| `reverted_by` | uuid | null |  |

**Constraints**

- CHECK `person_merges_reason_check`: `CHECK (((length(reason) >= 1) AND (length(reason) <= 500)))`
- FK `person_merges_loser_id_fkey`: `FOREIGN KEY (loser_id) REFERENCES people(id) ON DELETE CASCADE`
- FK `person_merges_merged_by_fkey`: `FOREIGN KEY (merged_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `person_merges_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `person_merges_reverted_by_fkey`: `FOREIGN KEY (reverted_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `person_merges_winner_id_fkey`: `FOREIGN KEY (winner_id) REFERENCES people(id) ON DELETE CASCADE`
- PK `person_merges_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `person_merges_loser_idx`: `person_merges USING btree (loser_id)`
- `person_merges_merged_by_idx`: `person_merges USING btree (merged_by) WHERE (merged_by IS NOT NULL)`
- `person_merges_org_idx`: `person_merges USING btree (org_id, merged_at DESC)`
- `person_merges_reverted_by_idx`: `person_merges USING btree (reverted_by) WHERE (reverted_by IS NOT NULL)`
- `person_merges_winner_idx`: `person_merges USING btree (winner_id)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## personas

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `title_patterns` | text[] | NOT NULL | `'{}'::text[]` |
| `seniority` | text[] | NOT NULL | `'{}'::text[]` |
| `pain_points` | jsonb | NOT NULL | `'[]'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `departments` | text[] | NOT NULL | `'{}'::text[]` |
| `exclude_titles` | text[] | NOT NULL | `'{}'::text[]` |
| `priority` | integer | NOT NULL | `1` |
| `is_primary` | boolean | NOT NULL | `false` |

**Constraints**

- CHECK `personas_priority_check`: `CHECK ((priority >= 1))`
- FK `personas_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE CASCADE`
- FK `personas_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `personas_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `personas_icp_idx`: `personas USING btree (org_id, icp_id, priority) WHERE (deleted_at IS NULL)`

**Policies**

- `personas_icp_id_project`: ALL USING `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = personas.icp_id))))` WITH CHECK `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = personas.icp_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `personas_same_org`
- `personas_touch`

## plans

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | text | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `price_cents` | integer | NOT NULL | `0` |
| `limits` | jsonb | NOT NULL | `'{}'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- PK `plans_pkey`: `PRIMARY KEY (id)`

**Policies**

- `plans_read`: SELECT USING `true`

## platform_pauses

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `scope` | text | NOT NULL |  |
| `org_id` | uuid | null |  |
| `reason` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `lifted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `platform_pauses_reason_check`: `CHECK ((length(TRIM(BOTH FROM reason)) > 0))`
- CHECK `platform_pauses_scope_check`: `CHECK ((scope = ANY (ARRAY['sends'::text, 'ai'::text, 'providers'::text])))`
- FK `platform_pauses_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `platform_pauses_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `platform_pauses_live_idx`: `platform_pauses USING btree (scope, org_id) WHERE (lifted_at IS NULL)`

**Policies**

- `no_session_access`: ALL USING `false` WITH CHECK `false`

## preference_signals

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `subject_type` | text | null |  |
| `subject_id` | uuid | null |  |
| `note` | text | null |  |
| `features` | jsonb | NOT NULL | `'{}'::jsonb` |
| `learned_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `preference_signals_kind_check`: `CHECK ((kind = ANY (ARRAY['draft_edited'::text, 'draft_rejected'::text, 'draft_regenerated'::text, 'assistant_correction'::text, 'score_override'::text, 'disqualified'::text, 'question_answered'::text, 'applied_dismissed'::text, 'task_instruction'::text])))`
- CHECK `preference_signals_note_check`: `CHECK (((note IS NULL) OR (length(note) <= 1000)))`
- FK `preference_signals_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `preference_signals_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `preference_signals_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `preference_signals_pending_idx`: `preference_signals USING btree (org_id, user_id) WHERE (learned_at IS NULL)`
- `preference_signals_user_idx`: `preference_signals USING btree (org_id, user_id, created_at DESC)`

**Policies**

- `preference_signals_delete`: DELETE USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `preference_signals_insert`: INSERT WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `preference_signals_own`: SELECT USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`

## preference_state

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `last_learned_at` | timestamp with time zone | null |  |
| `requested_at` | timestamp with time zone | null |  |
| `reviewed_at` | timestamp with time zone | null |  |

**Constraints**

- FK `preference_state_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `preference_state_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `preference_state_pkey`: `PRIMARY KEY (org_id, user_id)`

**Policies**

- `preference_state_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`

## products

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `website` | text | null |  |
| `description` | text | null |  |
| `value_props` | jsonb | NOT NULL | `'[]'::jsonb` |
| `proof_points` | jsonb | NOT NULL | `'[]'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `research` | jsonb | null |  |
| `researched_at` | timestamp with time zone | null |  |
| `research_is_live` | boolean | NOT NULL | `false` |
| `provenance` | text | NOT NULL | `'researched'::text` |
| `source_ref` | text | null |  |
| `confirmed_by` | uuid | null |  |
| `confirmed_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |
| `audience` | text | null |  |
| `positioning` | text | null |  |
| `ai_notes` | text | null |  |
| `archived_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `products_profile_length`: `CHECK (((COALESCE(length(audience), 0) <= 2000) AND (COALESCE(length(positioning), 0) <= 2000) AND (COALESCE(length(ai_notes), 0) <= 4000)))`
- CHECK `products_provenance_known`: `CHECK ((provenance = ANY (ARRAY['stated'::text, 'researched'::text, 'learned'::text, 'assumed'::text])))`
- CHECK `products_research_is_object`: `CHECK (((research IS NULL) OR (jsonb_typeof(research) = 'object'::text)))`
- FK `products_confirmed_by_fkey`: `FOREIGN KEY (confirmed_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `products_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `products_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `products_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `products_confirmed_by_fk_idx`: `products USING btree (confirmed_by) WHERE (confirmed_by IS NOT NULL)`
- `products_project_idx`: `products USING btree (project_id)`

**Policies**

- `products_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `products_fill_project`
- `products_same_org`
- `products_touch`

## profiles

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL |  |
| `email` | text | null |  |
| `full_name` | text | null |  |
| `avatar_url` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `role` | text | null |  |
| `onboarded_at` | timestamp with time zone | null |  |
| `goals` | text[] | NOT NULL | `'{}'::text[]` |
| `learning_paused` | boolean | NOT NULL | `false` |
| `objectives` | text[] | NOT NULL | `'{}'::text[]` |
| `ui` | jsonb | NOT NULL | `'{}'::jsonb` |
| `job_title` | text | null |  |
| `department` | text | null |  |
| `seniority` | text | null |  |
| `employment_type` | text | null |  |
| `specializations` | text[] | NOT NULL | `'{}'::text[]` |
| `network_consent` | boolean | NOT NULL | `false` |
| `network_consent_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `profiles_avatar_url_bounded`: `CHECK (avatar_url_allowed(avatar_url))`
- CHECK `profiles_department_check`: `CHECK (((department IS NULL) OR (department = ANY (ARRAY['executive'::text, 'sales'::text, 'business_development'::text, 'marketing'::text, 'revenue_operations'::text, 'customer_success'::text, 'partnerships'::text, 'product'::text, 'engineering'::text, 'design'::text, 'data'::text, 'operations'::text, 'procurement'::text, 'supply_chain'::text, 'finance'::text, 'human_resources'::text, 'recruiting'::text, 'legal'::text, 'it_security'::text, 'consulting'::text, 'research'::text, 'investing'::text, 'education'::text, 'healthcare'::text, 'other'::text]))))`
- CHECK `profiles_employment_type_check`: `CHECK (((employment_type IS NULL) OR (employment_type = ANY (ARRAY['full_time'::text, 'part_time'::text, 'contract'::text, 'freelance'::text, 'self_employed'::text, 'advisor'::text, 'student'::text, 'between_roles'::text]))))`
- CHECK `profiles_goals_known`: `CHECK (((cardinality(goals) <= 2) AND (goals <@ ARRAY['discover'::text, 'qualify'::text, 'enrich'::text, 'reach_out'::text, 'learn'::text])))`
- CHECK `profiles_job_title_check`: `CHECK (((job_title IS NULL) OR ((char_length(job_title) >= 1) AND (char_length(job_title) <= 120))))`
- CHECK `profiles_objectives_known`: `CHECK (((cardinality(objectives) <= 8) AND (objectives <@ ARRAY['find_customers'::text, 'research'::text, 'work_list'::text, 'find_contacts'::text, 'write_outreach'::text, 'whats_working'::text, 'buy'::text, 'sell'::text])))`
- CHECK `profiles_role_check`: `CHECK (((role IS NULL) OR (role = ANY (ARRAY['founder'::text, 'sales'::text, 'sdr'::text, 'gtm_generalist'::text, 'revops'::text, 'marketing'::text, 'agency'::text, 'recruiting'::text, 'partnerships'::text, 'procurement'::text, 'operations'::text]))))`
- CHECK `profiles_seniority_check`: `CHECK (((seniority IS NULL) OR (seniority = ANY (ARRAY['owner'::text, 'c_level'::text, 'vp'::text, 'head'::text, 'director'::text, 'manager'::text, 'senior'::text, 'individual'::text, 'entry'::text, 'intern'::text]))))`
- CHECK `profiles_specializations_check`: `CHECK ((cardinality(specializations) <= 8))`
- CHECK `profiles_ui_small`: `CHECK (((jsonb_typeof(ui) = 'object'::text) AND (pg_column_size(ui) <= 4096)))`
- FK `profiles_id_fkey`: `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `profiles_pkey`: `PRIMARY KEY (id)`

**Policies**

- `profile_read`: SELECT USING `((id = auth.uid()) OR (id IN ( SELECT co_member_ids() AS co_member_ids)))`
- `profile_self_write`: UPDATE USING `(id = auth.uid())` WITH CHECK `(id = auth.uid())`

**Triggers**

- `profiles_guard_email`
- `profiles_touch`

## project_members

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `project_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `org_id` | uuid | NOT NULL |  |
| `added_by` | uuid | null |  |
| `added_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `project_members_added_by_fkey`: `FOREIGN KEY (added_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `project_members_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `project_members_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE`
- FK `project_members_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `project_members_pkey`: `PRIMARY KEY (project_id, user_id)`

**Indexes**

- `project_members_added_by_fk_idx`: `project_members USING btree (added_by) WHERE (added_by IS NOT NULL)`
- `project_members_org_idx`: `project_members USING btree (org_id)`
- `project_members_user_fk_idx`: `project_members USING btree (user_id)`

**Policies**

- `project_members_manage`: ALL USING `(has_org_role(org_id, 'admin'::org_role) OR (EXISTS ( SELECT 1    FROM projects p   WHERE ((p.id = project_members.project_id) AND (p.created_by = auth.uid())))))` WITH CHECK `((has_org_role(org_id, 'admin'::org_role) OR (EXISTS ( SELECT 1    FROM projects p   WHERE ((p.id = project_members.project_id) AND (p.created_by = auth.uid()))))) AND (EXISTS ( SELECT 1    FROM projects p   WHERE ((p.id = project_members.project_id) AND (p.org_id = project_members.org_id)))) AND (EXISTS ( SELECT 1    FROM memberships m   WHERE ((m.org_id = project_members.org_id) AND (m.user_id = project_members.user_id) AND (m.deleted_at IS NULL)))))`
- `project_members_read`: SELECT USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`

**Triggers**

- `project_members_same_org`

## projects

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `description` | text | null |  |
| `color` | text | NOT NULL | `'blue'::text` |
| `is_default` | boolean | NOT NULL | `false` |
| `visibility` | text | NOT NULL | `'workspace'::text` |
| `created_by` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `archived_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `projects_color_check`: `CHECK ((color = ANY (ARRAY['blue'::text, 'teal'::text, 'green'::text, 'amber'::text, 'red'::text, 'violet'::text, 'slate'::text])))`
- CHECK `projects_default_open`: `CHECK (((NOT is_default) OR ((visibility = 'workspace'::text) AND (archived_at IS NULL))))`
- CHECK `projects_description_check`: `CHECK (((description IS NULL) OR (length(description) <= 500)))`
- CHECK `projects_name_check`: `CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 60)))`
- CHECK `projects_visibility_check`: `CHECK ((visibility = ANY (ARRAY['workspace'::text, 'members'::text])))`
- FK `projects_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `projects_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `projects_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `projects_created_by_fk_idx`: `projects USING btree (created_by) WHERE (created_by IS NOT NULL)`
- `projects_name_unique`: `UNIQUE projects USING btree (org_id, lower(name)) WHERE (archived_at IS NULL)`
- `projects_one_default`: `UNIQUE projects USING btree (org_id) WHERE is_default`
- `projects_org_idx`: `projects USING btree (org_id, created_at)`

**Policies**

- `projects_manage`: UPDATE USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((created_by = auth.uid()) OR has_org_role(org_id, 'admin'::org_role)))` WITH CHECK `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `projects_member_insert`: INSERT WITH CHECK `((created_by = auth.uid()) AND (NOT is_default) AND has_org_role(org_id, 'member'::org_role))`
- `projects_read`: SELECT USING `((org_id IN ( SELECT user_org_ids() AS user_org_ids)) AND ((visibility = 'workspace'::text) OR (created_by = auth.uid()) OR has_org_role(org_id, 'admin'::org_role) OR is_project_member(id)))`

**Triggers**

- `projects_guard`

## provider_accounts

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `capability` | text | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `is_enabled` | boolean | NOT NULL | `true` |
| `monthly_credit_limit` | bigint | null |  |
| `credential_status` | text | NOT NULL | `'unverified'::text` |
| `credential_checked_at` | timestamp with time zone | null |  |
| `credential_error` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `provider_accounts_capability_check`: `CHECK ((capability = ANY (ARRAY['company.search'::text, 'company.enrich'::text, 'person.search'::text, 'person.match'::text, 'email.verify'::text, 'company.signals'::text, 'web.render'::text, 'web.search'::text])))`
- CHECK `provider_accounts_credential_status_check`: `CHECK ((credential_status = ANY (ARRAY['unverified'::text, 'valid'::text, 'invalid'::text])))`
- CHECK `provider_accounts_monthly_credit_limit_check`: `CHECK (((monthly_credit_limit IS NULL) OR (monthly_credit_limit >= 0)))`
- FK `provider_accounts_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `provider_accounts_pkey`: `PRIMARY KEY (id)`
- UNIQUE `provider_accounts_org_id_capability_key`: `UNIQUE (org_id, capability)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'admin'::org_role)` WITH CHECK `has_org_role(org_id, 'admin'::org_role)`

**Triggers**

- `provider_accounts_touch`

## provider_breakers

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `consecutive_failures` | integer | NOT NULL | `0` |
| `open_until` | timestamp with time zone | null |  |
| `last_error` | text | null |  |
| `last_failure_at` | timestamp with time zone | null |  |
| `last_success_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `provider_breakers_consecutive_failures_check`: `CHECK ((consecutive_failures >= 0))`
- FK `provider_breakers_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `provider_breakers_pkey`: `PRIMARY KEY (id)`
- UNIQUE `provider_breakers_org_id_provider_key`: `UNIQUE (org_id, provider)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `provider_breakers_touch`

## provider_cache

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `capability` | text | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `request_hash` | text | NOT NULL |  |
| `body` | jsonb | NOT NULL |  |
| `raw` | jsonb | null |  |
| `fetched_at` | timestamp with time zone | NOT NULL | `now()` |
| `expires_at` | timestamp with time zone | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `provider_cache_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `provider_cache_pkey`: `PRIMARY KEY (id)`
- UNIQUE `provider_cache_org_id_request_hash_key`: `UNIQUE (org_id, request_hash)`

**Indexes**

- `provider_cache_expiry_idx`: `provider_cache USING btree (expires_at)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `provider_cache_touch`

## provider_calls

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `capability` | text | NOT NULL |  |
| `provider` | text | NOT NULL |  |
| `request_hash` | text | NOT NULL |  |
| `credits` | integer | NOT NULL | `0` |
| `outcome` | text | NOT NULL |  |
| `http_status` | integer | null |  |
| `latency_ms` | integer | null |  |
| `attempts` | integer | NOT NULL | `1` |
| `error` | text | null |  |
| `entity_type` | text | null |  |
| `entity_id` | uuid | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `provider_calls_attempts_check`: `CHECK ((attempts >= 1))`
- CHECK `provider_calls_credits_check`: `CHECK ((credits >= 0))`
- CHECK `provider_calls_latency_ms_check`: `CHECK (((latency_ms IS NULL) OR (latency_ms >= 0)))`
- CHECK `provider_calls_outcome_check`: `CHECK ((outcome = ANY (ARRAY['ok'::text, 'cache_hit'::text, 'partial'::text, 'empty'::text, 'rate_limited'::text, 'failed'::text, 'refused'::text])))`
- FK `provider_calls_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `provider_calls_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `provider_calls_failures_idx`: `provider_calls USING btree (org_id, provider, created_at DESC) WHERE (outcome = ANY (ARRAY['failed'::text, 'rate_limited'::text]))`
- `provider_calls_hash_idx`: `provider_calls USING btree (org_id, request_hash, created_at DESC)`
- `provider_calls_org_time_idx`: `provider_calls USING btree (org_id, created_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## public_research

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `canonical_domain` | text | NOT NULL |  |
| `understanding` | jsonb | NOT NULL |  |
| `is_live` | boolean | NOT NULL | `false` |
| `claimed_by` | uuid | null |  |
| `claimed_at` | timestamp with time zone | null |  |
| `claimed_org_id` | uuid | null |  |
| `ip_hash` | text | null |  |
| `request_count` | integer | NOT NULL | `1` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `expires_at` | timestamp with time zone | NOT NULL | `(now() + '30 days'::interval)` |

**Constraints**

- CHECK `public_research_claim_is_whole`: `CHECK (((claimed_by IS NULL) = (claimed_at IS NULL)))`
- CHECK `public_research_request_count_check`: `CHECK ((request_count >= 0))`
- FK `public_research_claimed_by_fkey`: `FOREIGN KEY (claimed_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `public_research_claimed_org_id_fkey`: `FOREIGN KEY (claimed_org_id) REFERENCES organizations(id) ON DELETE SET NULL`
- PK `public_research_pkey`: `PRIMARY KEY (id)`
- UNIQUE `public_research_canonical_domain_key`: `UNIQUE (canonical_domain)`

**Indexes**

- `public_research_expiry_idx`: `public_research USING btree (expires_at)`
- `public_research_unclaimed_idx`: `public_research USING btree (canonical_domain) WHERE (claimed_by IS NULL)`

**Triggers**

- `public_research_touch`

## public_research_attempts

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | bigint | NOT NULL |  |
| `ip_hash` | text | NOT NULL |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- PK `public_research_attempts_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `public_research_attempts_ip_idx`: `public_research_attempts USING btree (ip_hash, created_at)`
- `public_research_attempts_time_idx`: `public_research_attempts USING btree (created_at)`

## rate_limits

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | null |  |
| `action` | text | NOT NULL |  |
| `window_start` | timestamp with time zone | NOT NULL |  |
| `count` | integer | NOT NULL | `0` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `rate_limits_count_nonneg`: `CHECK ((count >= 0))`
- FK `rate_limits_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `rate_limits_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `rate_limits_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `rate_limits_org_window_idx`: `UNIQUE rate_limits USING btree (org_id, action, window_start) WHERE (user_id IS NULL)`
- `rate_limits_user_window_idx`: `UNIQUE rate_limits USING btree (org_id, user_id, action, window_start) WHERE (user_id IS NOT NULL)`
- `rate_limits_window_idx`: `rate_limits USING btree (window_start)`

**Policies**

- `rate_limit_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

## saved_views

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `page` | text | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `state` | jsonb | NOT NULL | `'{}'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `saved_views_name_check`: `CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 60)))`
- CHECK `saved_views_page_check`: `CHECK ((page = ANY (ARRAY['opportunities'::text, 'companies'::text])))`
- CHECK `saved_views_state_check`: `CHECK (((jsonb_typeof(state) = 'object'::text) AND (pg_column_size(state) <= 2048)))`
- FK `saved_views_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `saved_views_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- FK `saved_views_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `saved_views_pkey`: `PRIMARY KEY (id)`
- UNIQUE `saved_views_user_id_org_id_page_name_key`: `UNIQUE (user_id, org_id, page, name)`

**Indexes**

- `saved_views_org_fk_idx`: `saved_views USING btree (org_id)`
- `saved_views_project_idx`: `saved_views USING btree (project_id)`

**Policies**

- `saved_views_own_delete`: DELETE USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `saved_views_own_insert`: INSERT WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `saved_views_own_read`: SELECT USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`
- `saved_views_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`

**Triggers**

- `saved_views_cap`
- `saved_views_fill_project`
- `saved_views_same_org`

## score_health

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `checked_at` | timestamp with time zone | NOT NULL | `now()` |
| `status` | text | NOT NULL |  |
| `auc_recent` | numeric | null |  |
| `auc_baseline` | numeric | null |  |
| `p` | numeric | null |  |
| `details` | jsonb | NOT NULL | `'{}'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `score_health_auc_baseline_check`: `CHECK (((auc_baseline IS NULL) OR ((auc_baseline >= (0)::numeric) AND (auc_baseline <= (1)::numeric))))`
- CHECK `score_health_auc_recent_check`: `CHECK (((auc_recent IS NULL) OR ((auc_recent >= (0)::numeric) AND (auc_recent <= (1)::numeric))))`
- CHECK `score_health_p_check`: `CHECK (((p IS NULL) OR ((p >= (0)::numeric) AND (p <= (1)::numeric))))`
- CHECK `score_health_status_check`: `CHECK ((status = ANY (ARRAY['healthy'::text, 'insufficient'::text, 'drifted'::text, 'inverted'::text, 'miscalibrated'::text])))`
- FK `score_health_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `score_health_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `score_health_org_idx`: `score_health USING btree (org_id, checked_at DESC)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `score_health_notify`

## score_recompute_requests

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `reason` | text | NOT NULL |  |
| `status` | text | NOT NULL | `'pending'::text` |
| `requested_by` | uuid | null |  |
| `requested_at` | timestamp with time zone | NOT NULL | `now()` |
| `started_at` | timestamp with time zone | null |  |
| `finished_at` | timestamp with time zone | null |  |
| `cursor` | text | null |  |
| `companies_seen` | integer | NOT NULL | `0` |
| `scores_enqueued` | integer | NOT NULL | `0` |
| `error` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `score_recompute_requests_reason_check`: `CHECK ((reason = ANY (ARRAY['rule_change'::text, 'icp_change'::text, 'manual'::text])))`
- CHECK `score_recompute_requests_status_check`: `CHECK ((status = ANY (ARRAY['pending'::text, 'running'::text, 'done'::text, 'failed'::text, 'cancelled'::text])))`
- FK `score_recompute_requests_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE CASCADE`
- FK `score_recompute_requests_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `score_recompute_requests_requested_by_fkey`: `FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- PK `score_recompute_requests_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `score_recompute_live_idx`: `UNIQUE score_recompute_requests USING btree (org_id, COALESCE((icp_id)::text, ''::text)) WHERE (status = ANY (ARRAY['pending'::text, 'running'::text]))`
- `score_recompute_recent_idx`: `score_recompute_requests USING btree (org_id, requested_at DESC)`

**Policies**

- `score_recompute_requests_icp_id_project`: ALL USING `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = score_recompute_requests.icp_id))))` WITH CHECK `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = score_recompute_requests.icp_id))))`
- `tenant_cancel`: UPDATE USING `(has_org_role(org_id, 'member'::org_role) AND (status = ANY (ARRAY['pending'::text, 'running'::text])))` WITH CHECK `(has_org_role(org_id, 'member'::org_role) AND (status = 'cancelled'::text))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `score_recompute_requests_same_org`
- `score_recompute_requests_touch`

## scoring_rules

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `name` | text | NOT NULL |  |
| `expression` | jsonb | NOT NULL |  |
| `weight` | numeric | null |  |
| `is_active` | boolean | NOT NULL | `true` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `intent` | rule_intent | null |  |
| `effect` | rule_effect | NOT NULL | `'adjust'::rule_effect` |
| `floor_priority` | opportunity_priority | null |  |
| `rationale` | text | null |  |
| `basis` | text | null |  |
| `origin` | text | NOT NULL | `'user'::text` |
| `proposed_at` | timestamp with time zone | null |  |
| `approved_by` | uuid | null |  |
| `approved_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `scoring_rules_effect_arguments`: `CHECK ((((effect = 'floor'::rule_effect) AND (floor_priority IS NOT NULL) AND (weight IS NULL)) OR ((effect = 'adjust'::rule_effect) AND (floor_priority IS NULL) AND (weight IS NOT NULL)) OR ((effect = 'veto'::rule_effect) AND (floor_priority IS NULL) AND (weight IS NULL))))`
- CHECK `scoring_rules_origin_check`: `CHECK ((origin = ANY (ARRAY['user'::text, 'drafted'::text, 'learned'::text])))`
- CHECK `scoring_rules_weight_bounded`: `CHECK (((weight IS NULL) OR ((weight >= ('-40'::integer)::numeric) AND (weight <= (40)::numeric))))`
- FK `scoring_rules_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `scoring_rules_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE CASCADE`
- FK `scoring_rules_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `scoring_rules_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `scoring_rules_active_idx`: `scoring_rules USING btree (org_id, icp_id) WHERE ((is_active = true) AND (deleted_at IS NULL))`

**Policies**

- `scoring_rules_icp_id_project`: ALL USING `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = scoring_rules.icp_id))))` WITH CHECK `((icp_id IS NULL) OR (EXISTS ( SELECT 1    FROM icps p   WHERE (p.id = scoring_rules.icp_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `scoring_rules_experiments`
- `scoring_rules_same_org`
- `scoring_rules_touch`

## sequence_steps

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `sequence_id` | uuid | NOT NULL |  |
| `position` | integer | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `delay_hours` | integer | NOT NULL | `0` |
| `template` | jsonb | NOT NULL | `'{}'::jsonb` |
| `conditions` | jsonb | NOT NULL | `'{}'::jsonb` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- CHECK `sequence_steps_kind_check`: `CHECK ((kind = ANY (ARRAY['email'::text, 'wait'::text, 'condition'::text])))`
- FK `sequence_steps_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `sequence_steps_sequence_id_fkey`: `FOREIGN KEY (sequence_id) REFERENCES sequences(id) ON DELETE CASCADE`
- PK `sequence_steps_pkey`: `PRIMARY KEY (id)`
- UNIQUE `sequence_steps_org_id_sequence_id_position_key`: `UNIQUE (org_id, sequence_id, "position")`

**Indexes**

- `sequence_steps_sequence_fk_idx`: `sequence_steps USING btree (sequence_id)`

**Policies**

- `sequence_steps_sequence_id_project`: ALL USING `((sequence_id IS NULL) OR (EXISTS ( SELECT 1    FROM sequences p   WHERE (p.id = sequence_steps.sequence_id))))` WITH CHECK `((sequence_id IS NULL) OR (EXISTS ( SELECT 1    FROM sequences p   WHERE (p.id = sequence_steps.sequence_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `sequence_steps_same_org`
- `sequence_steps_touch`

## sequences

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `campaign_id` | uuid | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `version` | integer | NOT NULL | `1` |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- FK `sequences_campaign_id_fkey`: `FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE`
- FK `sequences_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `sequences_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `sequences_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `sequences_project_idx`: `sequences USING btree (project_id)`

**Policies**

- `sequences_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `sequences_fill_project`
- `sequences_same_org`
- `sequences_touch`

## site_reads

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `domain` | text | NOT NULL |  |
| `url` | text | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `title` | text | null |  |
| `markdown` | text | NOT NULL |  |
| `content_hash` | text | NOT NULL |  |
| `read_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `site_reads_domain_check`: `CHECK (((length(domain) >= 3) AND (length(domain) <= 253)))`
- CHECK `site_reads_kind_check`: `CHECK ((kind = ANY (ARRAY['home'::text, 'pricing'::text, 'about'::text, 'customers'::text, 'careers'::text, 'security'::text, 'integrations'::text, 'blog'::text, 'contact'::text])))`
- CHECK `site_reads_markdown_check`: `CHECK ((length(markdown) <= 70000))`
- CHECK `site_reads_title_check`: `CHECK (((title IS NULL) OR (length(title) <= 500)))`
- CHECK `site_reads_url_check`: `CHECK ((length(url) <= 2048))`
- PK `site_reads_pkey`: `PRIMARY KEY (domain, url)`

**Indexes**

- `site_reads_read_at_idx`: `site_reads USING btree (read_at)`

## source_documents

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `source_id` | uuid | NOT NULL |  |
| `url` | text | NOT NULL |  |
| `canonical_url` | text | null |  |
| `title` | text | null |  |
| `published_at` | timestamp with time zone | null |  |
| `fetched_at` | timestamp with time zone | NOT NULL | `now()` |
| `content_hash` | text | NOT NULL |  |
| `raw_ref` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `url_hash` | text | null |  |

**Constraints**

- FK `source_documents_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `source_documents_source_id_fkey`: `FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE`
- PK `source_documents_pkey`: `PRIMARY KEY (id)`
- UNIQUE `source_documents_org_id_content_hash_key`: `UNIQUE (org_id, content_hash)`

**Indexes**

- `source_documents_url_idx`: `UNIQUE source_documents USING btree (org_id, url_hash) WHERE (url_hash IS NOT NULL)`

**Policies**

- `source_documents_source_id_project`: ALL USING `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = source_documents.source_id))))` WITH CHECK `((source_id IS NULL) OR (EXISTS ( SELECT 1    FROM sources p   WHERE (p.id = source_documents.source_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `source_documents_same_org`
- `source_documents_touch`

## source_events

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `source_document_id` | uuid | null |  |
| `company_id` | uuid | null |  |
| `event_type` | text | NOT NULL |  |
| `event_date` | timestamp with time zone | null |  |
| `observed_at` | timestamp with time zone | NOT NULL | `now()` |
| `description` | text | null |  |
| `confidence` | confidence | null |  |
| `kind` | claim_kind | NOT NULL | `'inference'::claim_kind` |
| `url` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `source_events_company_fk`: `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE`
- FK `source_events_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `source_events_source_document_id_fkey`: `FOREIGN KEY (source_document_id) REFERENCES source_documents(id) ON DELETE CASCADE`
- PK `source_events_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `source_events_company_fk_idx`: `source_events USING btree (company_id)`
- `source_events_company_idx`: `source_events USING btree (org_id, company_id, event_date DESC)`
- `source_events_document_fk_idx`: `source_events USING btree (source_document_id)`

**Policies**

- `source_events_source_document_id_project`: ALL USING `((source_document_id IS NULL) OR (EXISTS ( SELECT 1    FROM source_documents p   WHERE (p.id = source_events.source_document_id))))` WITH CHECK `((source_document_id IS NULL) OR (EXISTS ( SELECT 1    FROM source_documents p   WHERE (p.id = source_events.source_document_id))))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `source_events_same_org`
- `source_events_touch`

## sources

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `icp_id` | uuid | null |  |
| `kind` | source_kind | NOT NULL |  |
| `name` | text | NOT NULL |  |
| `url` | text | null |  |
| `is_enabled` | boolean | NOT NULL | `true` |
| `recommended_by` | text | NOT NULL | `'system'::text` |
| `status` | source_status | NOT NULL | `'ok'::source_status` |
| `failure_count` | integer | NOT NULL | `0` |
| `last_scanned_at` | timestamp with time zone | null |  |
| `last_error` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `scan_interval_minutes` | integer | NOT NULL | `1440` |
| `next_scan_at` | timestamp with time zone | null |  |
| `config` | jsonb | NOT NULL | `'{}'::jsonb` |
| `last_success_at` | timestamp with time zone | null |  |
| `project_id` | uuid | NOT NULL |  |

**Constraints**

- CHECK `sources_recommended_by_check`: `CHECK ((recommended_by = ANY (ARRAY['system'::text, 'user'::text])))`
- CHECK `sources_scan_interval_minutes_check`: `CHECK ((scan_interval_minutes >= 5))`
- FK `sources_icp_id_fkey`: `FOREIGN KEY (icp_id) REFERENCES icps(id) ON DELETE SET NULL`
- FK `sources_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `sources_project_id_fkey`: `FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT`
- PK `sources_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `sources_due_idx`: `sources USING btree (next_scan_at) WHERE (is_enabled AND (deleted_at IS NULL))`
- `sources_org_status_idx`: `sources USING btree (org_id, status) WHERE is_enabled`
- `sources_project_idx`: `sources USING btree (project_id)`

**Policies**

- `sources_project_access`: ALL USING `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))` WITH CHECK `(project_id IN ( SELECT accessible_project_ids() AS accessible_project_ids))`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`

**Triggers**

- `sources_fill_project`
- `sources_same_org`
- `sources_touch`

## subscriptions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `stripe_sub_id` | text | null |  |
| `status` | text | NOT NULL |  |
| `current_period_end` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |

**Constraints**

- FK `subscriptions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `subscriptions_pkey`: `PRIMARY KEY (id)`
- UNIQUE `subscriptions_stripe_sub_id_key`: `UNIQUE (stripe_sub_id)`

**Policies**

- `subscription_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `subscriptions_touch`

## suppressions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `kind` | text | NOT NULL |  |
| `value` | text | NOT NULL |  |
| `reason` | text | null |  |
| `source` | text | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `value_hash` | text | null |  |
| `is_erasure_residue` | boolean | NOT NULL | `false` |

**Constraints**

- CHECK `suppressions_kind_check`: `CHECK ((kind = ANY (ARRAY['email'::text, 'domain'::text])))`
- FK `suppressions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `suppressions_pkey`: `PRIMARY KEY (id)`
- UNIQUE `suppressions_org_id_kind_value_key`: `UNIQUE (org_id, kind, value)`

**Indexes**

- `suppressions_hash_idx`: `suppressions USING btree (org_id, value_hash) WHERE (value_hash IS NOT NULL)`

**Policies**

- `tenant_insert`: INSERT WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `suppressions_touch`

## threads

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `opportunity_id` | uuid | null |  |
| `mailbox_id` | uuid | null |  |
| `subject` | text | null |  |
| `status` | text | NOT NULL | `'open'::text` |
| `classification` | text | null |  |
| `assignee_id` | uuid | null |  |
| `last_message_at` | timestamp with time zone | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |
| `deleted_at` | timestamp with time zone | null |  |
| `provider_thread_id` | text | null |  |
| `participants` | text[] | NOT NULL | `'{}'::text[]` |

**Constraints**

- CHECK `threads_classification_check`: `CHECK (((classification IS NULL) OR (classification = ANY (ARRAY['positive'::text, 'neutral'::text, 'negative'::text, 'unsubscribe'::text, 'out_of_office'::text, 'bounce'::text, 'wrong_person'::text]))))`
- CHECK `threads_status_check`: `CHECK ((status = ANY (ARRAY['open'::text, 'snoozed'::text, 'closed'::text])))`
- FK `threads_assignee_id_fkey`: `FOREIGN KEY (assignee_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- FK `threads_mailbox_id_fkey`: `FOREIGN KEY (mailbox_id) REFERENCES mailboxes(id) ON DELETE SET NULL`
- FK `threads_opportunity_id_fkey`: `FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE SET NULL`
- FK `threads_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `threads_pkey`: `PRIMARY KEY (id)`

**Indexes**

- `threads_opportunity_fk_idx`: `threads USING btree (opportunity_id)`
- `threads_org_last_message_idx`: `threads USING btree (org_id, last_message_at DESC NULLS LAST) WHERE (deleted_at IS NULL)`
- `threads_provider_idx`: `UNIQUE threads USING btree (org_id, mailbox_id, provider_thread_id) WHERE (provider_thread_id IS NOT NULL)`

**Policies**

- `tenant_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`
- `tenant_write`: ALL USING `has_org_role(org_id, 'member'::org_role)` WITH CHECK `has_org_role(org_id, 'member'::org_role)`
- `threads_opportunity_id_project`: ALL USING `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = threads.opportunity_id))))` WITH CHECK `((opportunity_id IS NULL) OR (EXISTS ( SELECT 1    FROM opportunities p   WHERE (p.id = threads.opportunity_id))))`

**Triggers**

- `threads_same_org`
- `threads_touch`

## usage_counters

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `period` | text | NOT NULL |  |
| `metric` | text | NOT NULL |  |
| `used` | bigint | NOT NULL | `0` |
| `limit` | bigint | null |  |
| `created_at` | timestamp with time zone | NOT NULL | `now()` |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- FK `usage_counters_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- PK `usage_counters_pkey`: `PRIMARY KEY (id)`
- UNIQUE `usage_counters_org_id_period_metric_key`: `UNIQUE (org_id, period, metric)`

**Policies**

- `usage_read`: SELECT USING `(org_id IN ( SELECT user_org_ids() AS user_org_ids))`

**Triggers**

- `usage_counters_notify`
- `usage_counters_touch`

## user_questions

RLS: **enabled**

| Column | Type | Null | Default |
|---|---|---|---|
| `id` | uuid | NOT NULL | `gen_random_uuid()` |
| `org_id` | uuid | NOT NULL |  |
| `user_id` | uuid | NOT NULL |  |
| `question_key` | text | NOT NULL |  |
| `status` | text | NOT NULL | `'asked'::text` |
| `asked_at` | timestamp with time zone | NOT NULL | `now()` |
| `answered_at` | timestamp with time zone | null |  |
| `snooze_until` | timestamp with time zone | null |  |
| `answer` | jsonb | null |  |
| `memory_id` | uuid | null |  |
| `updated_at` | timestamp with time zone | NOT NULL | `now()` |

**Constraints**

- CHECK `user_questions_question_key_check`: `CHECK ((question_key ~ '^[a-z][a-z0-9_.]{1,80}$'::text))`
- CHECK `user_questions_status_check`: `CHECK ((status = ANY (ARRAY['asked'::text, 'answered'::text, 'dismissed'::text, 'snoozed'::text])))`
- FK `user_questions_memory_id_fkey`: `FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE SET NULL`
- FK `user_questions_org_id_fkey`: `FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE`
- FK `user_questions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
- PK `user_questions_pkey`: `PRIMARY KEY (id)`
- UNIQUE `user_questions_org_id_user_id_question_key_key`: `UNIQUE (org_id, user_id, question_key)`

**Policies**

- `user_questions_own`: ALL USING `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))` WITH CHECK `((user_id = auth.uid()) AND (org_id IN ( SELECT user_org_ids() AS user_org_ids)))`

**Triggers**

- `user_questions_same_org`
- `user_questions_touch`

## Views

- `discovery_performance`
- `job_dead_letters`
- `job_health`
- `kn_current_facts`
- `org_activation`
- `provider_health`
- `queue_pressure`

## Enum types

- `claim_kind`: fact, inference, unknown
- `confidence`: low, medium, high
- `memory_scope`: organization, team, user, account, opportunity, product, project
- `opportunity_priority`: hot, warm, watch, ignore
- `opportunity_status`: discovered, researching, qualified, assigned, contacted, replied, meeting, proposal, won, lost, archived
- `org_role`: owner, admin, member, viewer
- `rule_effect`: adjust, veto, floor
- `rule_intent`: prioritize, reject, boost, penalty
- `source_kind`: news, blog, jobs, social, github, funding, regulatory, community, podcast, custom
- `source_status`: ok, degraded, unavailable

## Functions (public schema)

| Function | Arguments | Returns | SECURITY DEFINER |
|---|---|---|---|
| `accept_invitation` | `p_token uuid` | TABLE(joined_org_id uuid, joined_org_slug text, joined_role org_role) | yes |
| `accessible_project_ids` |  | SETOF uuid | yes |
| `active_rules_version` | `p_org uuid` | text | yes |
| `advance_onboarding` | `p_org uuid, p_step text, p_goals text[]` | text | yes |
| `advance_recompute` | `p_request uuid, p_cursor text, p_seen integer, p_enqueued integer, p_done boolean` | text | yes |
| `agent_approve` | `p_org uuid, p_client_id text, p_client_name text, p_redirect_uri text, p_redirect_host text, p_scopes text[], p_code_challenge text` | text | yes |
| `agent_call` | `p_token text, p_tool text, p_args jsonb` | jsonb | yes |
| `agent_close` |  | void |  |
| `agent_disconnect` | `p_org uuid, p_grant uuid` | boolean | yes |
| `agent_do_add_note` | `p_org uuid, p_client text, p_args jsonb` | jsonb | yes |
| `agent_do_draft_message` | `p_org uuid, p_args jsonb` | jsonb | yes |
| `agent_do_get_company` | `p_org uuid, p_id uuid, p_domain text` | jsonb | yes |
| `agent_do_get_opportunity` | `p_org uuid, p_id uuid` | jsonb | yes |
| `agent_do_list_opportunities` | `p_org uuid, p_args jsonb` | jsonb | yes |
| `agent_do_needs_me` | `p_org uuid, p_args jsonb` | jsonb | yes |
| `agent_do_search_companies` | `p_org uuid, p_args jsonb` | jsonb | yes |
| `agent_do_set_next_step` | `p_org uuid, p_args jsonb` | jsonb | yes |
| `agent_evidence` | `p_org uuid, p_type text, p_subject uuid, p_limit integer` | jsonb | yes |
| `agent_exchange_code` | `p_code text, p_verifier text, p_client_id text, p_redirect_uri text` | jsonb | yes |
| `agent_hash` | `p_value text` | text |  |
| `agent_issue_tokens` | `p_grant uuid` | jsonb | yes |
| `agent_open` | `p_token text, OUT o_grant uuid, OUT o_org uuid, OUT o_user uuid, OUT o_client text, OUT o_slug text, OUT o_name text, OUT o_scopes text[]` | record | yes |
| `agent_opportunity_ids` | `p_org uuid` | SETOF uuid | yes |
| `agent_person` | `p_org uuid, p_person uuid` | jsonb | yes |
| `agent_prune` |  | integer | yes |
| `agent_refresh` | `p_refresh text, p_client_id text` | jsonb | yes |
| `agent_revoke_on_leave` |  | trigger | yes |
| `agent_revoke_token` | `p_token text` | void | yes |
| `agent_secret` | `p_prefix text` | text |  |
| `agent_session` | `p_token text` | jsonb | yes |
| `agent_set_access` | `p_org uuid, p_enabled boolean, p_allow_writes boolean` | integer | yes |
| `agent_text` | `p_value text, p_max integer` | text |  |
| `agent_tool_scope` | `p_tool text` | text |  |
| `agent_uuid` | `p_value text` | uuid |  |
| `approve_join_request` | `p_request uuid` | uuid |  |
| `assignment_email_wanted` | `p_org uuid, p_user uuid` | boolean | yes |
| `audit_actions` |  | text[] |  |
| `audit_admin_actions` |  | text[] |  |
| `avatar_url_allowed` | `p_url text` | boolean |  |
| `backfill_activities` | `p_org uuid` | jsonb | yes |
| `backlog_cap` | `p_org uuid` | bigint | yes |
| `backlog_state` | `p_org uuid` | TABLE(open_count bigint, cap bigint, saturated boolean) | yes |
| `backlog_state_for_org` | `p_org uuid` | TABLE(open_count bigint, cap bigint, saturated boolean) | yes |
| `bump_icp_version` | `p_org uuid, p_icp uuid, p_diff jsonb, p_quality integer, p_actor uuid` | uuid | yes |
| `bump_icp_version_for_org` | `p_org uuid, p_icp uuid, p_diff jsonb, p_quality integer` | uuid | yes |
| `can_contact` | `p_org uuid, p_email text` | TABLE(allowed boolean, reason text, detail jsonb) | yes |
| `cancel_job` | `p_org uuid, p_job uuid` | boolean | yes |
| `check_quota` | `p_org uuid, p_metric text` | TABLE(used bigint, quota bigint, allowed boolean) | yes |
| `check_quota_internal` | `p_org uuid, p_metric text` | TABLE(used bigint, quota bigint, allowed boolean) | yes |
| `claim_contact_lane` | `p_org uuid, p_email text, p_message uuid` | boolean | yes |
| `claim_due_discovery_queries` | `p_limit integer` | TABLE(id uuid, org_id uuid) | yes |
| `claim_due_recomputes` | `p_limit integer` | TABLE(id uuid, org_id uuid, icp_id uuid, reason text, cursor text) | yes |
| `claim_job_executions` | `p_limit integer, p_worker text` | SETOF job_executions |  |
| `claim_mailbox_send` | `p_mailbox uuid` | boolean |  |
| `claim_outbound_deliveries` | `p_limit integer` | TABLE(id uuid, org_id uuid, kind text, event text, opportunity_id uuid, dedupe_key text, attempts integer, target_enc text, secret_enc text) | yes |
| `claim_research` |  | TABLE(research_domain text, understanding jsonb, is_live boolean) | yes |
| `co_member_ids` |  | SETOF uuid | yes |
| `consent_connected` | `p_a uuid, p_b uuid` | boolean | yes |
| `consent_is_free_mail` | `p_domain text` | boolean |  |
| `consent_login_email` | `p_user uuid` | text | yes |
| `consent_normal_name` | `p_name text` | text |  |
| `consent_org_allows` | `p_org uuid, p_purpose text, p_scope text` | boolean | yes |
| `consent_person_allows` | `p_user uuid, p_purpose text, p_scope text` | boolean | yes |
| `consent_retract_shared_email` | `p_user uuid, p_value text` | integer | yes |
| `consent_scope_rank` | `p_scope text` | integer |  |
| `consent_set` | `p_purpose text, p_granted boolean, p_scope text, p_fields text[], p_surface text, p_org uuid` | consent_grants | yes |
| `consent_visible_to` | `p_subject uuid, p_purpose text, p_viewer uuid` | boolean | yes |
| `consume_rate_limit` | `p_org uuid, p_action text, p_limit integer, p_window_seconds integer, p_per_user boolean` | TABLE(allowed boolean, remaining integer, reset_at timestamp with time zone) | yes |
| `contact_address_add` | `p_kind text, p_value text, p_class text, p_org uuid` | contact_addresses | yes |
| `contact_address_issue_code` | `p_user uuid, p_address uuid` | text | yes |
| `contact_address_remove` | `p_address uuid, p_suppress boolean` | boolean | yes |
| `contact_address_request_code` | `p_address uuid` | boolean | yes |
| `contact_address_verify` | `p_address uuid, p_code text` | boolean | yes |
| `create_organization` | `p_name text, p_slug text, p_domain text` | uuid | yes |
| `default_project_id` | `p_org uuid` | uuid | yes |
| `delete_organization` | `p_org uuid` | void | yes |
| `delete_own_account` |  | void | yes |
| `delete_project` | `p_project uuid, p_move_to uuid` | uuid | yes |
| `demand_forget_erased` |  | trigger | yes |
| `demand_from_activity` |  | trigger | yes |
| `demand_from_outcome` |  | trigger | yes |
| `demand_weights` | `p_org uuid` | TABLE(theme_id uuid, signals bigint, opportunities bigint, value_cents numeric, lost bigint) |  |
| `discoverable_workspaces` |  | TABLE(org_id uuid, org_name text, org_slug text, member_count bigint) | yes |
| `due_enrollments_fair` | `p_now timestamp with time zone, p_limit integer` | TABLE(id uuid, org_id uuid) |  |
| `due_sends_fair` | `p_now timestamp with time zone, p_limit integer` | TABLE(id uuid, org_id uuid, scheduled_at timestamp with time zone) |  |
| `duplicate_people` | `p_org uuid, p_limit integer` | TABLE(person_a uuid, person_b uuid, company_id uuid, matched_on text) |  |
| `enforce_exchange_quota` |  | trigger | yes |
| `enforce_same_org_refs` |  | trigger | yes |
| `enforce_seat_limit` |  | trigger | yes |
| `engine_only_exposed` |  | TABLE(function_name text, role_name text) |  |
| `enqueue_company_followups` |  | trigger | yes |
| `erase_contact` | `p_org uuid, p_email text, p_actor uuid` | jsonb | yes |
| `erase_contact_for_org` | `p_org uuid, p_email text` | jsonb | yes |
| `exchange_apply_regulated` |  | trigger | yes |
| `exchange_attention` | `p_org uuid` | TABLE(kind text, intro_id uuid, title text, subject text, at timestamp with time zone) | yes |
| `exchange_audit_intro` | `p_intro exchange_intros, p_action text, p_meta jsonb` | void | yes |
| `exchange_budget_band` | `p_amount numeric, p_currency text` | text |  |
| `exchange_buyer_verified` | `p_org uuid` | boolean | yes |
| `exchange_card_k` |  | integer |  |
| `exchange_compact` | `p numeric` | text |  |
| `exchange_confirm_need` | `p_need uuid` | boolean | yes |
| `exchange_decide_intro` | `p_intro uuid, p_accept boolean` | text | yes |
| `exchange_demand_k` |  | integer |  |
| `exchange_evidence_follows_offering` |  | trigger | yes |
| `exchange_expire` |  | jsonb | yes |
| `exchange_intro_detail` | `p_intro uuid` | jsonb | yes |
| `exchange_intro_list` | `p_org uuid` | TABLE(id uuid, match_id uuid, side text, direction text, state text, need_id uuid, offering_title text, provider_name text, buyer_name text, need_summary text, category_id uuid, message text, unread boolean, last_activity_at timestamp with time zone, created_at timestamp with time zone) | yes |
| `exchange_intro_side` | `p_intro exchange_intros` | text | yes |
| `exchange_intro_weekly_cap` |  | integer |  |
| `exchange_is_intro_party` | `p_intro uuid` | boolean | yes |
| `exchange_lift_suspension` | `p_org uuid` | boolean | yes |
| `exchange_magnitude_band` | `p numeric` | text |  |
| `exchange_mark_intro_read` | `p_intro uuid` | void | yes |
| `exchange_mark_notification_read` | `p_org uuid, p_ids uuid[]` | integer | yes |
| `exchange_mark_notifications_read` | `p_org uuid` | integer | yes |
| `exchange_market_demand` | `p_org uuid` | TABLE(category_id uuid, region text, open_requests bigint, new_30d bigint, hot bigint) | yes |
| `exchange_match_guard` |  | trigger | yes |
| `exchange_matched_cards` | `p_org uuid` | TABLE(match_id uuid, need_id uuid, offering_id uuid, offering_title text, category_id uuid, level smallint, quantity_band text, budget_band text, place text, timeline text, summary text, must_haves text, unit text, score smallint, computed_at timestamp with time zone) | yes |
| `exchange_metrics` | `p_days integer` | TABLE(metric text, value numeric, of_total bigint, note text) | yes |
| `exchange_my_reports` | `p_org uuid` | TABLE(id uuid, subject_type text, subject_id uuid, reason text, detail text, created_at timestamp with time zone) | yes |
| `exchange_my_suspension` | `p_org uuid` | text | yes |
| `exchange_need_declared` |  | trigger | yes |
| `exchange_need_limits` |  | trigger | yes |
| `exchange_need_recipients` | `p_need exchange_needs` | SETOF uuid | yes |
| `exchange_need_visibility` |  | trigger | yes |
| `exchange_needs_due` | `p_limit integer` | TABLE(need_id uuid, org_id uuid, key text) | yes |
| `exchange_offering_follows_provider` |  | trigger | yes |
| `exchange_open` |  | boolean | yes |
| `exchange_origin_is_permanent` |  | trigger |  |
| `exchange_profile_verification_is_platform_only` |  | trigger | yes |
| `exchange_prune` |  | jsonb | yes |
| `exchange_prune_notifications` |  | integer | yes |
| `exchange_queue_notifications` |  | jsonb | yes |
| `exchange_quota_used` | `p_org uuid, p_metric text` | bigint | yes |
| `exchange_quotas` | `p_org uuid` | TABLE(metric text, used bigint, quota bigint) | yes |
| `exchange_recall_offerings` | `p_need uuid, p_limit integer` | SETOF uuid |  |
| `exchange_refuse_suspended` |  | trigger | yes |
| `exchange_region` | `p_country text` | text |  |
| `exchange_report` | `p_subject_type text, p_subject_id uuid, p_reason text, p_detail text` | uuid | yes |
| `exchange_report_outcome` | `p_intro uuid, p_outcome text, p_reason text` | void | yes |
| `exchange_report_queue` |  | TABLE(report_id uuid, filed_at timestamp with time zone, reason text, detail text, subject_type text, subject_id uuid, subject_org uuid, subject_org_name text, open_reports_on_org bigint, distinct_reporters_on_org bigint, org_suspended boolean) | yes |
| `exchange_request_intro` | `p_match uuid, p_message text` | uuid | yes |
| `exchange_require_open` |  | void | yes |
| `exchange_resolve_report` | `p_report uuid, p_action text, p_note text` | text | yes |
| `exchange_score_intent` | `p_category uuid, p_requirement jsonb, p_budget_max numeric, p_currency text, p_timeline text, OUT dimensions jsonb, OUT band text` | record | yes |
| `exchange_send_message` | `p_intro uuid, p_body text` | uuid | yes |
| `exchange_set_match_state` | `p_match uuid, p_state text` | boolean | yes |
| `exchange_share_contact` | `p_intro uuid` | void | yes |
| `exchange_skip_suspended_notice` |  | trigger | yes |
| `exchange_suspended` | `p_org uuid` | boolean | yes |
| `exchange_withdraw_intro` | `p_intro uuid` | void | yes |
| `experiment_counts` | `p_experiment uuid, p_as_of timestamp with time zone` | TABLE(arm text, exposed integer, converted integer, pending integer) | yes |
| `experiment_counts_by_user` | `p_experiment uuid, p_as_of timestamp with time zone` | TABLE(user_id uuid, arm text, exposed integer, converted integer, pending integer) | yes |
| `experiment_guardrails` | `p_experiment uuid, p_as_of timestamp with time zone` | TABLE(arm text, contacted integer, incidents integer, bounced integer, unsubscribed integer, complained integer) | yes |
| `experiment_habit_exception` | `p_experiment uuid, p_user uuid, p_reason text` | integer | yes |
| `experiment_metric_kinds` | `p_metric text` | text[] |  |
| `experiments_follow_memory` |  | trigger | yes |
| `experiments_follow_rule` |  | trigger | yes |
| `experiments_revert_habit` |  | trigger | yes |
| `export_contact` | `p_org uuid, p_email text` | jsonb | yes |
| `export_contact_for_org` | `p_org uuid, p_email text` | jsonb | yes |
| `export_my_learning` | `p_org uuid` | jsonb |  |
| `export_organization` | `p_org uuid` | jsonb | yes |
| `fail_recompute` | `p_request uuid, p_error text` | void | yes |
| `fill_project_id` |  | trigger | yes |
| `finish_discovery_run` | `p_run uuid, p_status text, p_stop_reason text, p_error text, p_cursor text, p_total bigint` | void | yes |
| `finish_outbound_delivery` | `p_id uuid, p_ok boolean, p_status integer, p_error text` | text | yes |
| `firewall_company_became_exchange` |  | trigger | yes |
| `firewall_drop_exchange_company_job` |  | trigger | yes |
| `firewall_mark_exchange_company` |  | trigger | yes |
| `firewall_opportunity_moved` |  | trigger | yes |
| `firewall_refuse_exchange_company` |  | trigger | yes |
| `firewall_refuse_exchange_enrichment` |  | trigger | yes |
| `firewall_refuse_exchange_enrollment` |  | trigger | yes |
| `firewall_refuse_exchange_provider_contact` |  | trigger | yes |
| `firewall_stop_sequences` | `p_company uuid, p_opportunity uuid` | void | yes |
| `flag_contradictions` | `p_org uuid, p_subject_type text, p_subject uuid` | integer | yes |
| `guard_activity_authorship` |  | trigger |  |
| `guard_invitation_owner` |  | trigger | yes |
| `guard_mailbox_safety` |  | trigger |  |
| `guard_membership_owner` |  | trigger | yes |
| `guard_message_integrity` |  | trigger |  |
| `guard_organization_reserved` |  | trigger |  |
| `guard_profile_email` |  | trigger |  |
| `handle_new_user` |  | trigger | yes |
| `has_org_role` | `target_org uuid, min_role org_role` | boolean | yes |
| `hubspot_status` | `p_org uuid` | TABLE(hub_id text, connected_at timestamp with time zone, last_synced_at timestamp with time zone, last_sync_error text, is_enabled boolean) | yes |
| `increment_usage` | `p_org uuid, p_metric text, p_amount bigint` | TABLE(used bigint, quota bigint, allowed boolean) | yes |
| `increment_usage_internal` | `p_org uuid, p_metric text, p_amount bigint` | TABLE(used bigint, quota bigint, allowed boolean) | yes |
| `is_project_member` | `p_project uuid` | boolean | yes |
| `is_suppressed` | `p_org uuid, p_email text` | boolean |  |
| `issue_unsubscribe_token` |  | trigger | yes |
| `jsonb_keys_within` | `p_obj jsonb, p_allowed text[]` | boolean |  |
| `keep_people_apart` | `p_org uuid, p_one uuid, p_other uuid` | void | yes |
| `kn_add_identifier` | `p_entity uuid, p_scheme text, p_value text, p_quote text, p_url text` | text | yes |
| `kn_contribute_org` | `p_org uuid` | integer | yes |
| `kn_document_state` | `p_url text` | TABLE(id uuid, etag text, last_modified text, content_hash text, section_hashes jsonb, fetched_at timestamp with time zone, http_status integer) | yes |
| `kn_enqueue_ingest` | `p_target text, p_reason text, p_priority integer` | uuid | yes |
| `kn_entity_for_domain` | `p_domain text` | uuid | yes |
| `kn_finish_ingest` | `p_job uuid, p_owner text, p_status text, p_error text` | boolean | yes |
| `kn_hash` | `p_value text` | text |  |
| `kn_is_tombstoned` | `p_scheme text, p_value text` | boolean | yes |
| `kn_lease_ingest` | `p_owner text, p_limit integer, p_seconds integer` | SETOF kn_ingest_jobs | yes |
| `kn_note_document` | `p_url text, p_status integer, p_etag text, p_last_modified text, p_content_hash text, p_sections jsonb` | TABLE(document_id uuid, changed boolean) | yes |
| `kn_read_due` | `p_domain text, p_hours integer` | boolean | yes |
| `kn_record_channel` | `p_entity uuid, p_kind text, p_purpose text, p_value text, p_quote text, p_url text` | uuid | yes |
| `kn_record_fact` | `p_entity uuid, p_attr text, p_value jsonb, p_quote text, p_url text, p_licence text` | uuid | yes |
| `kn_record_owner_fact` | `p_org uuid, p_entity uuid, p_attr text, p_value jsonb` | uuid | yes |
| `kn_refresh_search` | `p_entity uuid` | void | yes |
| `kn_remove_domain` | `p_domain text, p_reason text` | integer | yes |
| `kn_retire_removed_channels` |  | trigger | yes |
| `kn_retract_org` | `p_org uuid` | integer | yes |
| `kn_role_purpose` | `p_local text` | text |  |
| `kn_search` | `p_query text, p_kind text, p_country text, p_limit integer` | TABLE(entity_id uuid, kind text, name text, primary_domain text, country text, rank real) | yes |
| `kn_upsert_org` | `p_domain text, p_name text, p_country text, p_source text` | uuid | yes |
| `linkedin_key` | `p_url text` | text |  |
| `list_members_same_org` |  | trigger |  |
| `mailbox_daily_cap` | `p_mailbox uuid` | integer |  |
| `mailbox_remaining_today` | `p_mailbox uuid` | integer |  |
| `may_leave_workspace` | `p_opportunity uuid` | boolean | yes |
| `memories_origin_from_source` |  | trigger |  |
| `merge_companies` | `p_org uuid, p_winner uuid, p_loser uuid, p_reason text, p_actor uuid, p_method text, p_confidence confidence` | uuid | yes |
| `merge_companies_for_org` | `p_org uuid, p_winner uuid, p_loser uuid, p_reason text` | uuid | yes |
| `merge_duplicate_evidence` | `p_org uuid, p_subject_type text, p_subject uuid` | integer | yes |
| `merge_people` | `p_org uuid, p_winner uuid, p_loser uuid, p_reason text, p_actor uuid` | uuid | yes |
| `merge_people_for_org` | `p_org uuid, p_winner uuid, p_loser uuid, p_reason text` | uuid | yes |
| `message_opportunity` | `p_message messages` | uuid | yes |
| `mfa_satisfied` |  | boolean | yes |
| `migration_0031_applied` |  | boolean |  |
| `migration_0032_applied` |  | boolean |  |
| `migration_0033_applied` |  | boolean |  |
| `migration_0034_applied` |  | boolean |  |
| `migration_0035_applied` |  | boolean |  |
| `migration_0036_applied` |  | boolean |  |
| `migration_0037_applied` |  | boolean |  |
| `migration_0038_applied` |  | boolean |  |
| `migration_0039_applied` |  | boolean |  |
| `migration_0040_applied` |  | boolean |  |
| `migration_0041_applied` |  | boolean |  |
| `migration_0042_applied` |  | boolean |  |
| `migration_0043_applied` |  | boolean |  |
| `migration_0044_applied` |  | boolean |  |
| `migration_0045_applied` |  | boolean |  |
| `migration_0046_applied` |  | boolean |  |
| `migration_0047_applied` |  | boolean |  |
| `migration_0048_applied` |  | boolean |  |
| `migration_0049_applied` |  | boolean |  |
| `migration_0050_applied` |  | boolean |  |
| `migration_0051_applied` |  | boolean |  |
| `migration_0052_applied` |  | boolean |  |
| `migration_0053_applied` |  | boolean |  |
| `migration_0054_applied` |  | boolean |  |
| `migration_0055_applied` |  | boolean |  |
| `migration_0056_applied` |  | boolean |  |
| `migration_0057_applied` |  | boolean |  |
| `migration_0058_applied` |  | boolean |  |
| `migration_0059_applied` |  | boolean |  |
| `migration_0060_applied` |  | boolean |  |
| `migration_0061_applied` |  | boolean |  |
| `migration_0062_applied` |  | boolean |  |
| `migration_0063_applied` |  | boolean |  |
| `migration_0064_applied` |  | boolean |  |
| `migration_0065_applied` |  | boolean |  |
| `migration_0066_applied` |  | boolean |  |
| `migration_0067_applied` |  | boolean |  |
| `migration_0068_applied` |  | boolean |  |
| `migration_0069_applied` |  | boolean |  |
| `migration_0070_applied` |  | boolean |  |
| `migration_0071_applied` |  | boolean |  |
| `migration_0072_applied` |  | boolean |  |
| `migration_0073_applied` |  | boolean |  |
| `migration_0074_applied` |  | boolean |  |
| `migration_0075_applied` |  | boolean |  |
| `migration_0076_applied` |  | boolean |  |
| `migration_0077_applied` |  | boolean |  |
| `migration_0078_applied` |  | boolean |  |
| `migration_0079_applied` |  | boolean |  |
| `migration_0080_applied` |  | boolean |  |
| `migration_0081_applied` |  | boolean |  |
| `migration_0082_applied` |  | boolean |  |
| `migration_0083_applied` |  | boolean |  |
| `migration_0084_applied` |  | boolean |  |
| `migration_0085_applied` |  | boolean |  |
| `migration_0086_applied` |  | boolean |  |
| `migration_0087_applied` |  | boolean |  |
| `migration_0088_applied` |  | boolean |  |
| `migration_0089_applied` |  | boolean |  |
| `migration_0090_applied` |  | boolean |  |
| `migration_0091_applied` |  | boolean |  |
| `migration_0092_applied` |  | boolean |  |
| `migration_0093_applied` |  | boolean |  |
| `migration_0094_applied` |  | boolean |  |
| `migration_0095_applied` |  | boolean |  |
| `migration_0096_applied` |  | boolean |  |
| `migration_0097_applied` |  | boolean |  |
| `migration_0098_applied` |  | boolean |  |
| `migration_0099_applied` |  | boolean |  |
| `migration_0100_applied` |  | boolean |  |
| `migration_0101_applied` |  | boolean |  |
| `migration_0102_applied` |  | boolean |  |
| `migration_0103_applied` |  | boolean |  |
| `migration_0104_applied` |  | boolean |  |
| `migration_0105_applied` |  | boolean |  |
| `migration_0106_applied` |  | boolean |  |
| `migration_0107_applied` |  | boolean |  |
| `migration_0108_applied` |  | boolean |  |
| `migration_0109_applied` |  | boolean |  |
| `my_reveal_counts` |  | TABLE(address_id uuid, last_30_days bigint, total bigint) | yes |
| `network_companies` | `p_query text, p_limit integer` | TABLE(card jsonb) | yes |
| `network_professionals` | `p_query text, p_limit integer` | TABLE(card jsonb) | yes |
| `network_profile_card` | `p_subject uuid, p_viewer uuid` | jsonb | yes |
| `network_profile_preview` |  | jsonb | yes |
| `notifications_archive` | `p_org uuid, p_ids uuid[]` | integer | yes |
| `notifications_mark_read` | `p_org uuid, p_ids uuid[]` | integer | yes |
| `notifications_set_muted` | `p_org uuid, p_categories text[]` | void | yes |
| `notify` | `p_org uuid, p_user uuid, p_kind text, p_category text, p_priority text, p_title text, p_body text, p_href text, p_subject_type text, p_subject_id uuid, p_group_key text, p_dedupe_key text, p_actor uuid` | void | yes |
| `notify_experiment` |  | trigger | yes |
| `notify_join_request` |  | trigger | yes |
| `notify_member_joined` |  | trigger | yes |
| `notify_opportunity` |  | trigger | yes |
| `notify_quota` |  | trigger | yes |
| `notify_reply` |  | trigger | yes |
| `notify_score_drift` |  | trigger | yes |
| `open_opportunity_count` | `p_org uuid` | bigint | yes |
| `org_admin_ids` | `p_org uuid` | SETOF uuid | yes |
| `org_domain_held` | `p_org uuid` | boolean | yes |
| `org_has_hubspot` | `p_org uuid` | boolean | yes |
| `org_seats` | `p_org uuid` | TABLE(used bigint, quota bigint, allowed boolean) | yes |
| `org_slug` | `p_org uuid` | text | yes |
| `organizations_default_project` |  | trigger | yes |
| `outcome_once` |  | trigger | yes |
| `person_cluster` | `p_org uuid, p_people uuid[]` | uuid[] | yes |
| `person_name_key` | `p_first text, p_last text` | text |  |
| `platform_paused` | `p_scope text, p_org uuid` | text | yes |
| `project_message_activity` |  | trigger | yes |
| `project_message_event_activity` |  | trigger | yes |
| `project_opportunity_activity` |  | trigger | yes |
| `project_outcome_activity` |  | trigger | yes |
| `project_override_activity` |  | trigger | yes |
| `projects_guard` |  | trigger |  |
| `propagate_company_removal` |  | trigger |  |
| `provider_budget_state` | `p_org uuid, p_provider text` | TABLE(used bigint, "limit" bigint, remaining bigint, allowed boolean) | yes |
| `provider_budget_state` | `p_org uuid, p_provider text, p_metric text` | TABLE(used bigint, "limit" bigint, remaining bigint, allowed boolean) | yes |
| `prune_job_executions` | `p_older_than interval` | integer |  |
| `prune_outbound_deliveries` |  | integer | yes |
| `prune_provider_cache` |  | integer | yes |
| `prune_rate_limits` | `p_older_than interval` | integer | yes |
| `prune_stale_contacts` | `p_org uuid` | integer | yes |
| `purge_deleted_organizations` | `p_days integer, p_limit integer` | integer | yes |
| `purge_expired_research` |  | integer | yes |
| `put_site_read` | `p_domain text, p_read_at timestamp with time zone, p_pages jsonb` | integer | yes |
| `queue_hot_opportunity` |  | trigger | yes |
| `record_contact_reply` | `p_org uuid, p_email text` | void | yes |
| `record_contact_send` | `p_org uuid, p_email text` | void | yes |
| `record_override` | `p_org uuid, p_subject text, p_entity_type text, p_entity_id uuid, p_system text, p_human text, p_reason text, p_score uuid` | uuid | yes |
| `record_provider_call` | `p_org uuid, p_capability text, p_provider text, p_hash text, p_outcome text, p_credits integer, p_http_status integer, p_latency_ms integer, p_attempts integer, p_error text, p_entity_type text, p_entity_id uuid` | uuid | yes |
| `record_source_failure` | `p_source uuid, p_error text` | void |  |
| `record_source_success` | `p_source uuid` | void |  |
| `record_unsubscribe` | `p_token uuid, p_reason text` | TABLE(suppressed_org_id uuid, suppressed_email text) | yes |
| `release_contact_lane` | `p_org uuid, p_message uuid` | void | yes |
| `request_score_recompute` | `p_org uuid, p_icp uuid, p_reason text` | uuid | yes |
| `request_to_join` | `p_org uuid` | text | yes |
| `requeue_stalled_jobs` | `p_older_than interval` | integer |  |
| `reserve_ai_spend` | `p_org uuid, p_cents integer` | TABLE(used bigint, "limit" bigint, allowed boolean) | yes |
| `reserve_ai_spend_internal` | `p_org uuid, p_cents integer` | TABLE(used bigint, "limit" bigint, allowed boolean) | yes |
| `reserve_provider_credit` | `p_org uuid, p_provider text, p_credits integer` | TABLE(used bigint, "limit" bigint, remaining bigint, allowed boolean) | yes |
| `reserve_provider_credit` | `p_org uuid, p_provider text, p_credits integer, p_metric text` | TABLE(used bigint, "limit" bigint, remaining bigint, allowed boolean) | yes |
| `reserve_public_research` | `p_ip_hash text, p_per_ip_hour integer, p_daily integer` | TABLE(allowed boolean, reason text) | yes |
| `resolve_company` | `p_org uuid, p_domain text, p_provider text, p_provider_id text` | TABLE(company_id uuid, matched_on text) | yes |
| `retire_discovery_for_deleted_icp` |  | trigger |  |
| `retry_job` | `p_org uuid, p_job uuid` | boolean | yes |
| `reveal_work_email` | `p_org uuid, p_person uuid` | jsonb | yes |
| `saturated_org_ids` |  | SETOF uuid | yes |
| `saved_views_cap` |  | trigger | yes |
| `score_calibration` | `p_org uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_observation_days integer, p_as_of timestamp with time zone` | TABLE(score integer, total integer, converted integer) | yes |
| `settle_ai_spend` | `p_org uuid, p_delta integer` | void | yes |
| `settle_ai_spend_internal` | `p_org uuid, p_delta integer` | void | yes |
| `settle_provider_credit` | `p_org uuid, p_provider text, p_reserved integer` | void | yes |
| `stop_outreach_for_deleted_opportunity` |  | trigger |  |
| `touch_updated_at` |  | trigger |  |
| `unmerge_people` | `p_org uuid, p_merge uuid, p_actor uuid` | uuid | yes |
| `unmerge_people_for_org` | `p_org uuid, p_merge uuid` | uuid | yes |
| `usage_limit` | `p_org uuid, p_metric text` | bigint | yes |
| `user_org_ids` |  | SETOF uuid | yes |
| `widen_workspace_purpose` |  | trigger | yes |
| `write_audit_log` | `p_org uuid, p_action text, p_target_type text, p_target_id uuid, p_meta jsonb` | uuid | yes |
| `write_audit_log_internal` | `p_org uuid, p_action text, p_target_type text, p_target_id uuid, p_meta jsonb` | uuid | yes |
