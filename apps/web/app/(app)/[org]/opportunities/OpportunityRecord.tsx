import { notFound } from "next/navigation";
import { Badge, Card, CardBody, CardHeader, ClaimBadge, Freshness, PriorityBadge, ScorePill } from "@huntloop/ui";
import { ExternalLink } from "lucide-react";
import { getTimeline } from "../../../../lib/data/activity";
import { getCompanyIntel } from "../../../../lib/data/company-intel";
import { getConversation } from "../../../../lib/data/conversation";
import { getMeetingToReview } from "../../../../lib/data/meetings";
import { canSpend, canWrite, currentViewer } from "../../../../lib/data/membership";
import { getNudge } from "../../../../lib/data/nudges";
import { getOpportunity } from "../../../../lib/data/opportunities";
import { hostOf, triggerLabel } from "../../../../lib/data/opportunity-map";
import { hasHubspot, listCampaignTargets } from "../../../../lib/data/outreach";
import { clockFor } from "../../../../lib/data/source";
import { listMembers } from "../../../../lib/data/team";
import { sinceFor } from "../../../../lib/needs-you/headline";
import { PageCommands } from "../../../../lib/page-commands";
import { sentenceCase } from "../../../../lib/sentence-case";
import { LearningNudge } from "../dashboard/LearningNudge";
import { ActivityPanel } from "./[id]/ActivityPanel";
import { AgentPanel } from "./[id]/AgentPanel";
import { FitCard, ProblemsCard, RaiseConfidenceCard, WhatTheyUseCard } from "./[id]/BriefSections";
import { Buyers } from "./[id]/Buyers";
import { DealSection } from "./[id]/DealSection";
import { MeetingReview } from "./[id]/MeetingReview";
import { OpportunityActions } from "./[id]/OpportunityActions";
import { WhatWeKnow } from "./[id]/WhatWeKnow";
import { WhyNowButton } from "./[id]/WhyNowButton";

/** The score's parts, in words a person outside the product would use. */
const PART: Record<string, string> = {
  "ICP fit": "Fits your profile",
  "Problem severity": "Size of the problem",
  "Evidence strength": "Strength of evidence",
  "Trigger strength": "Strength of trigger",
  "Trigger freshness": "How recent it is",
  "Buying likelihood": "Likely to buy",
  "Product relevance": "Suits what you sell",
  "Decision-maker accessibility": "Can reach the decision maker",
};

/**
 * One opportunity (design/calm/mock/1-screens.jpg): who it is and how good,
 * what to do, why now, what is known and how, who to write to, and the deal.
 * What the case is argued from follows, for someone who wants to check it.
 *
 * The rules it has always kept: every claim shows whether it is a fact, an
 * inference or unknown; an unmeasured part of the score is said to be
 * unmeasured, never drawn as a zero; an address nobody verified is never
 * shown as one to use.
 */
