/**
 * Public surface of @huntloop/ai.
 *
 * The rule this package holds: nothing here decides *whether* a model may be
 * called. Callers check `isAiConfigured()` and choose what to show when it is
 * false — because "no key" is a normal deployment state and the honest answer
 * to it is a screen that says so, not a fabricated result.
 */

export { AiDeadlineError, isAiConfigured, sourcesUseModel, whyNowUsesModel, withAiDeadline } from "./env.ts";

export {
  MODELS,
  ROUTES,
  ECONOMY_ROUTES,
  economyTasks,
  firstRoute,
  leanRoutes,
  routeFor,
  capabilities,
  estimateCostCents,
  pricedModel,
  type Effort,
  type ModelId,
  type Route,
  type TaskName,
  type TokenUsage,
} from "./models.ts";

export {
  ModelRefusalError,
  createAnthropicClient,
  type ModelClient,
  type ModelRequest,
  type ModelResult,
} from "./client.ts";

export {
  CLAIM_KINDS,
  CONFIDENCES,
  ClaimValidationError,
  assertValidClaim,
  type Claim,
  type ClaimKind,
  type Confidence,
} from "./claims.ts";

export { definePrompt, inputHash, type Prompt } from "./prompt.ts";
export { UNTRUSTED_CONTENT_RULE, wrapUntrusted } from "./untrusted.ts";
export { InvalidUrlError, normalizeUrl, type NormalizedUrl } from "./url.ts";

export { isMissingColumn, nullRecorder, runColumnAttempts, runMemoryColumns, type RunFinish, type RunRecorder, type RunSpend, type RunStart } from "./runs.ts";
export {
  anthropicBatchApi,
  BATCH_DISCOUNT,
  batchCostCents,
  batchingEnabled,
  collectBatch,
  MAX_BATCH_ITEMS,
  prepareBatched,
  settleBatched,
  submitBatch,
  type BatchApi,
  type BatchItem,
  type BatchOutcome,
  type PreparedRun,
} from "./batch.ts";
export { AiSpendRefused, spendHoldCents, spendMeter, withSpendMeter, type SpendMeter, type SpendRpc } from "./spend.ts";
export { runTask, type LLMTask, type RunContext, type TaskResult } from "./task.ts";
export { renderMemory, type RunMemory } from "./memory.ts";

export {
  FIELD_LABELS,
  OWN_SITE_FIELDS,
  RESEARCH_FIELDS,
  researchCompany,
  suppliedResearchPages,
  SUPPLIED_FETCH_MAX_USES,
  type CompanyUnderstanding,
  type OfferFinding,
  type OwnSiteField,
  type ResearchCompanyInput,
  type ResearchField,
  type ResearchFinding,
  type ResearchPage,
} from "./tasks/research-company.ts";

export {
  MAX_MAPPED_PRODUCTS,
  MAX_PRODUCTS_PER_CALL,
  describeProducts,
  mapBusiness,
  type DescribedProduct,
  type DescribeProductsInput,
  type MapBusinessInput,
  type MappedBusiness,
  type SiteLink,
} from "./tasks/map-business.ts";

/**
 * Reading a *third party's* site, which is a stricter job than reading the
 * customer's own. Its output becomes sentences a salesperson repeats to a
 * prospect about a company that is not present to correct them, so pricing is
 * fact-or-nothing and an unsourced strength is refused.
 */
export {
  COMPETITOR_FIELDS,
  COMPETITOR_FIELD_LABELS,
  isCompetitorField,
  researchCompetitor,
  type CompetitorField,
  type CompetitorFinding,
  type CompetitorProfile,
  type ResearchCompetitorInput,
} from "./tasks/research-competitor.ts";

export {
  MAX_RECOMMENDATIONS,
  SOURCE_KINDS,
  icpElements,
  recommendSources,
  type IcpOffer,
  type IcpSummary,
  type SourceKind,
  type SourceRecommendation,
} from "./tasks/recommend-sources.ts";

export {
  ICP_REGIONS,
  ICP_SIZE_BANDS,
  draftBases,
  draftIcp,
  type DraftedField,
  type IcpDraft,
  type IcpDraftInput,
  type PersonaDraftOutput,
} from "./tasks/draft-icp.ts";

export {
  PRIORITIES,
  SCORE_DIMENSIONS,
  briefColumns,
  qualifyOpportunity,
  type Priority,
  type Qualification,
  type QualificationBrief,
  type QualificationEvidence,
  type ObservedEvidence,
  type QualifyInput,
  type ScoreDimensionLabel,
  type ScoredDimension,
} from "./tasks/qualify-opportunity.ts";

export {
  MAX_DEMAND_MENTIONS,
  REPLY_CLASSES,
  classifyReply,
  type DemandMention,
  type ReplyClass,
  type ReplyClassification,
  type ReplyInput,
} from "./tasks/classify-reply.ts";

export {
  BANNED_PHRASES,
  DeclaredDataRefused,
  MAX_BODY_CHARS,
  competitorMayBeNamed,
  findBannedPhrase,
  findForbiddenCompetitor,
  personalizeMessage,
  type MessageCompetitor,
  type MessageEvidence,
  type PersonalizeInput,
  type PersonalizedMessage,
} from "./tasks/personalize-message.ts";

