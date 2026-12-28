/**
 * Public surface of @huntloop/jobs.
 *
 * ── Where the tick comes from ────────────────────────────────────────────
 *
 * The queue is `job_executions` in Postgres, always. What varies is who calls
 * `tick()`, and there are two supported answers:
 *
 *   Vercel Cron    `vercel.json` schedules `/api/jobs/tick`, which
 *                  authenticates with `CRON_SECRET` and calls `tick()`. This
 *                  is the default and needs no third-party account.
 *   Inngest        When `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` are set,
 *                  `/api/inngest` serves the same handlers on Inngest's
 *                  schedule and retry semantics instead.
 *
 * Both drive the same `tick()`. That is the point of the split: the durability
 * of the work does not depend on which scheduler is configured, so moving
 * between them is an operations decision rather than a migration. See
 * `isInngestConfigured()`.
 *
 * ── What this package does not export ────────────────────────────────────
 *
 * The admin client. `OrgScope` is the only way a handler reaches the database,
 * and it is bound to one org id — see `scope.ts` for why that is mechanical
 * rather than a convention. `adminClient()` is exported for the runner and for
 * the tests that inject a fake, and for nothing else.
 */

export { OrgScope, adminClient, setAdminClientForTests } from "./scope.ts";

export {
  claim,
  enqueue,
  lastSweepSeconds,
  markFailed,
  oldestDueSeconds,
  requeueStalled,
  succeed,
  type EnqueueOptions,
  type Enqueued,
  type JobName,
  type JobRow,
} from "./queue.ts";

export { EXCHANGE_ORIGIN, isExchangeOrigin, refusesExchange } from "./firewall.ts";
export { HANDLERS, type JobContext, type JobHandler, type JobOutcome } from "./registry.ts";
export { sweep, tick, TICK_DEFAULTS, type TickOptions, type TickReport } from "./runner.ts";

/* Product email (Resend). Sending is safe from the app; anything that needs
   the service-role client (admins' addresses, digests) runs as a job. */
export {
  emailConfig,
  isEmailConfigured,
  sendEmail,
  type EmailMessage,
  type SendResult,
} from "./email/resend.ts";
export {
  assignedEmail,
  contactEmail,
  digestEmail,
  escapeHtml,
  invitationEmail,
  joinApprovedEmail,
  joinRequestEmail,
  quotaEmail,
  type RenderedEmail,
} from "./email/templates.ts";
export { verifyDigestUnsubscribeToken } from "./email/digest-token.ts";
export { disableDigest } from "./handlers/send-digests.ts";
export { verifyExchangeUnsubscribeToken } from "./email/exchange-token.ts";
export { disableExchangeEmails } from "./handlers/send-exchange-notifications.ts";

export {
  FetchRefused,
  assertFetchable,
  fetchPage,
  type FetchedPage,
} from "./fetch.ts";

export { OUTBOUND_EVENTS, checkOutboundTarget, type OutboundEvent } from "./outbound.ts";
export { sendOutboundTest } from "./handlers/send-outbound.ts";

export {
  UnreadableContent,
  canonicalize,
  extract,
  hash,
  urlHash,
  type ExtractedDocument,
  type Extraction,
} from "./extract.ts";

/* Reading the web politely: robots.txt, per-host pacing, Markdown, PDFs and
   whole-site reads (docs/decisions/web-reading.md, phases 1–3). */
export {
  MAX_PDF_BYTES,
  extractDocument,
  looksLikeJavaScriptShell,
  politeFetch,
  readPage,
  type ReadPage,
} from "./web/read.ts";
export { RobotsRefused, isAllowed, parseRobots } from "./web/robots.ts";
export { htmlToMarkdown } from "./web/markdown.ts";
export { MAX_RENDERED_PER_SITE, SITE_KINDS, readSite, type SiteKind, type SitePage, type SiteRead } from "./web/site.ts";
/* Phase 4: JavaScript pages through the `web.render` provider. */
export {
  NEEDS_BROWSER_MESSAGE,
  markdownToText,
  providerRenderer,
  renderPastedPage,
  setRendererForTests,
  type RenderResult,
  type Renderer,
} from "./web/render.ts";
export { readBusinessPages, readBusinessSite, type BusinessLink, type BusinessPage, type BusinessSite } from "./web/business.ts";
export { databaseSiteCache } from "./web/site-cache.ts";
/* The site reader for research started outside the queue (onboarding, public research). */
export { researchPagesFor, researchReadsSite } from "./handlers/research-company.ts";
export { REMOVAL_FILE_PATH, REMOVAL_TXT_PREFIX, removalAvailable, removalDomain, removalToken, removeOwnDomain, type RemovalResult } from "./ingest/kn-removal.ts";


