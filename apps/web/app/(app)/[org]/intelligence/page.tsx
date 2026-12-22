import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CompanyMark,
  EmptyState,
  EvidenceBar,
  EvidenceList,
  Freshness,
  List,
  ListRow,
  PageHeader,
  SectionLabel,
  type EvidenceItem,
} from "@huntloop/ui";
import { Lightbulb } from "lucide-react";
import { getIntelligence } from "../../../../lib/data/intelligence";
import { countBySubject } from "../../../../lib/pictures/evidence";
import { currentViewer } from "../../../../lib/data/membership";
import { DemoFigures } from "../DemoFigures";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * Intelligence — what Huntloop has actually observed.
 *
 * ── Why this page has no client component ────────────────────────────────
 *
 * Nothing on it is editable, and that is the design rather than a shortcut.
 * Evidence is a record of what was observed, with the provenance that lets the
 * agent answer "why do you think this?" — a screen that let a user edit a
 * claim would turn the evidence table into notes, and `evidence_fact_needs_
 * source` would be enforcing a rule about something people type.
 *
 * ── The ratio is the headline ────────────────────────────────────────────
 *
 * §7 makes fact-versus-inference the product's central claim, so it is the
 * first thing on the page. An account with 200 inferences and 3 facts is in a
 * very different state from the reverse, and no other number on this screen
 * distinguishes them.
 */
