import { QuestionCard } from "../QuestionCard";
import { getQuestionFor } from "../../../../lib/data/questions";
import { Fragment, type ReactNode } from "react";
import { HuntNowButton } from "./HuntNowButton";
import Link from "next/link";
import { canSpend, canWrite, currentViewer } from "../../../../lib/data/membership";
import { getDashboard } from "../../../../lib/data/dashboard";
import { getDefaultNeedsYou } from "../../../../lib/data/needs-you";
import { NeedsYouList } from "../needs-you/NeedsYouList";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { PersonalStartCard } from "./PersonalStartCard";
import { StartHub } from "./StartHub";
import { getStartHub } from "../../../../lib/data/start-hub";
import { LearningNewsCard } from "./LearningNewsCard";
import { getLearningNews } from "../../../../lib/data/personal-learning";
import { personalize, type DashboardSection } from "../../../../lib/data/personalization";
import { getIcpQuality } from "../../../../lib/data/icp-quality";
import { IcpQualityCard } from "./IcpQualityCard";
import { getNudge } from "../../../../lib/data/nudges";
import { LearningNudge } from "./LearningNudge";
import { RefreshButton } from "../RefreshButton";
import { cookies } from "next/headers";
import { ChangesCard } from "./ChangesCard";
import { getChangesSince } from "../../../../lib/data/changes";
import { resolveWindow, seenCookieName } from "../../../../lib/changes-window";
import {
  AssistantIcon,
  BreakdownList,
  Button,
  Card,
  CardHeader,
  ClaimBadge,
  EmptyState,
  EvidenceList,
  Freshness,
  PageHeader,
  PriorityBadge,
  QuotaBar,
  QuotaBarGroup,
  ScorePill,
  SectionLabel,
  StatCard,
  StatGrid,
} from "@huntloop/ui";
import {
  Binoculars,
  CalendarCheck,
  ChevronDown,
  Eye,
  FileText,
  Flame,
  Database,
  Link2,
  MessageSquareText,
  Radar,
  Reply,
  Search,
  Target,
  Thermometer,
  Trophy,
  Zap,
} from "lucide-react";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageCommands } from "../../../../lib/page-commands";
import { clockFor } from "../../../../lib/data/source";

/**
 * The Command Center — plan §2's layout, re-cut against the master context.
 *
 * What changed and why: the previous version led with pipeline stages (New /
 * Qualified / Approved / Contacted), which is a campaign tool's dashboard.
 * Master context §46 asks the opportunity dashboard to answer four questions
 * on sight — how urgent (§15 HOT/WARM/WATCH/IGNORE), how strong (§16 score),
 * why now (§13 trigger), and what to do next — so priority leads, why-now
 * gets its own section with the evidence attached, and activity counts drop
 * below both. §88's rule applies here more than anywhere: this screen is the
 * one connected loop, not a wall of unrelated metrics.
 *
 * ── Every number here now comes from a query ─────────────────────────────
 *
 * It did not before. Each figure was a literal in this file — `value={12}`,
 * "9 new triggers in the last 24h", two mailboxes at `acme.co` with sending
 * quotas — which read identically on a live deployment and an empty one. The
 * screen carried an unconditional "these are not real" banner because that was
 * the only honest thing it could say about itself.
 *
 * `lib/data/dashboard.ts` is the other half of that change, and the banner is
 * gone: in demo mode the layout's `DataSourceBanner` already says the whole
 * deployment is on fixtures, and there is nothing left on this screen that is
 * invented independently of it.
 *
 * ── Why a section can disappear ──────────────────────────────────────────
 *
 * Because "nothing to show" and "nothing measured" are different, and both are
 * different from zero. A workspace with no connected mailbox has no sending
 * capacity to draw — not a bar at 0/0 — and an empty action rail means nothing
 * needs a person, which is a real and good state. Rendering an empty frame in
 * either case invents a shape for data that does not exist.
 */
