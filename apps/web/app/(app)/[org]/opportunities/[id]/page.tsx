import { notFound } from "next/navigation";
import { sentenceCase } from "../../../../../lib/sentence-case";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  ClaimBadge,
  EmptyState,
  EvidenceList,
  Freshness,
  PageHeader,
  PriorityBadge,
  ScorePill,
  SectionLabel,
} from "@huntloop/ui";
import { BriefcaseBusiness, ChevronDown, ExternalLink, Mail } from "lucide-react";
import { getOpportunity } from "../../../../../lib/data/opportunities";
import { hostOf, triggerLabel } from "../../../../../lib/data/opportunity-map";
import { hasHubspot, listCampaignTargets } from "../../../../../lib/data/outreach";
import { listMembers } from "../../../../../lib/data/team";
import { canSpend, canWrite, currentViewer } from "../../../../../lib/data/membership";
import { getConversation } from "../../../../../lib/data/conversation";
import { getNudge } from "../../../../../lib/data/nudges";
import { LearningNudge } from "../../dashboard/LearningNudge";
import { getTimeline } from "../../../../../lib/data/activity";
import { getMeetingToReview } from "../../../../../lib/data/meetings";
import { AgentPanel } from "./AgentPanel";
import { AtAGlance } from "./AtAGlance";
import { ActivityPanel } from "./ActivityPanel";
import { MeetingReview } from "./MeetingReview";
import { NextStepBar } from "./NextStepBar";
import { OpportunityActions } from "./OpportunityActions";
import { getCompanyIntel } from "../../../../../lib/data/company-intel";
import { FitCard, ProblemsCard, RaiseConfidenceCard, WhatTheyUseCard } from "./BriefSections";
import { DealValue } from "./DealValue";
import { WhyNowButton } from "./WhyNowButton";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { OpportunityPager } from "./OpportunityPager";
import { PhoneMoreActions, PhoneOpportunityBar } from "./PhoneOpportunityBar";
import { PageCommands } from "../../../../../lib/page-commands";
import { clockFor } from "../../../../../lib/data/source";

/**
 * The §47 company/opportunity page — the screen the product is judged on.
 *
 * Section order follows §47 exactly, and the order is the argument: what the
 * verdict is, why this company, what they do, what's wrong, *what proves it*,
 * why now, who to talk to, what to say. One exception (owner, 15 Dec 2026):
 * the dated triggers and the score's parts come first, as pictures, and the
 * longer explanations fold under their first line. Evidence sits above the outreach
 * angle rather than below it, because a user who reads the angle first has
 * already accepted the claim.
 *
 * Two rules show up here as visible behaviour rather than as prose:
 *
 *   · Any field the research did not establish says so (§78). "Not
 *     established" is rendered as an explicit muted statement, never as an
 *     empty section that reads as though nothing was wrong.
 *   · A contact with no verified address shows no address (§78, "do not
 *     fabricate contact details") and says why the button is disabled.
 *
 * Data comes through lib/data — fixtures until Supabase is configured, with a
 * banner saying so.
 */