export async function OpportunityRecord({ org, id, heading: Name, ask }: { org: string; id: string; heading: "h1" | "h2"; ask?: string }) {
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


  const trigger = o.triggers[0] ?? null;
  /* The trigger as someone would say it: the fact behind it, else its kind. */
  const reason = o.evidence.find((e) => e.kind === "fact")?.claim ?? (trigger ? triggerLabel(trigger.type) : null);
  const facts = [o.industry, o.location === "Location unknown" ? null : o.location, o.employees ? `${o.employees} people` : null].filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start gap-5">
        <div className="min-w-0 flex-1">
          <Name className="c-t1">{o.company}</Name>
          <p className="c-body c-sec mt-1.5">{facts.join(", ")}</p>
          <p className="c-body mt-2 flex flex-wrap items-center gap-x-1.5">
            <PriorityBadge priority={o.priority} size="md" reason={o.priorityReason} />
            <span className="c-sec">· {sentenceCase(o.status)}</span>
            {o.statedNeed && <span className="c-sec">· They asked for this</span>}
          </p>
        </div>
        <ScorePill
          variant="slab"
          size="lg"
          score={o.score}
          explanation={o.scoreExplanation}
          confidence={o.confidence}
          dimensions={o.dimensions}
          scoredAt={o.scoredAt}
          withRules={o.scoreWithRules}
        />
      </header>

      <OpportunityActions
        org={org}
        opportunityId={o.id}
        company={o.company}
        owner={members.find((m) => m.userId === o.ownerId)?.name?.split(" ")[0] ?? o.owner}
        ownerId={o.ownerId}
        priority={o.priority}
        members={members}
        campaigns={campaigns}
        canWrite={mayWrite}
        canAsk={canSpend(viewer)}
        crmConnected={crmConnected}
        closed={["won", "lost", "archived"].includes(o.stage)}
        statedNeed={o.statedNeed || Boolean(o.metOnExchange)}
      />
      <PageCommands
        commands={[
          { label: `Ask about ${o.company}`, href: '#focus:textarea[aria-label^="Ask about"]' },
          { label: "Set next step", href: "#focus-button:Set next step" },
          { label: "Write a message", href: "#focus-button:Write a message" },
        ]}
      />
      {meeting && <MeetingReview org={org} opportunityId={o.id} company={o.company} known={meeting.known} />}
      {streakNudge && <LearningNudge org={org} nudge={streakNudge} />}

      <section id="why-now" aria-label="Why now" className="c-card flex scroll-mt-20 flex-col gap-2">
        <p className="c-sm font-semibold text-brand-text">Why now</p>
        <h3 className="c-t3">{reason ?? "Nothing has changed at this company that we can see."}</h3>
        {o.whyNow?.trim() ? (
          <p className="c-body c-sec">
            {o.whyNow.trim()}
            {trigger && sinceFor(trigger.date, now) && ` Seen ${sinceFor(trigger.date, now)!.replace("Today", "today")}.`}
          </p>
        ) : (
          <p className="c-body c-sec">No reason has been written yet.</p>
        )}
        {/* TRUST-003 and TRUST-301: a model wrote that, and when. */}
        <p className="c-sm c-sec flex flex-wrap items-center gap-x-3">
          {o.whyNow?.trim() && (
            <span>
              <span className="font-semibold">Inference</span>
              {o.whyNowWrittenAt && sinceFor(o.whyNowWrittenAt, now) && `, written ${sinceFor(o.whyNowWrittenAt, now)!.toLowerCase()}`}
            </span>
          )}
          {canSpend(viewer) && <WhyNowButton org={org} opportunityId={o.id} hasText={Boolean(o.whyNow?.trim())} />}
        </p>
      </section>

      <WhatWeKnow items={o.evidence} now={now} />

      <section>
        <h3 className="c-gl">What the score rests on</h3>
        <div className="c-list px-5 pt-3 pb-[18px]">
          <ul className="grid gap-x-9 md:grid-cols-2" data-testid="score-parts">
            {o.dimensions.map((d) => (
              <li key={d.label} className="flex flex-col gap-[7px] py-[9px]">
                <span className="c-sm flex items-center gap-3">
                  <span>{PART[d.label] ?? d.label}</span>
                  {/* A part nobody measured is said to be so: an empty bar alone reads as a score of 0. */}
                  <span className={`hl-tabular ml-auto ${d.value === "unknown" ? "c-sec" : "font-semibold"}`}>{d.value === "unknown" ? "Not measured" : d.value}</span>
                </span>
                <span aria-hidden className="c-bar">
                  <i style={{ width: d.value === "unknown" ? 0 : `${Math.min(100, Math.max(0, d.value))}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Buyers o={o} now={now} />

      <DealSection org={org} opportunityId={o.id} cents={o.estimatedValueCents} action={o.nextAction} nextStep={o.nextStep} website={o.domain} canWrite={mayWrite} />

      {activity}

      <section>
        <h3 className="c-gl">The company</h3>
        <div className="c-list">
          <Told title="Why this company" body={o.whyThisCompany} inferred open />
          <Told
            title="What they do"
            body={o.whatTheyDo}
            inferred={o.whatTheyDoClaim !== null && o.whatTheyDoClaim.kind !== "fact"}
            sourceUrl={o.whatTheyDoClaim?.sourceUrl ?? null}
          />
          <Told title="Their problem" body={o.identifiedProblem} inferred />
          <Told title="What may be missing" body={o.potentialGap} inferred />
          {/* §78: an unknown current approach is a finding, not a blank. */}
          <Told title="What they do about it today" body={o.currentApproach} inferred fallback="Nothing on file says how they solve this today." />
          <Told title="How they might use you" body={o.potentialUseCase} inferred />
        </div>
      </section>

      {intel && <FitCard org={org} intel={intel} />}
      {intel && <WhatTheyUseCard org={org} intel={intel} />}
      {intel && <ProblemsCard intel={intel} />}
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

      {intel && (
        <RaiseConfidenceCard
          org={org}
          opportunityId={o.id}
          intel={intel}
          unknownClaims={o.evidence.filter((e) => e.kind === "unknown").map((e) => e.claim)}
          unmeasured={o.dimensions.filter((d) => d.value === "unknown").map((d) => PART[d.label] ?? d.label)}
          canSpend={canSpend(viewer)}
        />
      )}
      <AgentPanel
        org={org}
        opportunityId={o.id}
        company={o.company}
        history={conversation}
        canAsk={canSpend(viewer)}
        /* Needs you leads here with `?ask=write`: the question is put in the
           box, not asked, so following a link spends nothing. */
        initialQuestion={ask === "write" ? "What should I write?" : undefined}
      />
    </div>
  );
}

/** A thing the research wrote, one line until opened, labelled for what it is. */
function Told({ title, body, fallback, inferred, sourceUrl, open }: { title: string; body: string | null; fallback?: string; inferred?: boolean; sourceUrl?: string | null; open?: boolean }) {
  const known = Boolean(body?.trim());
  const source = sourceUrl ? hostOf(sourceUrl) : undefined;
  return (
    <details open={open} className="group">
      <summary className="c-li c-li-hover hl-focusable cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2.5 font-semibold">
            {title}
            <ClaimBadge kind={!known ? "unknown" : inferred ? "inference" : "fact"} />
          </span>
          <span className="c-sm c-sec block truncate group-open:hidden">{known ? body : (fallback ?? "Nothing on file says.")}</span>
        </span>
        <span aria-hidden className="c-sec transition-transform group-open:rotate-90 motion-reduce:transition-none">
          <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </span>
      </summary>
      <div className="c-body px-[18px] pb-4">
        <p className={known ? "" : "c-sec"}>{known ? body : (fallback ?? "Nothing on file says.")}</p>
        {known && source && (
          <a href={sourceUrl ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className="hl-focusable c-sm mt-1 inline-flex items-center gap-1 rounded-sm text-brand-text hover:underline">
            {source}
            <ExternalLink aria-hidden className="size-3.5" strokeWidth={2} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
    </details>
  );
}