export default async function DashboardPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  /* Debt #13: the window "What changed" counts over, from this browser's last visit. */
  const changesWindow = resolveWindow((await cookies()).get(seenCookieName(org))?.value ?? null, new Date());
  const [viewer, { data, source }, onboarding, icpQuality, nudge, learningNews, questionKey, { data: changes }, hub] = await Promise.all([
    currentViewer(org),
    getDashboard(org),
    getOnboardingState(org),
    getIcpQuality(org),
    getNudge(org),
    getLearningNews(org),
    getQuestionFor(org, "dashboard"),
    getChangesSince(org, changesWindow.since),
    getStartHub(org),
  ]);

  /* The layout this person gets. Order and defaults only — never capability;
     see lib/data/personalization.ts for why that line is where it is. */
  const layout = personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org);

  /* "Needs you", filtered the way this role works by default (§14.2: the
     role's `defaultFilter` was computed and never applied). An SDR sees
     their own queue; a founder sees everything. The full page lets anyone
     switch. */
  const { data: needsYou } = await getDefaultNeedsYou(org);
  const attention = needsYou.items;
  const RAIL_LIMIT = 5;
  const mayHunt = canSpend(viewer);

  /* Resolved once per request and passed down, so every relative age on the
     page is measured from one instant rather than from a fresh `new Date()`
     per component. */
  const now = clockFor(source);

  const { counts, whyNow, loop, outcomes, capacity } = data;
  const totalOpportunities = counts.hot + counts.warm + counts.watch + counts.ignore;

  /* No `DemoFigures` here any more, and its own comment is the argument for
     removing it: a screen renders it while its numbers do not come from the
     database, and stops on the commit that wires it up. That commit is this
     one. In demo mode the layout's `DataSourceBanner` already says the whole
     deployment is on fixtures, and two banners saying the same thing in
     different words reads as one of them being about something else. */
  /*
   * The main column, as values rather than in source order.
   *
   * Rendered from `layout.order`, so a founder leads with why-now, an SDR
   * leads with sending capacity, and a RevOps lead leads with the loop. The
   * content of each section is identical for all of them.
   *
   * Every section is always present. Personalization reorders and never
   * removes, because a role that hides a feature produces a support ticket
   * reading "where did X go" — and it means somebody who picked the wrong
   * option in onboarding is quietly locked out of something they can see a
   * nav item for.
   */
  const sections: Record<DashboardSection, ReactNode> = {
    counts: (
      <>
        {/* §15 — the headline classification, above everything else.
            Each card deep-links into the list filtered to its bucket, which is
            why `?priority=` exists on that page. These four were `href="#"`:
            cards that said "Click to view →" and did not. */}
        <section className="mt-section">
          <SectionLabel>Priority</SectionLabel>
          <StatGrid className="mt-4">
            <StatCard
              label="Hot"
              value={counts.hot}
              icon={Flame}
              tone="hot"
              href={`/${org}/opportunities?priority=hot`}
              linkLabel="Open the list"
              linkComponent={Link}
              hint="Strong fit · strong pain · fresh trigger"
              aiGenerated
            />
            <StatCard
              label="Warm"
              value={counts.warm}
              icon={Thermometer}
              tone="warm"
              href={`/${org}/opportunities?priority=warm`}
              linkLabel="Open the list"
              linkComponent={Link}
              hint="Good fit · weaker trigger"
              aiGenerated
            />
            <StatCard
              label="Watch"
              value={counts.watch}
              icon={Eye}
              tone="watch"
              href={`/${org}/opportunities?priority=watch`}
              linkLabel="Open the list"
              linkComponent={Link}
              hint="Possible fit · evidence too thin"
              aiGenerated
            />
            <StatCard
              label="Ignore"
              value={counts.ignore}
              icon={Binoculars}
              tone="ignore"
              href={`/${org}/opportunities?priority=ignore`}
              linkLabel="Open the list"
              linkComponent={Link}
              hint="Poor fit: kept, not deleted"
              aiGenerated
            />
          </StatGrid>
        </section>
      </>
    ),
    whyNow: (
      <>
        {/* §13 + §52 — the differentiator, and the reason the score is
            trustworthy. Evidence sits inline rather than behind a click:
            a why-now claim with the source one page away is a claim most
            users will never check. */}
        <section className="mt-section">
          <SectionLabel>Why now</SectionLabel>
          {whyNow.length === 0 ? (
            <Card className="mt-3">
              <div className="p-5">
                {/* An empty state that names the one next thing to do, rather
                    than describing what would be here if there were anything.
                    A first-run user cannot tell "nothing has arrived yet" from
                    "this is broken", and the difference between the two is a
                    single sentence saying what to do about it. The action is
                    chosen from what they said they wanted in onboarding — one,
                    not a menu, because somebody who has just answered five
                    questions has spent their decision budget. */}
                <EmptyState
                  icon={Search}
                  title="Nothing is waiting for a verdict"
                  description="Why now lists the opportunities nobody has triaged yet. When a scan or a search turns up a company that fits, it appears here with the evidence behind it."
                  action={
                    <Button
                      variant="secondary"
                      href={layout.firstAction.href}
                      linkComponent={Link}
                    >
                      {layout.firstAction.label}
                    </Button>
                  }
                />
              </div>
            </Card>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              {whyNow.map((o) => (
                <Card tone="item" key={o.id} flush>
                  {/* Two rows, each with its right-hand end: who and how they
                      scored, then why now and what backs it. The score and the
                      evidence count sit in one column at the card's edge, so
                      the three cards read down that edge as a list. The
                      evidence toggle was a third row of its own, in 11px
                      tracked capitals, under a gap. */}
                  <div className="flex items-start justify-between gap-3 px-card pt-card">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <Link
                        href={`/${org}/opportunities/${o.id}`}
                        className="hl-focusable hl-hit rounded-sm text-lead leading-6 font-semibold text-fg @2xl:text-base"
                      >
                        {o.company}
                      </Link>
                      <PriorityBadge priority={o.priority} reason={o.priorityReason} />
                      <span className="font-mono text-caption text-fg-muted @max-2xl:hidden">
                        {o.domain}
                      </span>
                    </div>
                    <ScorePill
                      score={o.score}
                      explanation={o.scoreExplanation}
                      confidence={o.confidence}
                      dimensions={o.dimensions}
                      scoredAt={o.scoredAt}
                    />
                  </div>

                  <details className="group px-card pt-1 pb-card">
                    <summary className="hl-focusable flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-sm [&::-webkit-details-marker]:hidden">
                      {o.trigger ? (
                        <>
                          <span className="min-w-0 text-ui text-fg-secondary">{o.trigger}</span>
                          {o.triggerDate && <Freshness date={o.triggerDate} now={now} />}
                        </>
                      ) : (
                        /* §7: no trigger on file is a fact about the
                           evidence, not a blank space to fill with one. */
                        <span className="text-ui text-fg-muted">No trigger recorded yet</span>
                      )}
                      <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-caption text-fg-muted transition-colors duration-(--hl-duration-fast) group-hover:text-fg-secondary">
                        Evidence ({o.evidence.length})
                        <ChevronDown
                          aria-hidden
                          className="size-3.5 transition-transform duration-(--hl-duration-fast) group-open:rotate-180"
                          strokeWidth={1.75}
                        />
                      </span>
                    </summary>
                    {o.evidence.length === 0 ? (
                      <p className="mt-3 text-ui text-fg-muted">
                        Nothing is attributed to this opportunity yet, so the score
                        above rests on the company research rather than on evidence
                        gathered for it.
                      </p>
                    ) : (
                      <EvidenceList items={o.evidence} now={now} className="mt-3" />
                    )}
                  </details>
                </Card>
              ))}
            </div>
          )}
        </section>
      </>
    ),
    loop: (
      <>
        {/* Activity, demoted below the verdict it produces. Each card now has
            the screen its number came from, because each of those screens
            exists — they were `href="#"` when they did not. */}
        <section className="mt-section">
          <SectionLabel>Loop this week</SectionLabel>
          <StatGrid className="mt-4">
            <StatCard
              label="Discovered"
              value={loop.discovered}
              icon={Target}
              tone="success"
              href={`/${org}/opportunities`}
              linkLabel="Open opportunities"
              linkComponent={Link}
            />
            <StatCard
              label="Researched"
              value={loop.researched}
              icon={Search}
              tone="ai"
              href={`/${org}/companies`}
              linkLabel="Open companies"
              linkComponent={Link}
              aiGenerated
            />
            {/* Sent, not drafted. A message with no send time has not reached
                anybody, and §78 is that distinction stated as a rule. */}
            <StatCard
              label="Contacted"
              value={loop.contacted}
              icon={MessageSquareText}
              tone="violet"
              href={`/${org}/outreach`}
              linkLabel="Open outreach"
              linkComponent={Link}
              hint="Messages that actually left"
            />
            <StatCard
              label="Replied"
              value={loop.replied}
              icon={Reply}
              tone="brand"
              href={`/${org}/inbox`}
              linkLabel="Open inbox"
              linkComponent={Link}
            />
          </StatGrid>

          <SectionLabel className="mt-section">Outcomes</SectionLabel>
          <StatGrid className="mt-4" columns={3}>
            <StatCard
              label="Meetings"
              value={outcomes.meetings}
              icon={CalendarCheck}
              tone="success"
              href={`/${org}/pipeline`}
              linkLabel="Open pipeline"
              linkComponent={Link}
            />
            <StatCard
              label="Won"
              value={outcomes.won}
              icon={Trophy}
              tone="violet"
              href={`/${org}/pipeline`}
              linkLabel="Open pipeline"
              linkComponent={Link}
            />
            {/* No denominator. It used to read "of 1,000 on the Growth plan",
                and there is no plan ceiling in the schema for that number to
                have come from — an invented denominator is the same failure as
                an invented numerator. */}
            <StatCard
              label="Companies known"
              value={outcomes.companies}
              icon={Radar}
              href={`/${org}/companies`}
              linkLabel="Open companies"
              linkComponent={Link}
            />
          </StatGrid>
        </section>
      </>
    ),
    capacity: (
      <>
        {capacity.length > 0 && (
          <section className="mt-section">
            <SectionLabel>Sending capacity</SectionLabel>
            <Card className="mt-3">
              <QuotaBarGroup>
                {capacity.map((m) => (
                  <QuotaBar key={m.label} label={m.label} used={m.used} limit={m.limit} />
                ))}
              </QuotaBarGroup>
            </Card>
          </section>
        )}
      </>
    ),
    signals: (
      <>
        <section className="mt-section grid gap-4 @4xl:grid-cols-2">
          <Card flush>
            <CardHeader
              title="Signals by type"
              description="What the sources actually produced this week."
            />
            <div className="p-5">
              {data.signalsByType.length === 0 ? (
                <BreakdownEmpty>No triggers were recorded this week.</BreakdownEmpty>
              ) : (
                <BreakdownList items={data.signalsByType} />
              )}
            </div>
          </Card>

          <Card flush>
            <CardHeader
              title="Source performance"
              description="Evidence attributed, not articles scraped."
            />
            <div className="p-5">
              {data.sourcePerformance.length === 0 ? (
                <BreakdownEmpty>No evidence has been attributed to a source this week.</BreakdownEmpty>
              ) : (
                <BreakdownList items={data.sourcePerformance} />
              )}
            </div>
          </Card>
        </section>
      </>
    ),
  };

  return (
    <>
      {/* The rail's 320px column exists only when the rail does. It used to
          be reserved unconditionally at ≥1440px, so a workspace with nothing
          waiting got its content squeezed into two thirds of the screen
          beside an empty column. */}
      <div
        className={[
          "hl-page grid max-w-[1600px] gap-section",
          attention.length > 0 ? "min-[1440px]:grid-cols-[minmax(0,1fr)_320px]" : "",
        ].join(" ")}
      >
      {/* ── Title ─────────────────────────────────────────────────────────
          The title and its chips are one group, spanning both columns, and
          always first: stacked, the rail follows it rather than sitting
          above the page's own name. The grid's gap is the space under it. */}
      <div className="order-[-2] min-w-0 min-[1440px]:col-span-full">
        <div>
        <PageHeader
          align="start"
          title="Home"
          description={
            <>
              {totalOpportunities === 0
                ? "No opportunities yet"
                : `${totalOpportunities} ${totalOpportunities === 1 ? "opportunity" : "opportunities"} scored against your ICP`}
              {/* What this arrangement leads with, said out loud: a dashboard
                  that rearranged itself per role without saying why would be
                  disorienting. */}
              <span className="block">{layout.lead}</span>
            </>
          }
          actions={
            <>
            <RefreshButton variant="secondary" />
            <Button
              icon={Database}
              variant="secondary"
              href={`/${org}/sources`}
              linkComponent={Link}
              className="@max-2xl:w-8 @max-2xl:px-0"
            >
              <span className="@max-2xl:sr-only">Sources</span>
            </Button>
            {mayHunt && <HuntNowButton org={org} />}
            {mayHunt && (
              <Button
                icon={Link2}
                variant="primary"
                href={`/${org}/analyze`}
                linkComponent={Link}
              >
                Research a company
              </Button>
            )}
            </>
          }
        />
        <PageCommands
          commands={[
            { label: "Open Needs you", href: `/${org}/needs-you` },
            { label: "Research a company", href: `/${org}/analyze` },
            { label: "Review sources", href: `/${org}/sources` },
          ]}
        />

        {/*
          Alert chips. All three were `href="#"` — links that look like links,
          announce as links, and go nowhere (audit A11Y-03 caught them; the
          underlying fault is the FEAT-01 one, the product asserting a
          capability it doesn't have).

          The counts are real now, and each chip is rendered only when its
          count is non-zero: "0 new triggers in the last 24h" is a sentence
          nobody needs, and a row of zeroes reads as a broken screen rather
          than a quiet week.
        */}
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {data.triggersLastDay > 0 && (
            <span className="inline-flex h-8 items-center gap-2 rounded-md border border-warning-border bg-warning-surface px-3 text-ui text-warning-text">
              <Zap className="size-3.5" strokeWidth={1.75} />
              {data.triggersLastDay} new{" "}
              {data.triggersLastDay === 1 ? "trigger" : "triggers"} in the last 24h
            </span>
          )}
          {data.awaitingReview > 0 && (
            <Link
              href={`/${org}/opportunities`}
              className="hl-focusable inline-flex h-8 items-center gap-2 rounded-md border border-brand-border bg-brand-surface px-3 text-ui text-brand-text pointer-coarse:h-11 transition-colors duration-(--hl-duration-fast) hover:border-brand"
            >
              <AssistantIcon className="size-3.5" strokeWidth={1.75} />
              {data.awaitingReview}{" "}
              {data.awaitingReview === 1 ? "opportunity" : "opportunities"} awaiting your
              review →
            </Link>
          )}
          {/* Only for someone without the header's "Analyze a URL" button.
              Beside it, this was the same destination offered twice, 120px
              apart. */}
          {!mayHunt && (
            <Link
              href={`/${org}/analyze`}
              className="hl-focusable inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-3 text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:border-brand-border hover:bg-hover hover:text-fg"
            >
              <Search className="size-3.5" strokeWidth={1.75} />
              Research a company →
            </Link>
          )}
        </div>
        </div>
      </div>

      {/* ── Main column ─────────────────────────────────────────────── */}
      <div className="min-w-0">

        {/* Ordered by role and goal — see the record above. The fragment
            carries the key, because a section is a JSX expression rather than
            a component and cannot take one itself. */}
        {/* A personal workspace (K1) that has not said what it sells yet: what
            it can do now, and the way into the part that needs a company. */}
        {/* Redesign screens 18–24: research status, starting actions by
            objective, and milestones. Hides itself once every milestone is done. */}
        <StartHub org={org} actions={hub.actions} milestones={hub.milestones} research={hub.research} />

        <ChangesCard org={org} changes={changes} window={changesWindow} now={now} />

        {learningNews && <LearningNewsCard org={org} news={learningNews} />}
        {/* K4: one question at most, and only when nothing above is asking. */}
        {!learningNews && <QuestionCard org={org} questionKey={questionKey} />}

        {onboarding?.workspaceKind === "personal" && !onboarding.hasIcp && (
          <PersonalStartCard org={org} />
        )}

        {layout.order.map((name) => (
          <Fragment key={name}>{sections[name]}</Fragment>
        ))}

        {/* Below the work, not above it.
            This is advice about the profile rather than something that needs
            doing today, and a suggestion sitting above the pipeline would be
            read as an interruption. It returns null on its own once the
            profile is complete or the viewer has dismissed it. */}
        {/* One card, not two.
            The learning nudge wins when there is one: it is about something
            that has *happened* — ten approvals, a rejection streak, a reply —
            where the quality card is about a field that was never filled in.
            Stacking both would put two pieces of advice under a pipeline
            somebody opened to work, and two suggestions get read as none. */}
        {nudge ? (
          <LearningNudge org={org} nudge={nudge} />
        ) : icpQuality ? (
          <IcpQualityCard org={org} quality={icpQuality} />
        ) : null}

        {/* §7 — the rule the whole product rests on, stated where the numbers
            above are read rather than buried in a docs page. */}
        {/* Each badge and its meaning stay together on one line; the rule
            under them is its own sentence. Wrapped as one run, it broke
            between a badge and its words on a phone. */}
        <div className="mt-section text-caption leading-5 text-fg-muted">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ClaimBadge kind="fact" /> observed at a source
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ClaimBadge kind="inference" /> concluded by a model
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ClaimBadge kind="unknown" /> not established
            </span>
          </p>
          <p className="mt-1">Huntloop never promotes an inference into a fact.</p>
        </div>
      </div>

      {/* ── Action rail ───────────────────────────────────────────────
          Sits beside content at ≥1440px — the exact threshold plan §1.4 #9
          names. It is never absolutely positioned, so it cannot overlay
          anything at any width.

          UX-11: below that threshold the grid collapses to one column, and
          the rail used to stack *under* the main content — which put "Needs
          you" roughly two thousand pixels down on a 1280px laptop, past the
          verdict, the why-now cards, the weekly counts and two breakdowns.
          A queue of things needing a person, reachable only by scrolling past
          everything that does not, is a queue nobody works.

          So it comes straight after the title when the layout is stacked
          (never above it: a page that opens on a queue before saying what
          page it is reads as misplaced) and returns to the
          right-hand column when there is room for one. `order` rather than a
          second copy of the markup: two rails in the DOM would be two rails
          for a screen reader, and the one that is visually hidden is the one
          it would read.

          It renders at all only when something is actually waiting, so this
          cannot push the page down for a workspace with nothing to do. */}
      {attention.length > 0 && (
        <aside
          aria-labelledby="needs-you-rail"
          /* `min-w-0`: a grid item's automatic minimum is its min-content
             width, and the rail's one-line "why now" rows (truncated, so
             nowrap) made that the full sentence — the whole page scrolled
             sideways below 1440px. */
          className="relative order-[-1] flex min-w-0 flex-col gap-3 min-[1440px]:order-none"
        >
          {/* Beside the content, the heading hangs above the column, so the
              first card's top edge lines up with the main column's first
              card rather than sitting a label lower (owner, 8 Dec). */}
          <div className="flex items-baseline justify-between gap-2 min-[1440px]:absolute min-[1440px]:inset-x-0 min-[1440px]:bottom-full min-[1440px]:mb-3">
            <h2 id="needs-you-rail" className="hl-label">
              Needs you · {attention.length}
            </h2>
            <Link
              href={`/${org}/needs-you`}
              className="hl-focusable hl-hit rounded-sm text-caption text-fg-muted transition-colors duration-(--hl-duration-fast) hover:text-fg-secondary"
            >
              {attention.length > RAIL_LIMIT ? `See all ${attention.length} →` : "Open the queue →"}
            </Link>
          </div>
          <NeedsYouList org={org} items={attention.slice(0, RAIL_LIMIT)} canWrite={canWrite(viewer)} compact />
        </aside>
      )}
      </div>
    </>
  );
}

/** An empty breakdown card: a quiet icon tile over one centred sentence. */
function BreakdownEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <span className="flex size-11 items-center justify-center rounded-callout bg-brand-surface text-fg-muted">
        <FileText aria-hidden className="size-[18px]" strokeWidth={1.75} />
      </span>
      <p className="mt-3 max-w-[260px] text-ui leading-relaxed text-fg-muted">{children}</p>
    </div>
  );
}


export const metadata = routeMetadata("dashboard");
