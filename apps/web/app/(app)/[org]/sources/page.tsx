import { notFound } from "next/navigation";
import Link from "next/link";
import { Note } from "@huntloop/ui";
import {
  backlogByProfile,
  backlogState,
  isEngineRunning,
  isInngestDriving,
  lastTickAt,
} from "../../../../lib/data/engine";
import { getDb } from "../../../../lib/data/org";
import { listHuntSources } from "../../../../lib/data/hunt-source";
import { getDepth } from "../../../../lib/data/waiting";
import { canAdmin, canWrite, currentViewer } from "../../../../lib/data/membership";
import { DemoFigures } from "../DemoFigures";
import { DepthCard } from "./DepthCard";
import { SourceManager } from "./SourceManager";
import { routeMetadata } from "../../../../lib/navigation/registry";

/**
 * Source management (§10).
 *
 * This screen was the last fixture-backed one. It now reads `sources` through
 * `lib/data/hunt-source`, so the unconditional demo notice it used to carry is
 * conditional again — the banner appears exactly when the loader fell back,
 * which is the distinction FEAT-DEMO exists to preserve.
 */
export default async function SourcesPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: sources, source }, { data: depth }] = await Promise.all([listHuntSources(org), getDepth(org)]);

  /* The observed half of the engine's state. `isEngineRunning()` reads an
     environment variable and answers "would the endpoint accept a caller";
     this answers "has anything called it", which is the question the screen is
     actually making a claim about. Skipped in demo mode, where there is no
     `job_executions` to read and no membership to resolve. */
  const db = source === "live" ? await getDb() : null;
  const lastTick =
    db && viewer.kind === "member" ? await lastTickAt(db, viewer.orgId) : null;
  const [backlog, byProfile] =
    db && viewer.kind === "member"
      ? await Promise.all([backlogState(db, viewer.orgId), backlogByProfile(db, viewer.orgId)])
      : [null, null];

  const notices = (
    <>
      {source !== "live" && (
        <DemoFigures what="These are example sources, not the ones on your account." />
      )}
      {backlog?.saturated && (
        <Note tone="warning">
          Discovery is paused: {backlog.openCount} opportunities are waiting for review, which is
          at your backlog limit of {backlog.cap}. Scans and searches resume on their own once some
          are worked:{" "}
          <Link href={`/${org}/opportunities`} className="underline underline-offset-2">
            triage them
          </Link>{" "}
          or raise the limit under{" "}
          <Link href={`/${org}/settings`} className="underline underline-offset-2">
            Settings
          </Link>
          .
        </Note>
      )}
      {/* Which profile is filling the one workspace cap — shown once more than
          one profile has work waiting, which is when it stops being obvious. */}
      {backlog && byProfile && byProfile.length > 1 && (
        <p className="text-caption text-fg-muted">
          Review backlog {backlog.openCount} of {backlog.cap}:{" "}
          {byProfile.map((p, i) => (
            <span key={p.profile}>
              {i > 0 && " · "}
              {p.profile} <span className="hl-tabular text-fg-secondary">{p.count}</span>
            </span>
          ))}
          . The limit is shared by every profile.
        </p>
      )}
    </>
  );
  const hasNotices =
    source !== "live" || Boolean(backlog?.saturated) || Boolean(backlog && byProfile && byProfile.length > 1);

  return (
    <>
      <SourceManager
        org={org}
        sources={sources}
        canWrite={canWrite(viewer)}
        engineRunning={isEngineRunning()}
        inngestDriving={isInngestDriving()}
        lastTickAt={lastTick}
        /* Resolved once per request and passed down, so every relative age on
           the page is measured from the same instant. */
        now={new Date().toISOString()}
        notices={hasNotices ? notices : undefined}
        depth={
          <DepthCard key={depth.chosen ?? "suggested"} org={org} view={depth} canChange={canAdmin(viewer) && source === "live"} />
        }
      />
    </>
  );
}

export const metadata = routeMetadata("sources");