export { AiUnavailable, runForOrg } from "./ai.ts";

/**
 * Whether Inngest is configured to drive the tick.
 *
 * Both keys, not either. The event key publishes and the signing key
 * authenticates the callbacks Inngest makes back to us; one without the other
 * is a half-wired integration that fails at the first invocation, and it fails
 * in the direction where jobs silently stop rather than loudly break.
 */
export function isInngestConfigured(): boolean {
  return Boolean(
    process.env.INNGEST_EVENT_KEY?.trim() && process.env.INNGEST_SIGNING_KEY?.trim(),
  );
}

/**
 * The secret a cron invocation must present.
 *
 * Returns null when unset, and the route refuses every request in that state.
 * Failing closed matters here more than it looks: `/api/jobs/tick` runs work
 * for every tenant, and an unauthenticated version of it is a way for anyone
 * to make this deployment fetch arbitrary URLs and spend its model budget.
 */
export function cronSecret(): string | null {
  return process.env.CRON_SECRET?.trim() || null;
}

export {
  MailboxUnavailable,
  authorize,
  configuredProviders,
  isProviderConfigured,
  pickMailbox,
  providerFor,
  type AuthorizedMailbox,
  type OAuthTokens,
  type ProviderId,
} from "./mailbox/index.ts";

/**
 * The reach estimate, called by the ICP screen during onboarding.
 *
 * Exported from this package rather than from `apps/web` because a provider
 * call needs the service-role client, and `scope.ts` is the only runtime file
 * permitted to hold it. See the header of `reach.ts` for the full argument.
 */
export { estimateReach, type ReachEstimate } from "./reach.ts";

/** Read by `saveCampaignAction` to release enrollments when a campaign starts. */
export { CAMPAIGN_NOT_RUNNING } from "./enrollment-reasons.ts";

/* The last look before an unattended send, exported so the approval screen
   shows a person the same findings (ML-4). One rule set, two readers. */
export { bareDomain, checkContent } from "./gate.ts";

/**
 * The first sixty seconds of a workspace.
 *
 * Exported for the onboarding "building" screen, which drives the stages in
 * order so it can report progress. The handlers underneath are the same ones
 * the cron runner calls — see `first-run.ts` for why this is not a second
 * implementation of discovery.
 */
export {
  FIRST_RUN_STAGES,
  PROFILE_QUERY_NAME,
  ensureDiscoveryQuery,
  stageContacts,
  stageDiscover,
  stageEnrich,
  stageExplain,
  stageScore,
  type FirstRunStage,
  type StageResult,
} from "./first-run.ts";

/**
 * The anonymous half of the funnel.
 *
 * Exported from this package because `public_research` has RLS on with no
 * policy — nothing reads it through PostgREST — so it needs the service-role
 * client, which only `scope.ts` may hold. See `public-research.ts` for why a
 * SECURITY DEFINER function granted to `anon` would be strictly worse.
 */
export {
  hashIp,
  lookupPublicResearch,
  publicResearchEnabled,
  recordPublicResearch,
  reserveAnonymousResearch,
  type AllowanceDecision,
  type CachedResearch,
} from "./public-research.ts";

/**
 * Look-alike expansion, exported for the discovery screen as well as the
 * first run — a user editing a saved search should be able to see what their
 * example companies contributed, not only a user setting one up.
 */
export {
  expandWithLookAlikes,
  type LookAlikeResult,
} from "./look-alike.ts";
