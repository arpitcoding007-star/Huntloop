/**
 * Job name → the function that does it.
 *
 * Typed as a total map over `JobName`, so adding a name to that union without
 * writing a handler is a compile error rather than a job that queues, claims,
 * throws "no handler", retries three times and fails. That failure is
 * particularly nasty because it looks like a bug in the *work* rather than in
 * the wiring.
 */
import type { OrgScope } from "./scope.ts";
import type { JobName, JobRow } from "./queue.ts";

export interface JobContext {
  scope: OrgScope;
  payload: Record<string, unknown>;
  job: JobRow;
  /**
   * Adds work discovered while doing this job.
   *
   * A handler enqueues through `queue.ts` directly today; this is here as the
   * seam for a future runner that batches enqueues into the same transaction
   * as the completion. Not used yet, and deliberately not pretended to be.
   */
  now: Date;
}

export type JobOutcome =
  | { ok: true; result: Record<string, unknown> }
  /**
   * `permanent` skips the remaining attempts.
   *
   * The distinction is worth the field. "The feed timed out" and "the URL has
   * no scheme" both fail; retrying the first is right and retrying the second
   * is three times the noise for the same answer, and buries the first in it.
   */
  | { ok: false; error: string; permanent?: boolean };

export type JobHandler = (ctx: JobContext) => Promise<JobOutcome>;

import { scanSource } from "./handlers/scan-source.ts";
import { collectSignalBatch } from "./handlers/collect-signal-batch.ts";
import { knIngest } from "./ingest/kn-ingest.ts";
import { scheduleScans } from "./handlers/schedule-scans.ts";
import { researchCompanyJob } from "./handlers/research-company.ts";
import { scoreOpportunity } from "./handlers/score-opportunity.ts";
import { enrichPerson } from "./handlers/enrich-person.ts";
import { scheduleSyncs } from "./handlers/schedule-syncs.ts";
import { scheduleSends } from "./handlers/schedule-sends.ts";
import { syncMailbox } from "./handlers/sync-mailbox.ts";
import { advanceEnrollments } from "./handlers/advance-enrollments.ts";
import { sendMessage } from "./handlers/send-message.ts";
import { scheduleLearning } from "./handlers/schedule-learning.ts";
import { analyzePerformanceJob } from "./handlers/analyze-performance.ts";
import { scheduleDiscovery } from "./handlers/schedule-discovery.ts";
import { discoverCompanies } from "./handlers/discover-companies.ts";
import { enrichCompanyJob } from "./handlers/enrich-company.ts";
import { rankContactsJob } from "./handlers/rank-contacts.ts";
import { refreshPersonReason } from "./handlers/refresh-person-reason.ts";
import { resolveEntity } from "./handlers/resolve-entity.ts";
import { researchCompetitorJob } from "./handlers/research-competitor.ts";
import { resolveCompetitorMentions } from "./handlers/resolve-competitor-mentions.ts";
import { purgeContactData } from "./handlers/purge-contact-data.ts";
import { enforceRetention } from "./handlers/enforce-retention.ts";
import { recomputeScores } from "./handlers/recompute-scores.ts";
import { scheduleRecomputes } from "./handlers/schedule-recomputes.ts";
import { scheduleSignalFetches } from "./handlers/schedule-signal-fetches.ts";
import { scheduleResolutions } from "./handlers/schedule-resolutions.ts";
import { scheduleReveals } from "./handlers/schedule-reveals.ts";
import { scheduleSiteRefresh } from "./handlers/schedule-site-refresh.ts";
import { agePriorities } from "./handlers/age-priorities.ts";
import { fetchCompanySignals } from "./handlers/fetch-company-signals.ts";
import { syncHubspot } from "./handlers/sync-hubspot.ts";
import { readHubspotStages, scheduleCrmReadback } from "./handlers/read-hubspot-stages.ts";
import { scheduleFollowups } from "./handlers/schedule-followups.ts";
import { prospectCompetitorCustomers } from "./handlers/prospect-competitor-customers.ts";
import { sendNotifications } from "./handlers/send-notifications.ts";
import { sendOutbound } from "./handlers/send-outbound.ts";
import { sendDigests } from "./handlers/send-digests.ts";
import { scheduleDemand } from "./handlers/schedule-demand.ts";
import { clusterDemandJob } from "./handlers/cluster-demand.ts";
import { matchNeeds } from "./handlers/match-needs.ts";
import { scheduleMatching } from "./handlers/schedule-matching.ts";
import { createIntroOpportunities } from "./handlers/create-intro-opportunities.ts";
import { sendExchangeNotifications } from "./handlers/send-exchange-notifications.ts";
import { schedulePreferences } from "./handlers/schedule-preferences.ts";
import { learnPreferencesJob } from "./handlers/learn-preferences.ts";
import { checkMailboxDomain } from "./handlers/check-mailbox-domain.ts";
import { readCompanyPosts } from "./handlers/read-company-posts.ts";
import { profileCompany } from "./handlers/profile-company.ts";
import { evaluateExperiments } from "./experiments.ts";
import { checkScoreDrift } from "./score-drift.ts";

export const HANDLERS: Record<JobName, JobHandler> = {
  schedule_scans: scheduleScans,
  scan_source: scanSource,
  collect_signal_batch: collectSignalBatch,
  kn_ingest: knIngest,
  research_company: researchCompanyJob,
  score_opportunity: scoreOpportunity,
  enrich_person: enrichPerson,
  schedule_syncs: scheduleSyncs,
  schedule_sends: scheduleSends,
  sync_mailbox: syncMailbox,
  advance_enrollments: advanceEnrollments,
  send_message: sendMessage,
  schedule_learning: scheduleLearning,
  analyze_performance: analyzePerformanceJob,
  schedule_discovery: scheduleDiscovery,
  discover_companies: discoverCompanies,
  enrich_company: enrichCompanyJob,
  rank_contacts: rankContactsJob,
  resolve_entity: resolveEntity,
  research_competitor: researchCompetitorJob,
  resolve_competitor_mentions: resolveCompetitorMentions,
  refresh_person_reason: refreshPersonReason,
  purge_contact_data: purgeContactData,
  enforce_retention: enforceRetention,
  recompute_scores: recomputeScores,
  schedule_recomputes: scheduleRecomputes,
  schedule_signal_fetches: scheduleSignalFetches,
  schedule_resolutions: scheduleResolutions,
  schedule_reveals: scheduleReveals,
  schedule_site_refresh: scheduleSiteRefresh,
  age_priorities: agePriorities,
  fetch_company_signals: fetchCompanySignals,
  read_company_posts: readCompanyPosts,
  sync_hubspot: syncHubspot,
  schedule_crm_readback: scheduleCrmReadback,
  read_hubspot_stages: readHubspotStages,
  schedule_followups: scheduleFollowups,
  prospect_competitor_customers: prospectCompetitorCustomers,
  send_notifications: sendNotifications,
  send_outbound: sendOutbound,
  send_digests: sendDigests,
  schedule_demand: scheduleDemand,
  cluster_demand: clusterDemandJob,
  schedule_matching: scheduleMatching,
  match_needs: matchNeeds,
  create_intro_opportunities: createIntroOpportunities,
  send_exchange_notifications: sendExchangeNotifications,
  schedule_preferences: schedulePreferences,
  learn_preferences: learnPreferencesJob,
  check_mailbox_domain: (ctx) => checkMailboxDomain(ctx),
  profile_company: (ctx) => profileCompany(ctx),
  evaluate_experiments: evaluateExperiments,
  check_score_drift: checkScoreDrift,
};
