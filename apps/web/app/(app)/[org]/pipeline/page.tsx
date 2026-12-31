import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@huntloop/ui";
import { listCompetitorOptions } from "../../../../lib/data/competitors";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { getPerformance } from "../../../../lib/data/performance";
import { getPipelineExtras } from "../../../../lib/data/pipeline";
import { listAssignments } from "../../../../lib/data/team";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { PageCommands } from "../../../../lib/page-commands";
import { sentenceCase } from "../../../../lib/sentence-case";
import { DemoFigures } from "../DemoFigures";
import { PipelineBoard } from "./PipelineBoard";
import { PipelineTable } from "./PipelineTable";

/**
 * Pipeline: every opportunity by the stage it has got to, as a board or (from
 * the title's menu) a table.
 *
 * Reads `listAssignments` rather than a loader of its own: it wants the same
 * rows, and a second query returning the same shape is how two screens start
 * disagreeing about what the pipeline contains.
 */
export default async function PipelinePage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ view?: string }> }) {
  const { org } = await params;
  /* Board or table (D-6), a link so the choice can be shared. */
  const view = (await searchParams).view === "table" ? "table" : "board";
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: opportunities, source }, { data: competitors }, { data: extras }] = await Promise.all([listAssignments(org), listCompetitorOptions(org), getPipelineExtras(org)]);

  /* Open pipeline value (0040): only values people typed, and how many had one. */
  const open = opportunities.filter((o) => !["won", "lost", "archived"].includes(o.status));
  const valued = open.filter((o) => (extras[o.id]?.valueCents ?? 0) > 0);
  const openCents = valued.reduce((s, o) => s + (extras[o.id]?.valueCents ?? 0), 0);

  return (
    <div className="c-page" style={{ maxWidth: "none" }}>
      <PageHeader
        title="Pipeline"
        className="mb-6"
        description={
          valued.length > 0
            ? `$${Math.round(openCents / 100).toLocaleString("en-US")} open. ${valued.length} of ${open.length} open ${open.length === 1 ? "deal has" : "deals have"} a value.`
            : `${open.length} open ${open.length === 1 ? "deal" : "deals"}. None has a value yet.`
        }
        views={[
          { label: "Board", href: `/${org}/pipeline`, current: view === "board" },
          { label: "Table", href: `/${org}/pipeline?view=table`, current: view === "table" },
        ]}
      />
      <PageCommands
        commands={[
          { label: "Show the board", href: `/${org}/pipeline` },
          { label: "Show the table", href: `/${org}/pipeline?view=table` },
        ]}
      />
      {source !== "live" && (
        <div className="mb-[18px]">
          <DemoFigures what="This is an example pipeline, not the opportunities on your account." />
        </div>
      )}
      {view === "table" ? (
        <PipelineTable org={org} opportunities={opportunities} extras={extras} />
      ) : (
        <>
          <PipelineBoard org={org} opportunities={opportunities} competitors={competitors} canWrite={canWrite(viewer)} extras={extras} now={new Date().toISOString()} />
          <Suspense>
            <Quiet org={org} />
          </Suspense>
        </>
      )}
    </div>
  );
}

/** What has stopped, and what ended things: from the same figures Performance shows. */
async function Quiet({ org }: { org: string }) {
  const { data } = await getPerformance(org, "30d", "everyone");
  const { stalled, reasons } = data.performance;
  const ended = [...reasons.lost, ...reasons.disqualified].sort((a, b) => b.count - a.count);
  return (
    <div className="c-g2">
      <section aria-labelledby="quiet">
        <h2 id="quiet" className="c-gl">
          Quiet for 14 days or more
        </h2>
        <div className="c-list">
          {stalled.slice(0, 6).map((s) => (
            <Link key={s.id} href={`/${org}/opportunities/${s.id}`} className="c-li hl-focusable">
              <span className="min-w-0 flex-1 truncate font-semibold">{s.company}</span>
              <span className="c-sm c-sec shrink-0">
                {sentenceCase(s.stage)}, {s.idleDays} days
              </span>
              <ChevronRight aria-hidden className="size-[18px] shrink-0 text-fg-muted" strokeWidth={2} />
            </Link>
          ))}
          {stalled.length === 0 && <p className="c-li c-sec">No meeting or proposal has gone quiet.</p>}
        </div>
      </section>
      <section aria-labelledby="ended">
        <h2 id="ended" className="c-gl">
          Why deals ended, last 30 days
        </h2>
        <div className="c-list px-5 pt-3.5 pb-[18px]">
          {ended.map((t) => (
            <div key={t.key} className="flex flex-col gap-[7px] py-2">
              <p className="c-body flex">
                <span>{t.label}</span>
                <span className="hl-tabular ml-auto font-semibold">{t.count}</span>
              </p>
              <span aria-hidden className="c-bar">
                <i style={{ width: `${(t.count / ended[0]!.count) * 100}%` }} />
              </span>
            </div>
          ))}
          {ended.length === 0 && <p className="c-body c-sec py-2">No deal ended in the last 30 days, or none was given a reason.</p>}
        </div>
      </section>
    </div>
  );
}

export const metadata = routeMetadata("pipeline");