export {
  MAX_DRAFTED_RULES,
  draftScoringRules,
  type DraftRulesInput,
  type DraftedRule,
} from "./tasks/draft-scoring-rules.ts";

export {
  FINDING_KINDS,
  MAX_FINDINGS,
  MIN_LEARNING_SIGNALS,
  analyzePerformance,
  canonicalExpression,
  countSignals,
  type AnalyzeInput,
  type DecisionRecord,
  type Finding,
  type FindingKind,
  type FindingProposal,
  type MemoryProposal,
  type CompetitorRecord,
  type DemandThemeRecord,
  type OutcomeRecord,
  type PerformanceAnalysis,
  type RuleProposal,
  type SourcePerformance,
} from "./tasks/analyze-performance.ts";

export {
  EVENT_TYPES,
  MAX_SIGNALS,
  extractSignals,
  type EventType,
  type ExtractedSignal,
  type SignalDocument,
} from "./tasks/extract-signals.ts";

export {
  URGENCIES,
  explainWhyNow,
  groundableClaims,
  type Urgency,
  type WhyNow,
  type WhyNowInput,
} from "./tasks/explain-why-now.ts";

export {
  eventDateOf,
  matchedTrigger,
  recentClaims,
  restsOnRecentClaim,
  whyNowFromEvidence,
  type DatedEvidence,
  type WhyNowRulesInput,
} from "./why-now-rules.ts";

export { categoryOf, directionOf, parseIntake, summaryOf } from "./intake-parse.ts";

export { recommendFromCatalog, SOURCE_CATALOG, type CatalogSource } from "./source-catalog.ts";

export {
  MAX_FACTS,
  explainPerformance,
  type ExplainPerformanceInput,
  type NarrativeLine,
  type PerformanceFact,
  type PerformanceNarrative,
} from "./tasks/explain-performance.ts";

export {
  MAX_COMPETITOR_FACTS,
  summarizeCompetitor,
  type CompetitorSummaryNarrative,
  type SummarizeCompetitorInput,
} from "./tasks/summarize-competitor.ts";

export {
  MAX_HISTORY,
  MAX_QUESTION_CHARS,
  citableClaims,
  salesAgent,
  type AgentAnswer,
  type AgentInput,
  type AgentContext,
  type AgentTurn,
} from "./tasks/sales-agent.ts";

export {
  ASSISTANT_MAX_HISTORY,
  ASSISTANT_MAX_QUESTION,
  ASSISTANT_MAX_RECORDS,
  assistantRefs,
  workspaceAssistant,
  type AssistantAction,
  type AssistantActionKind,
  type AssistantAnswer,
  type AssistantInput,
  type AssistantRecord,
  type AssistantRecordType,
} from "./tasks/workspace-assistant.ts";

export {
  MAX_CLUSTER_SIGNALS,
  MAX_NEW_THEMES,
  clusterDemand,
  type ClusterInput,
  type ClusterOutput,
  type DemandKind,
} from "./tasks/cluster-demand.ts";

export {
  MAX_NEW_PREFERENCES,
  MAX_PREFERENCE_NOTES,
  MIN_PREFERENCE_SUPPORT,
  inferPreferences,
  type InferInput,
  type InferOutput,
  type InferredCategory,
  type InferredPreference,
  type InferredTask,
} from "./tasks/infer-preferences.ts";

export {
  MAX_INTAKE_TURNS,
  MAX_KEYS_PER_TURN,
  attributesFor,
  completeness,
  mergeTurn,
  nextKeys,
  type Completeness,
  type FieldKind,
  type IntakeAttribute,
  type IntakeDirection,
  type KnownField,
  type Requirement,
} from "./intake.ts";

export {
  MAX_INTAKE_CATEGORIES,
  MAX_INTAKE_TEXT,
  classifyIntake,
  type ClassifyIntakeInput,
  type ClassifyIntakeOutput,
} from "./tasks/intake-classify.ts";

export {
  MAX_ANSWER_CHARS,
  MAX_QUICK_REPLIES,
  MAX_VALUE_CHARS,
  intakeTurn,
  type IntakeTurnInput,
  type IntakeTurnOutput,
} from "./tasks/intake-turn.ts";
export { briefTurn, MAX_BRIEF_ANSWER_CHARS, type BriefTurnInput, type BriefTurnOutput } from "./tasks/brief-turn.ts";

export {
  MAX_EXPLAIN_CANDIDATES,
  MAX_MUST_HAVES,
  explainMatch,
  requirementFit,
  type ExplainEvidence,
  type ExplainMatchInput,
  type ExplainMatchOutput,
  type ExplainedCandidate,
} from "./tasks/explain-match.ts";

export {
  MAX_SUPPLY_PAGE_CHARS,
  readSupplyPage,
  type ReadSupplyPageInput,
  type ReadSupplyPageOutput,
} from "./tasks/read-supply-page.ts";