export default async function OpportunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string; id: string }>;
  searchParams: Promise<{ ask?: string | string[] }>;
}) {
  const [{ org, id }, query] = await Promise.all([params, searchParams]);

  /* PERF-102: one wave for everything that needs only the URL. The timeline is
     keyed by the opportunity id it already has; it is settled rather than
     awaited raw, so a malformed id (which getOpportunity answers with a 404)
     cannot turn into a 500 from the timeline's own query. */
  const [
    { data: o, source },
    viewer,
    { data: members },
    { data: campaigns },
    { data: conversation },
    { data: crmConnected },
    nudge,
    timelineResult,
  ] =
    await Promise.all([
      getOpportunity(org, id),
      currentViewer(org),
      /* Members and campaigns are loaded here rather than fetched when a
         control opens: whether there is anybody to assign to, or any campaign
         to add to, is a fact about the workspace that the control should know
         before it is pressed.

         The conversation is loaded for a different reason — §19 asks it to
         remember, and a panel that fetched its own history would show an empty
         window for the moment before it arrived, which reads as having
         forgotten. */
      listMembers(org),
      listCampaignTargets(org),
      getConversation(org, id),
      hasHubspot(org),
      getNudge(org),
      getTimeline(org, id).then(
        (value) => ({ value }),
        (error: unknown) => ({ error }),
      ),
    ]);

  /*
   * The one nudge that belongs on *this* screen rather than the dashboard.
   *
   * A rejection streak is a question about verdicts, and this is the page where
   * a verdict gets overruled — asking it here reaches somebody in the act,
   * where the dashboard reaches them a day later with the context gone. The
   * other two kinds are deliberately filtered out: "you have taken on ten
   * companies" is a milestone about the pipeline, and putting it beside one
   * company would be a non-sequitur.
   *
   * Dismissal is shared with the dashboard by key, so somebody who closed this
   * question there is not asked it again here. It is the same question.
   */
  const streakNudge = nudge?.kind === "rejection-streak" ? nudge : null;

  if (!o) notFound();

  /* One instant for the whole page, so the trigger age in the header and the
     evidence ages further down cannot disagree by a render's worth of time. */
  const now = clockFor(source);

  if ("error" in timelineResult) throw timelineResult.error;
  const timeline = timelineResult.value.data;
  /* The brief's company-level sections (§16.3-C). Null on fixtures, where
     there is no company row — those sections are then simply absent. */
  const { data: intel } = o.companyId ? await getCompanyIntel(org, o.companyId) : { data: null };
  /* Once a conversation has started, its history is the first thing a person
     opening this page needs; before that, the research is. */
  const engaged = !["discovered", "researching", "qualified"].includes(o.stage);
  const mayWrite = canWrite(viewer);
  const meeting = mayWrite ? await getMeetingToReview(org, o.id, o.stage, o.nextStep) : null;
  const activity = (
    <ActivityPanel
      org={org}
      opportunityId={o.id}
      timeline={timeline}
      people={o.buyers.map((b) => ({ id: b.id, name: b.name, title: b.title }))}
      canWrite={mayWrite}
      now={now.toISOString()}
    />
  );


  return (
    <div className="hl-page max-w-[1200px]">
      <OpportunityPager org={org} id={o.id} />
      {/* A phone's bar in the dock's place: Draft outreach, Ask (PLAN.md §5.3). */}
      <PhoneOpportunityBar company={o.company} />
      {/* ── Header: the verdict, above everything it justifies ─────────── */}
      <PageHeader
        align="start"
        title={o.company}
        badges={
          <>
            <PriorityBadge priority={o.priority} size="md" reason={o.priorityReason} />
            {o.statedNeed && <Badge variant="brand">Stated need</Badge>}
          </>
        }
        meta={
          <>
            <a
              href={`https://${o.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hl-focusable inline-flex items-center gap-1 rounded-sm font-mono text-fg-secondary underline decoration-line-strong underline-offset-2 hover:text-fg"
            >
              {o.domain}
              <ExternalLink className="size-3" strokeWidth={1.75} />
            </a>
            <span>{o.industry}</span>
            <span>{o.location}</span>
            <span>{o.employees} employees</span>
            {/* With the company's facts rather than floating on its own line
                under the recommendation, where it read as a footnote to it. */}
            {o.triggers[0] && (
              <Freshness date={o.triggers[0].date} now={now} label={triggerLabel(o.triggers[0].type)} />
            )}
          </>
        }
        actions={
          <>
          <ScorePill
            variant="slab"
            score={o.score}
            explanation={o.scoreExplanation}
            confidence={o.confidence}
            dimensions={o.dimensions}
            scoredAt={o.scoredAt}
            withRules={o.scoreWithRules}
          />
          <Badge variant="neutral">{sentenceCase(o.status)}</Badge>
          {/* Both used to carry a reason rather than a handler, and both reasons
              had stopped being true — see the note in `OpportunityActions`. */}
          <PhoneMoreActions company={o.company}>
          <OpportunityActions
            org={org}
            opportunityId={o.id}
            owner={o.owner}
            ownerId={o.ownerId}
            priority={o.priority}
            members={members}
            campaigns={campaigns}
            canWrite={canWrite(viewer)}
            crmConnected={crmConnected}
            closed={["won", "lost", "archived"].includes(o.stage)}
            statedNeed={o.statedNeed || Boolean(o.metOnExchange)}
          />
          </PhoneMoreActions>
          </>
        }
      />
      <PageCommands
        commands={[
          { label: `Ask about ${o.company}`, href: '#focus:textarea[aria-label^="Ask about"]' },
          { label: "Set next step", href: "#focus-button:Set next step" },
          { label: "Add to campaign", href: "#focus-button:Add to campaign" },
          { label: "Not a fit", href: "#focus-button:Not a fit" },
        ]}
      />

      {/* What next, immediately under the verdict — §46 asks the page to
          answer "what do I do next" without scrolling. The person's own next
          step outranks the derived recommendation, and both show their inputs. */}
      <NextStepBar
        org={org}
        opportunityId={o.id}
        action={o.nextAction}
        nextStep={o.nextStep}
        canWrite={mayWrite}
      />

      {meeting && <MeetingReview org={org} opportunityId={o.id} company={o.company} known={meeting.known} />}

      {streakNudge && <LearningNudge org={org} nudge={streakNudge} />}

      {/* The case at a glance, as pictures, before the prose that argues it. */}
      <AtAGlance
        triggers={o.triggers}
        dimensions={o.dimensions}
        now={now}
        whyNow={
          <Prose title="Why it matters" body={o.whyNow} emphasis inferred writtenAt={o.whyNowWrittenAt}>
            {canSpend(viewer) && (
              <WhyNowButton org={org} opportunityId={o.id} hasText={Boolean(o.whyNow?.trim())} />
            )}
          </Prose>
        }
      />

      {/* Two columns from xl, not lg: at 1024px the workspace sidebar and a
          360px side column left the brief about 240px wide — narrower than
          its own forms. Below xl the side column stacks under the brief. */}
      <div className="mt-section grid gap-stack @min-[60rem]:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Main column ──────────────────────────────────────────────── */}
        <div className="min-w-0 space-y-stack">
          {engaged && activity}
          {/* TRUST-003: the model wrote these, and they say so — the same badge
              the evidence list uses, rather than prose that reads like fact. */}
          <Prose title="Why this company" body={o.whyThisCompany} inferred />
          {/* TRUST-002 / AI-109: research-written text carries its kind and source. */}
          <Prose
            fold
            title="What they do"
            body={o.whatTheyDo}
            inferred={o.whatTheyDoClaim !== null && o.whatTheyDoClaim.kind !== "fact"}
            sourceUrl={o.whatTheyDoClaim?.sourceUrl ?? null}
          />
          {intel && <FitCard org={org} intel={intel} />}
          <Prose fold title="Identified problem" body={o.identifiedProblem} inferred />
          <Prose fold title="Potential gap" body={o.potentialGap} inferred />
          <Prose
            fold
            title="Current approach"
            body={o.currentApproach}
            inferred
            /* §78: an unknown current approach is a finding, not a blank. */
            fallback="Not established. No evidence on file describes how they solve this today."
          />
          {intel && <WhatTheyUseCard org={org} intel={intel} />}
          {intel && <ProblemsCard intel={intel} />}

          {/* Evidence, before the pitch. */}
          <Card flush id="evidence" className="scroll-mt-20">
            <CardHeader
              title="Evidence"
              description="Every claim above traces to one of these."
              actions={
                <span className="text-caption text-fg-muted">
                  {plural(o.evidence.filter((e) => e.kind === "fact").length, "fact")} ·{" "}
                  {plural(
                    o.evidence.filter((e) => e.kind === "inference").length,
                    "inference",
                  )}{" "}
                  · {o.evidence.filter((e) => e.kind === "unknown").length} unknown
                </span>
              }
            />
            <CardBody>
              <EvidenceList items={o.evidence} now={now} />
            </CardBody>
          </Card>

          <Prose fold title="Potential use case" body={o.potentialUseCase} inferred />

          <Card flush>
            <CardHeader
              title="Outreach angle"
              description="What to say, and what the evidence will not support."
            />
            <CardBody className="space-y-3">
              {/* PANEL-103: the angle is model prose, so it carries the
                  inference label, and says plainly when none was written. */}
              {o.outreachAngle && o.outreachAngle.trim() !== "" ? (
                <div className="space-y-1.5">
                  <ClaimBadge kind="inference" />
                  <p className="text-body leading-prose text-fg-secondary">{o.outreachAngle}</p>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <ClaimBadge kind="unknown" />
                  <p className="text-body leading-prose text-fg-muted">No outreach angle has been written yet.</p>
                </div>
              )}
              {/* §62 rule 9 and §63: name the speculative parts before the
                  message is written, not after it has been sent. */}
              {o.evidence.some((e) => e.kind === "unknown") && (
                <div className="rounded-md border border-warning-border bg-warning-surface px-3 py-2.5">
                  <p className="text-caption leading-normal text-warning-text">
                    Do not assert these. They are not established:
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {o.evidence
                      .filter((e) => e.kind === "unknown")
                      .map((e) => (
                        <li key={e.claim} className="text-caption text-fg-secondary">
                          · {e.claim}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>
          {!engaged && activity}
        </div>

        {/* ── Side column ──────────────────────────────────────────────── */}
        <div className="min-w-0 space-y-stack">
          <Card flush id="decision-makers" className="scroll-mt-20">
            <CardHeader title="Decision makers" />
            <CardBody>
              {/* ML-36: the profile's buying group, and which roles have
                  someone with an address outreach can use. */}
              {o.personaCoverage.length > 0 && (
                <div className="mb-4" data-testid="persona-coverage">
                  <p className="text-caption font-medium text-fg-muted">
                    Buying group: {o.personaCoverage.filter((p) => p.state === "verified").length} of {o.personaCoverage.length} with a verified address
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {o.personaCoverage.map((p) => (
                      <li key={p.persona} data-state={p.state} className="text-caption">
                        <span className="text-fg">{p.persona}</span>
                        <span className="text-fg-muted">
                          {" · "}
                          {p.state === "verified"
                            ? `verified address (${p.people.join(", ")})`
                            : p.state === "unverified"
                              ? `unverified address (${p.people.join(", ")})`
                              : p.state === "reached"
                                ? `found, no usable address (${p.people.join(", ")})`
                                : "nobody found yet"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {o.buyers.length === 0 ? (
                /* §78: "no verified decision-maker → state that buyer
                   identification is incomplete." */
                <EmptyState
                  title="Buyer identification incomplete"
                  description="No decision maker has been identified for this company yet."
                  className="border-0 bg-transparent py-4"
                />
              ) : (
                <ul className="space-y-4">
                  {o.buyers.map((b) => (
                    <li key={b.name}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-ui font-medium text-fg">
                            {b.name}
                          </div>
                          <div className="truncate text-caption text-fg-muted">
                            {b.title}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {/* The number the list is ordered by. Shown because
                              an ordering a reader cannot see the reason for is
                              indistinguishable from an arbitrary one — and
                              `0016` requires the explanation to exist, so the
                              only question was whether to render it. */}
                          {b.fitScore !== null && (
                            <Badge variant="neutral">Fit {b.fitScore}</Badge>
                          )}
                          {b.isDecisionMaker && (
                            <Badge variant="brand">Decision maker</Badge>
                          )}
                        </div>
                      </div>
                      {/* Why them, this time: the claim on file that names
                          them, with its kind and its source. Above the match,
                          which would read the same at any company. */}
                      {b.namedIn && (
                        <div className="mt-1.5 space-y-1" data-testid="named-in">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-muted">
                            <ClaimBadge kind={b.namedIn.kind} />
                            <span>{b.namedIn.inSourceText ? "Named in the source of" : "Named in"}</span>
                            {b.namedIn.sourceUrl ? (
                              <a
                                href={b.namedIn.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer nofollow"
                                className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-brand-text underline-offset-2 hover:underline"
                              >
                                {b.namedIn.source ?? "Source"}
                                <ExternalLink aria-hidden className="size-3" strokeWidth={1.75} />
                                <span className="sr-only"> (opens in a new tab)</span>
                              </a>
                            ) : (
                              <a
                                href="#evidence"
                                className="hl-focusable hl-hit rounded-sm text-brand-text underline-offset-2 hover:underline"
                              >
                                the evidence on this page
                              </a>
                            )}
                            {b.namedIn.date && <Freshness date={b.namedIn.date} now={now} />}
                          </div>
                          <p className="text-caption leading-snug text-fg-secondary">{b.namedIn.claim}</p>
                        </div>
                      )}
                      {b.fitReason && (
                        <p className="mt-1 text-caption leading-snug text-fg-muted">
                          {b.fitReason}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {b.email ? (
                          <a
                            href={`mailto:${b.email}`}
                            className="hl-focusable inline-flex min-h-8 max-w-full flex-wrap items-center gap-x-1.5 rounded-control border border-line bg-surface px-2.5 py-1 text-caption text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:border-brand-border hover:bg-hover hover:text-fg"
                          >
                            <Mail aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
                            {b.email}
                            {(b.emailStatus || b.emailConfidence) && (
                              <span className="text-fg-muted">
                                · {[b.emailStatus, b.emailConfidence].filter(Boolean).join(" · ")}
                              </span>
                            )}
                          </a>
                        ) : b.unverifiedEmail ? (
                          /* TRUST-004: an address outreach would use, shown for
                             what it is — text, not a link, with its status. */
                          <span className="inline-flex h-8 items-center gap-1.5 rounded-control border border-dashed border-warning-border px-2 text-caption text-fg-secondary">
                            <Mail className="size-3" strokeWidth={1.75} />
                            {b.unverifiedEmail}
                            <span className="text-warning-text">· {b.emailStatus ?? "unverified"}</span>
                          </span>
                        ) : b.skippedEmail ? (
                          /* ML-15: an address outreach will not use, struck
                             through, with the reason beside it rather than a
                             bare "no address" that hides why. */
                          <span data-testid="skipped-email" className="flex w-full flex-col items-start gap-1">
                            <span className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-md border border-dashed border-line px-2 text-caption text-fg-muted">
                              <Mail className="size-3 shrink-0" strokeWidth={1.75} />
                              <span className="truncate line-through">{b.skippedEmail.value}</span>
                              <span className="shrink-0">· not sent to</span>
                            </span>
                            <span className="text-caption leading-snug text-fg-muted">{b.skippedEmail.reason}</span>
                          </span>
                        ) : (
                          /* No address is a real answer. Rendering a guessed
                             one would be the §78 failure this avoids. */
                          <span className="inline-flex h-8 items-center gap-1.5 rounded-control border border-dashed border-line px-2 text-caption text-fg-muted">
                            <Mail className="size-3" strokeWidth={1.75} />
                            No verified address
                          </span>
                        )}
                        {b.linkedin && (
                          <a
                            href={b.linkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${b.name} on LinkedIn`}
                            className="hl-focusable inline-flex size-7 pointer-coarse:size-8 items-center justify-center rounded-control border border-line bg-surface text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:border-brand-border hover:bg-hover hover:text-fg"
                          >
                            <BriefcaseBusiness className="size-3" strokeWidth={1.75} />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          {/* ML-35: every scoring is kept (§58); this says how the number got
              here. Shown once there is a second scoring to compare with. */}
          {o.scoreHistory.length > 1 && (
            <Card>
              <CardHeader title="How the score moved" />
              <CardBody>
                <ol className="space-y-2.5" data-testid="score-history">
                  {o.scoreHistory.map((h) => (
                    <li key={h.at} className="text-ui">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="hl-tabular font-medium text-fg">{h.score}</span>
                        {h.change !== null && h.change !== 0 && (
                          <span className={h.change > 0 ? "hl-tabular text-success-text" : "hl-tabular text-danger-text"}>
                            {h.change > 0 ? `+${h.change}` : h.change}
                          </span>
                        )}
                        <span className="text-caption text-fg-muted">
                          <Freshness date={h.at} now={now} label="Scored" />
                        </span>
                      </div>
                      {h.moved.length > 0 && (
                        <p className="mt-0.5 text-caption leading-snug text-fg-muted">{h.moved.join(" · ")}</p>
                      )}
                      {h.change === null && <p className="mt-0.5 text-caption text-fg-muted">First scored</p>}
                    </li>
                  ))}
                </ol>
              </CardBody>
            </Card>
          )}

          <DealValue
            org={org}
            opportunityId={o.id}
            cents={o.estimatedValueCents}
            canWrite={mayWrite}
          />

          {intel && (
            <RaiseConfidenceCard
              org={org}
              opportunityId={o.id}
              intel={intel}
              unknownClaims={o.evidence.filter((e) => e.kind === "unknown").map((e) => e.claim)}
              unmeasured={o.dimensions.filter((d) => d.value === "unknown").map((d) => d.label)}
              canSpend={canSpend(viewer)}
            />
          )}

          <AgentPanel
            org={org}
            opportunityId={o.id}
            company={o.company}
            history={conversation}
            canAsk={canSpend(viewer)}
            /* Needs you → Draft lands here with `?ask=write`: the question is
               put in the box, not asked, so following a link spends nothing. */
            initialQuestion={query.ask === "write" ? "What should I write?" : undefined}
          />
        </div>
      </div>
    </div>
  );
}

/** "1 fact", "2 facts". `unknown` is a mass noun and never takes this. */
function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/** A titled prose block, with an explicit fallback for unestablished fields. */
function Prose({
  title,
  body,
  fallback,
  emphasis,
  inferred,
  writtenAt,
  sourceUrl,
  fold = false,
  children,
}: {
  title: string;
  body: string | null;
  fallback?: string;
  emphasis?: boolean;
  /** Written by a model, so labelled an inference once it says anything. */
  inferred?: boolean;
  /** TRUST-301: when the text was written. A timing argument without a date reads as current forever. */
  writtenAt?: string | null;
  /** Where the text was read, shown as its host (TRUST-002). */
  sourceUrl?: string | null;
  /** Shows the first line only, and the rest on a press. */
  fold?: boolean;
  children?: React.ReactNode;
}) {
  const source = sourceUrl ? hostOf(sourceUrl) : undefined;
  const established = body !== null && body.trim() !== "";
  const text = established ? body : (fallback ?? "Not established by the evidence on file.");
  if (fold) {
    return (
      <details className="group">
        <summary className="hl-focusable block cursor-pointer list-none rounded-sm [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-2">
            <SectionLabel>{title}</SectionLabel>
            {!established && <ClaimBadge kind="unknown" />}
            {established && inferred && <ClaimBadge kind="inference" />}
            <ChevronDown
              aria-hidden
              className="ml-auto size-4 shrink-0 text-fg-muted transition-transform duration-(--hl-duration-fast) group-open:rotate-180"
              strokeWidth={1.75}
            />
          </div>
          <span className="mt-1 line-clamp-1 text-body leading-prose text-fg-muted group-open:hidden">{text}</span>
        </summary>
        <p className={`mt-2 text-body leading-prose ${established ? "text-fg-secondary" : "text-fg-muted"}`}>{text}</p>
        {established && source && (
          <a
            href={sourceUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="hl-focusable mt-1 inline-block rounded-sm text-caption text-fg-muted hover:text-fg"
          >
            {source}
          </a>
        )}
        {children}
      </details>
    );
  }
  return (
    <section>
      <div className="flex items-center gap-2">
        <SectionLabel>{title}</SectionLabel>
        {!established && <ClaimBadge kind="unknown" />}
        {established && inferred && <ClaimBadge kind="inference" />}
        {established && source && (
          <a
            href={sourceUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="hl-focusable text-caption text-fg-muted hover:text-fg"
          >
            {source}
          </a>
        )}
        {established && writtenAt && (
          <span className="text-caption text-fg-muted">
            Written{" "}
            {new Date(writtenAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
        )}
      </div>
      <p
        className={
          established
            ? emphasis
              ? "mt-2 text-lead leading-prose text-fg"
              : "mt-2 text-body leading-prose text-fg-secondary"
            : "mt-2 text-body leading-prose text-fg-muted"
        }
      >
        {text}
      </p>
      {children}
    </section>
  );
}

export const metadata = routeMetadata("opportunities.detail");
