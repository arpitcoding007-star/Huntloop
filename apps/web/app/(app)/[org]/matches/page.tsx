import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, Card, CardBody, CardHeader, ClaimBadge, CompanyMark, EmptyState, PageHeader, PriorityBadge, ScoreRing } from "@huntloop/ui";
import { Handshake } from "lucide-react";
import { briefGaps } from "@huntloop/db/brief";
import { getMatches } from "../../../../lib/data/matches";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { isExchangeEnabled } from "../../../../lib/exchange/flag";
import type { MatchReason } from "../../../../lib/matches/rank";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { DemoFigures } from "../DemoFigures";
import { listCampaignTargets } from "../../../../lib/data/outreach";
import { getDepth, getWaiting } from "../../../../lib/data/waiting";
import { NotAMatch } from "./NotAMatch";
import { WaitingList } from "./WaitingList";
import { LoopArt } from "../../../_components/loop/LoopArt";

/**
 * Discover → Matches: the few companies to start with, for this project.
 *
 * Opportunities is the whole list, for searching and sorting. This answers one
 * question, "who should I talk to next, and what would each of us get?", from
 * what is already known: the score, the reason it is timely, the person, the
 * project's brief, and how meetings with similar companies went.
 */

const REASON: Record<MatchReason["kind"], string> = {
  fit: "Fit",
  timing: "Now",
  person: "Person",
  plan: "Your plans",
  history: "Your meetings",
};

export default async function MatchesPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  const [{ data, source }, { data: waiting }, { data: depth }, { data: campaigns }] = await Promise.all([
    getMatches(org),
    getWaiting(org),
    getDepth(org),
    listCampaignTargets(org),
  ]);
  const { matches, considered, brief } = data;
  const gaps = briefGaps(brief.values);
  const write = canWrite(viewer);

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Matches"
        description={`Who to talk to next for ${brief.projectName}, and what each side gets from it.`}
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="These are example matches, not companies found for you." />}

        <Card>
          <CardHeader
            title="What these are matched on"
            actions={
              <Link href={`/${org}/assistant/knowledge`} className="hl-focusable rounded-sm text-ui text-brand-text hover:underline">
                {gaps.missing.length ? "Complete the brief" : "Edit the brief"}
              </Link>
            }
          />
          <CardBody>
            <dl className="space-y-2 text-ui">
              {(
                [
                  ["You want", brief.values.objective, "Not said yet. Say it, and companies that help you get there move up."],
                  ["Coming up", brief.values.coming_up, null],
                  ["They get", brief.values.other_side, "Not said yet. Say what a company gets from a first conversation with you."],
                ] as const
              )
                .filter(([, value, missing]) => value || missing)
                .map(([label, value, missing]) => (
                  <div key={label} className="@2xl:flex @2xl:gap-3">
                    <dt className="shrink-0 text-fg-muted @2xl:w-24">{label}</dt>
                    <dd className={value ? "text-fg" : "text-fg-muted"}>{value ?? missing}</dd>
                  </div>
                ))}
            </dl>
          </CardBody>
        </Card>

        {matches.length === 0 && waiting.companies.length > 0 ? null : matches.length === 0 ? (
          <EmptyState
            art={<LoopArt />}
            preview="cards"
            icon={Handshake}
            title="No matches yet"
            description={
              gaps.ready
                ? "Huntloop has found nobody new that fits this project. New companies appear here as your searches find and score them."
                : "Tell Huntloop what this project is about first. Your website is enough to start."
            }
            action={
              <Button variant="primary" href={gaps.ready ? `/${org}/sources` : `/${org}/assistant/knowledge`}>
                {gaps.ready ? "Check your searches" : "Connect your website"}
              </Button>
            }
          />
        ) : (
          <ol className="space-y-stack">
            {matches.map((m) => (
              <li key={m.id}>
                <Card tone="item">
                  <article aria-labelledby={`match-${m.id}`} className="space-y-4">
                    <header className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <CompanyMark name={m.company} />
                        <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 id={`match-${m.id}`} className="text-body font-semibold text-fg">
                            <Link href={`/${org}/opportunities/${m.id}`} className="hl-focusable rounded-sm hover:underline">
                              {m.company}
                            </Link>
                          </h2>
                          <PriorityBadge priority={m.priority} reason={m.priorityReason} size="sm" />
                        </div>
                        <p className="mt-0.5 text-caption text-fg-muted">{[m.domain, m.industry, m.place].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                      {m.score !== null && <ScoreRing score={m.score} size="sm" />}
                    </header>

                    <dl className="space-y-1.5 text-ui">
                      {m.reasons.map((r) => (
                        <div key={r.kind} className="@2xl:flex @2xl:gap-3">
                          <dt className="shrink-0 text-fg-muted @2xl:w-28">{REASON[r.kind]}</dt>
                          <dd className="text-fg-secondary">{r.text}</dd>
                        </div>
                      ))}
                      <div className="@2xl:flex @2xl:gap-3">
                        <dt className="shrink-0 text-fg-muted @2xl:w-28">What they get</dt>
                        <dd className="text-fg">
                          {m.theyGet ? (
                            <>
                              {m.theyGet} <ClaimBadge kind="inference" />
                            </>
                          ) : (
                            (brief.values.other_side ?? <span className="text-fg-muted">Not established yet. Huntloop has found no clear use for them.</span>)
                          )}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="secondary" href={`/${org}/opportunities/${m.id}`}>
                        See the evidence
                      </Button>
                      {write && source === "live" && <NotAMatch org={org} id={m.id} company={m.company} />}
                    </div>
                  </article>
                </Card>
              </li>
            ))}
          </ol>
        )}

        {waiting.companies.length > 0 && (
          <WaitingList org={org} waiting={waiting} campaigns={campaigns} cost={depth.cost} live={source === "live"} canWrite={write} />
        )}

        <p className="text-caption text-fg-muted">
          {matches.length > 0 && `The best ${matches.length} of ${considered} ${considered === 1 ? "company" : "companies"} nobody has contacted yet. `}
          <Link href={`/${org}/opportunities`} className="text-brand-text underline underline-offset-2">
            See every opportunity
          </Link>
          {/* Linked, not shown: opening an Exchange request is logged for its
              buyer, so this page must not open one on your behalf. */}
          {isExchangeEnabled() && (
            <>
              {" or "}
              <Link href={`/${org}/exchange/intros`} className="text-brand-text underline underline-offset-2">
                introductions on the Exchange
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("matches");