export default async function IntelligencePage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data, source } = await getIntelligence(org);
  const now = new Date();
  const subjects = countBySubject(data.evidence);
  const total = data.counts.fact + data.counts.inference + data.counts.unknown;

  return (
    <div className="hl-page max-w-[1200px]">
      <PageHeader
        title="Intelligence"
        description={<>What has been observed, and how much of it is established</>}
      />

      {source !== "live" && (
        <div className="mt-section">
          <DemoFigures what="This is example evidence, not findings about your accounts." />
        </div>
      )}

      {/* The ratio, as a picture: how much is established, concluded, or still open. */}
      <Card className="mt-section">
        <CardHeader title="How much is established" description="Every live claim, by kind." />
        <CardBody>
          <EvidenceBar size="lg" counts={data.counts} />
          {subjects.length > 1 && (
            <>
              <p className="mt-6 text-ui font-medium text-fg">By company</p>
              <ul className="mt-3 grid gap-x-8 gap-y-4 @2xl:grid-cols-2" data-testid="evidence-by-company">
                {subjects.slice(0, 8).map((s) => (
                  <li key={s.subject} className="flex min-w-0 items-start gap-3">
                    <CompanyMark name={s.subject} />
                    <div className="min-w-0 flex-1">
                      {s.href ? (
                        <Link href={s.href} className="hl-focusable block truncate rounded-sm text-ui text-fg hover:underline">
                          {s.subject}
                        </Link>
                      ) : (
                        <span className="block truncate text-ui text-fg">{s.subject}</span>
                      )}
                      <EvidenceBar counts={s.counts} className="mt-1.5" />
                    </div>
                  </li>
                ))}
              </ul>
              {/* The loader reads the latest 50 claims, so this is not the account's total. */}
              {total > data.evidence.length && (
                <p className="mt-4 text-caption text-fg-muted">From the latest {data.evidence.length} of {total} claims.</p>
              )}
            </>
          )}
        </CardBody>
      </Card>

      {total > 0 && data.counts.fact === 0 && (
        /* Worth saying out loud rather than leaving to be inferred from a
           zero. Every claim being an inference is a real state — it is what an
           account looks like before anything has been verified at a source —
           and it changes how much weight the rest of the product's output
           deserves. */
        <p data-boxed className="mt-4 rounded-md border border-warning-border bg-warning-surface px-card py-3 text-ui text-warning-text">
          Nothing here is established at a source yet. Every claim below is an
          inference, so treat the priorities built on them as provisional.
        </p>
      )}

      <section className="mt-section">
        <SectionLabel>Evidence</SectionLabel>
        <Card className="mt-3">
          <CardHeader
            title="What has been observed"
            description="A fact names the source it was observed at. An inference does not, and says so."
          />
          <CardBody>
            {data.evidence.length === 0 ? (
              <EmptyState
                preview="list"
                icon={Lightbulb}
                title="No evidence yet"
                description="Evidence arrives from a hunt or from Research a company. Each claim carries its kind, its confidence and where it came from."
              />
            ) : (
              <EvidenceList items={data.evidence.map(toEvidenceItem)} now={now} />
            )}
          </CardBody>
        </Card>
      </section>

      <section className="mt-section">
        <SectionLabel>Triggers</SectionLabel>
        <Card flush className="mt-3">
          {data.triggers.length === 0 ? (
            <CardBody>
              <p className="text-ui text-fg-muted">
                No triggers recorded. A trigger is the event that makes now the
                moment: funding, a hire, a launch.
              </p>
            </CardBody>
          ) : (
            <List>
              {data.triggers.map((t) => (
                <ListRow
                  key={t.id}
                  inset
                  title={t.company}
                  meta={
                    <>
                      <Badge variant="neutral">{t.triggerType}</Badge>
                      <Freshness plain date={t.eventDate} now={now} label="Happened" />
                    </>
                  }
                  /* §78: a null strength is UNKNOWN, and rendering it as 0
                     would assert "we measured this and it is weak". */
                  trailing={
                    <span className="font-mono text-caption text-fg-muted">
                      {t.strength === null ? "strength unknown" : `strength ${t.strength}`}
                    </span>
                  }
                />
              ))}
            </List>
          )}
        </Card>
      </section>

      <section className="mt-section">
        <SectionLabel>Corrections</SectionLabel>
        <Card flush className="mt-3">
          {data.decisions.length === 0 ? (
            <CardBody>
              <p className="text-ui text-fg-muted">
                Nobody has overruled Huntloop yet. When somebody does, what it said
                is kept beside the correction, and the learning loop reads the pair.
              </p>
            </CardBody>
          ) : (
            <List>
              {data.decisions.map((d) => (
                <ListRow
                  key={d.id}
                  inset
                  wrapTitle
                  title={
                    <span className="font-normal">
                      {d.subject}: {d.from ?? "not set"} → {d.to}
                    </span>
                  }
                  meta={
                    d.reason || d.createdAt ? (
                      <>
                        {d.reason && <span>{d.reason}</span>}
                        {d.createdAt && <Freshness date={d.createdAt} now={now} label="Corrected" />}
                      </>
                    ) : undefined
                  }
                />
              ))}
            </List>
          )}
        </Card>
      </section>
    </div>
  );
}


/** The shared `EvidenceList` shape, so this screen renders claims identically
 *  to the opportunity detail rather than inventing a second presentation. */
function toEvidenceItem(row: {
  claim: string;
  kind: "fact" | "inference" | "unknown";
  confidence: "low" | "medium" | "high" | null;
  sourceUrl: string | null;
  excerpt: string | null;
  eventDate: string | null;
  observedAt: string | null;
  subject?: string | null;
  subjectHref?: string | null;
}): EvidenceItem {
  /* `EvidenceItem`'s fields are optional, not nullable, while the columns
     behind them are nullable — so each null becomes `undefined` rather than
     being passed through. They mean the same thing here ("not present"), and
     `??` keeps that conversion in one place instead of leaving `null` to
     render as the string "null" somewhere downstream. */
  return {
    claim: row.claim,
    kind: row.kind,
    confidence: row.confidence ?? undefined,
    sourceUrl: row.sourceUrl ?? undefined,
    excerpt: row.excerpt ?? undefined,
    eventDate: row.eventDate ?? undefined,
    observedAt: row.observedAt ?? undefined,
    subject: row.subject ?? undefined,
    subjectHref: row.subjectHref ?? undefined,
  };
}

export const metadata = routeMetadata("intelligence");
