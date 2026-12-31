"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, FormMessage, Freshness, Group, List, PageHeader } from "@huntloop/ui";
import { Activity, AlertTriangle, Check, ChevronRight, RotateCcw, XCircle } from "lucide-react";
import type { OpsSnapshot } from "../../../../lib/data/ops";
import { cancelJobAction, retryJobAction } from "./actions";

/**
 * What the engine is doing, and what it has given up on.
 *
 * Read when "nothing has happened for two days", so the answer to that comes
 * first: whether the service runs at all, and what gave up. A queue's health
 * is its age, not its length: four hundred that are thirty seconds old are
 * fine, three that are six hours old are not.
 */
export function OpsBoard({
  org,
  snapshot,
  canAdmin,
  engineRunning,
  lastTickAt,
  live,
  now,
}: {
  org: string;
  snapshot: OpsSnapshot;
  canAdmin: boolean;
  engineRunning: boolean;
  lastTickAt: string | null;
  live: boolean;
  now: string;
}) {
  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);

  const [retrying, start] = useTransition();
  const failed = snapshot.unreadable.includes("failures") ? null : snapshot.dead.length;
  const groups = groupFailures(snapshot.dead);
  /* One job at a time, as the database asks for it: each grants one more attempt. */
  const retryAll = () =>
    start(async () => {
      let again = 0;
      for (const job of snapshot.dead.slice(0, RETRY_AT_ONCE)) {
        const res = await retryJobAction(org, job.id);
        if (!res.ok) {
          setResult({ ok: false, error: res.error });
          return;
        }
        again++;
      }
      setResult({ ok: true, message: `${again} ${again === 1 ? "job is" : "jobs are"} trying again.` });
    });
  const week = snapshot.week;
  const busiest = week ? Math.max(1, ...week.points.map((_, i) => week.succeeded[i]! + week.failed[i]!)) : 1;

  return (
    <div className="c-page">
      <PageHeader title="Engine" description="The work Huntloop does in the background" />

      {!live && <EmptyState icon={Activity} title="No engine to report on" description="This deployment has no database connected, so there are no jobs to read." />}

      {live && (
        <div className="flex flex-col gap-[26px]">
          {result && <FormMessage result={result} />}
          {/* The most important sentence on the page when it is true: without
              it, everything else would read as a backlog. */}
          <section className="c-card flex flex-wrap items-center gap-5">
            <span aria-hidden className="c-gi !size-[52px] !rounded-[14px]" style={{ background: !engineRunning || failed ? "var(--hl-tile-6)" : "var(--hl-tile-4)" }}>
              {!engineRunning || failed ? <AlertTriangle className="size-[30px]" strokeWidth={2} /> : <Check className="size-[30px]" strokeWidth={2.4} />}
            </span>
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="c-t3">
                {!engineRunning ? "Nothing is doing the work." : failed === null ? "Failures couldn’t be read." : failed > 0 ? `${failed} ${failed === 1 ? "job" : "jobs"} gave up.` : "Everything is working."}
              </h2>
              <p className="c-body c-sec">
                {!engineRunning
                  ? "The background service isn’t switched on for this deployment. Work is waiting and stays waiting until it is."
                  : failed
                    ? groups.length === 1
                      ? `All for the same reason, below.`
                      : `For ${groups.length} different reasons, below.`
                    : lastTickAt
                      ? `It last ran ${describeAge(lastTickAt, now)}.`
                      : "It hasn’t run yet."}
              </p>
            </div>
            {canAdmin && Boolean(failed) && (
              <Button variant="primary" disabled={retrying} onClick={retryAll}>
                {retrying ? "Trying…" : failed! > RETRY_AT_ONCE ? `Try ${RETRY_AT_ONCE} again` : "Try again"}
              </Button>
            )}
          </section>

          {snapshot.pauses.length > 0 && (
            <Group title="Paused by an operator">
              {snapshot.pauses.map((p) => (
                <div key={p.scope} className="c-li">
                  <i aria-hidden className="c-dot bg-dot-warm" />
                  <span className="min-w-0 flex-1">{{ sends: "Sending email", ai: "AI work", providers: "Paid data lookups" }[p.scope]}</span>
                  <span className="c-sec">{p.reason}</span>
                </div>
              ))}
            </Group>
          )}

          {snapshot.unreadable.length > 0 && (
            <p role="status" className="c-sm text-warning-text">
              Couldn’t read: {snapshot.unreadable.join(", ")}. What is shown for them is missing, not empty.
            </p>
          )}

          {week && [...week.succeeded, ...week.failed].some((n) => n > 0) && (
            <Group
              plain
              title="Finished this week"
              note={`${week.capped ? "More finished than this screen reads, so only the newest are counted. " : ""}${week.failed.some((n) => n > 0) ? `${week.failed.reduce((a, b) => a + b, 0)} of them failed.` : ""}` || undefined}
            >
              <div className="c-card">
                <ol className="flex h-[150px] items-end gap-2.5">
                  {week.points.map((p, i) => {
                    /* Seven days and the start of an eighth: the seven whole ones. */
                    if (i < week.points.length - 7) return null;
                    const total = week.succeeded[i]! + week.failed[i]!;
                    return (
                      <li key={p.long} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${p.long}: ${week.succeeded[i]} done, ${week.failed[i]} failed`}>
                        <b className="c-sm hl-tabular">{total}</b>
                        <i aria-hidden className="w-full max-w-14 rounded-[9px]" style={{ height: `${Math.max(2, (total / busiest) * 70)}%`, background: total ? "var(--hl-brand-vivid)" : "var(--hl-btn-neutral)" }} />
                        <span className="c-xs c-sec">
                          <span aria-hidden>{p.long.startsWith("Today") ? "Today" : p.long.slice(0, 3)}</span>
                          <span className="sr-only">{p.long}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </Group>
          )}

          <Group title="By job" note="A long queue that is up to date is healthy. A short one that is hours behind is not.">
            {byJob(snapshot.health).map((row) => {
              const [gaveUp, waiting, running, done] = [row.counts.failed ?? 0, row.counts.queued ?? 0, row.counts.running ?? 0, row.counts.succeeded ?? 0];
              const behind = waiting > 0 && (row.oldestDueSeconds ?? 0) >= 3600;
              const said = [gaveUp && `${gaveUp} gave up`, running && `${running} running`, waiting && `${waiting} waiting${behind ? `, ${describeBacklog(row.oldestDueSeconds)}` : ""}`].filter(Boolean).join(", ");
              return (
                <div key={row.jobName} className="c-li !min-h-[52px]" title={`${row.jobName}: ${done} done`}>
                  <i aria-hidden className={`c-dot ${gaveUp || behind ? "bg-dot-warm" : "bg-dot-good"}`} />
                  <span className="min-w-0 flex-1">{jobWords(row.jobName)}</span>
                  <span className="c-sec">{said || "Nothing waiting"}</span>
                </div>
              );
            })}
            {snapshot.health.length === 0 && <p className="c-li c-sec">No job has run here yet.</p>}
          </Group>

          {snapshot.dead.length > 0 && !snapshot.unreadable.includes("failures") && (
          <section>
            <h2 className="c-gl">What gave up</h2>
            <p className="c-gf !pt-0">These used every attempt they had, so nothing tries them again on its own. Trying again gives each one more attempt.</p>

            <div className="mt-3 space-y-3">
              {(
                groupFailures(snapshot.dead).map((group) => (
                  <Card tone="item" key={group.key}>
                    <CardHeader
                      title={
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span title={group.jobName}>{jobWords(group.jobName)}</span>
                          <Badge variant="danger">
                            {group.jobs.length === 1 ? "1 job" : `${group.jobs.length} jobs`}
                          </Badge>
                          <Freshness date={group.latest} now={now} />
                        </span>
                      }
                    />
                    <CardBody>
                      {/* The error verbatim. A constraint in this schema is
                          usually a product rule, and paraphrasing it into
                          "something went wrong" throws away the only
                          explanation there is. */}
                      <p className="rounded-md bg-well px-4 py-3 font-mono text-caption break-words whitespace-pre-wrap text-fg">
                        {group.error ?? "No error was recorded, which is itself worth investigating."}
                      </p>
                      {/* One job needs no list to open; several share the
                          error above and are acted on one at a time. */}
                      {group.jobs.length === 1 ? (
                        <FailedJob org={org} job={group.jobs[0]!} canAdmin={canAdmin} onResult={setResult} />
                      ) : (
                        <details className="group/jobs mt-3">
                          <summary className="hl-focusable hl-hit inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-ui font-medium text-brand-text [&::-webkit-details-marker]:hidden">
                            <ChevronRight aria-hidden className="size-4 transition-transform duration-(--hl-duration-fast) group-open/jobs:rotate-90" strokeWidth={1.75} />
                            {canAdmin ? `Retry or cancel these ${group.jobs.length}` : `See these ${group.jobs.length}`}
                          </summary>
                          <ul className="mt-2 grid gap-2">
                            {group.jobs.map((job) => (
                              <li key={job.id} className="rounded-md bg-well px-4 pb-3">
                                <FailedJob org={org} job={job} canAdmin={canAdmin} onResult={setResult} when={<Freshness date={job.updatedAt} now={now} />} />
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </CardBody>
                  </Card>
                ))
              )}
            </div>
          </section>
          )}

          {/* Providers, last 24 hours (0019 provider_health). A failure rate is
              over calls actually made — cache hits and refusals are not
              provider failures. */}
          <section aria-labelledby="providers-heading" className="space-y-3">
            <h2 className="c-gl"><span id="providers-heading">Data providers, last 24 hours</span></h2>
            {snapshot.providers.length === 0 ? (
              <p className="text-ui text-fg-muted">No provider was called in the last 24 hours.</p>
            ) : (
              <Card flush>
                <CardBody>
                  <List>
                    {snapshot.providers.map((p) => {
                      const made = p.succeeded + p.failed + p.rateLimited;
                      const failRate = made > 0 ? p.failed / made : 0;
                      return (
                        <li key={`${p.provider}-${p.capability}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-ui">
                          <span className="text-fg">
                            {p.provider} <span className="text-fg-muted">· {p.capability.replace(/_/g, " ")}</span>
                          </span>
                          <span className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
                            <span className="hl-tabular">{p.calls} calls</span>
                            <span className="hl-tabular">{p.cacheHits} cached</span>
                            <span className="hl-tabular">{p.credits} credits</span>
                            {p.p95Ms !== null && <span className="hl-tabular">p95 {p.p95Ms} ms</span>}
                            {p.rateLimited > 0 && <Badge variant="warning">{p.rateLimited} rate-limited</Badge>}
                            <Badge variant={failRate > 0.2 ? "danger" : failRate > 0 ? "warning" : "success"}>
                              {made === 0 ? "no live calls" : `${Math.round(failRate * 100)}% failed`}
                            </Badge>
                          </span>
                        </li>
                      );
                    })}
                  </List>
                </CardBody>
              </Card>
            )}
          </section>

          {/* Provider scorecard, last 30 days (ML-14): each provider judged on
              the workspace's own ledger rather than its sales page. How each
              number is counted is in `lib/ops/provider-scorecard.ts`. */}
          {!snapshot.unreadable.includes("scorecard") && (
            <section aria-labelledby="scorecard-heading" className="space-y-3" data-testid="provider-scorecard">
              <h2 className="c-gl"><span id="scorecard-heading">Provider scorecard, last 30 days</span></h2>
              {snapshot.scorecard.length === 0 ? (
                <p className="text-ui text-fg-muted">No provider was used in the last 30 days.</p>
              ) : (
                <Card flush>
                  <CardBody>
                    <List>
                      {snapshot.scorecard.map((s) => (
                        <li key={s.provider} data-provider={s.provider} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-ui">
                          <span className="text-fg">{s.provider}</span>
                          <span className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
                            <span className="hl-tabular">{s.calls} calls</span>
                            <span className="hl-tabular">
                              {s.answerRate === null ? `${s.answered} answered` : `${pct(s.answerRate)} answered`}
                            </span>
                            <span className="hl-tabular">{s.credits} credits</span>
                            {s.addresses > 0 && (
                              <>
                                <span className="hl-tabular">{s.addresses} addresses</span>
                                <span className="hl-tabular">
                                  {s.confirmedRate === null ? `${s.confirmed} confirmed` : `${pct(s.confirmedRate)} confirmed`}
                                </span>
                                <Badge variant={s.bounced === 0 ? "success" : s.bounceRate !== null && s.bounceRate >= 0.02 ? "danger" : "warning"}>
                                  {s.bounceRate === null ? `${s.bounced} bounced` : `${pct(s.bounceRate)} bounced`}
                                </Badge>
                              </>
                            )}
                          </span>
                        </li>
                      ))}
                    </List>
                  </CardBody>
                </Card>
              )}
              <p className="text-caption text-fg-muted">
                Answered is over calls the provider actually took; cached answers and calls a budget stopped are left out.
                Confirmed and bounced are over the email addresses it supplied. Rates appear from ten of each.
              </p>
            </section>
          )}

          {/* Reading the web (web-reading plan, phase 5): pages that need a
              browser, pages being rendered, and pages a site's robots.txt
              closes. Render calls and cache hits are in the providers panel
              above, under web.render. */}
          {snapshot.webReading && !snapshot.unreadable.includes("web reading") && (
            <section aria-labelledby="web-reading-heading" className="space-y-3" data-testid="web-reading">
              <h2 className="c-gl"><span id="web-reading-heading">Web reading</span></h2>
              <p className="text-ui text-fg-muted">
                <span className="hl-tabular">{snapshot.webReading.rendered}</span> source
                {snapshot.webReading.rendered === 1 ? " is" : "s are"} read with page rendering ·{" "}
                <span className="hl-tabular">{snapshot.webReading.needsBrowser.length}</span> need a browser and were not rendered ·{" "}
                <span className="hl-tabular">{snapshot.webReading.robotsRefused.length}</span> closed by robots.txt
              </p>
              {(snapshot.webReading.needsBrowser.length > 0 || snapshot.webReading.robotsRefused.length > 0) && (
                <Card flush>
                  <CardBody>
                    <List>
                      {snapshot.webReading.needsBrowser.map((s) => (
                        <li key={`b-${s.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-ui">
                          <span className="text-fg">{s.name}</span>
                          <span className="text-caption text-fg-muted">{s.note ?? "Needs a browser"}</span>
                        </li>
                      ))}
                      {snapshot.webReading.robotsRefused.map((s) => (
                        <li key={`r-${s.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-ui">
                          <span className="text-fg">{s.name}</span>
                          <span className="text-caption text-fg-muted">{s.error}</span>
                        </li>
                      ))}
                    </List>
                  </CardBody>
                </Card>
              )}
            </section>
          )}

        </div>
      )}
    </div>
  );
}

function RetryButton({
  org,
  jobId,
  onResult,
}: {
  org: string;
  jobId: string;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
}) {
  const [pending, start] = useTransition();

  return (
    <>
      <Button
        size="sm"
        variant="neutral"
        icon={RotateCcw}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await retryJobAction(org, jobId);
            onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
          })
        }
      >
        {pending ? "Queueing…" : "Retry once"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        icon={XCircle}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await cancelJobAction(org, jobId);
            onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
          })
        }
      >
        Cancel
      </Button>
    </>
  );
}

/** How many "Try again" retries in one press. */
const RETRY_AT_ONCE = 20;

/** "scan_source" as words. The stored name stays on hover, for the logs. */
function jobWords(name: string): string {
  const words = name.replace(/[_.]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One row per kind of work: the view has one per kind and state. */
function byJob(health: OpsSnapshot["health"]) {
  const rows = new Map<string, { jobName: string; counts: Record<string, number>; oldestDueSeconds: number | null }>();
  for (const h of health) {
    const row = rows.get(h.jobName) ?? { jobName: h.jobName, counts: {}, oldestDueSeconds: null };
    row.counts[h.status] = (row.counts[h.status] ?? 0) + h.jobs;
    if (h.status === "queued") row.oldestDueSeconds = h.oldestDueSeconds;
    rows.set(h.jobName, row);
  }
  return [...rows.values()];
}

/** The same job failing with the same words is one problem, however many times it happened. */
function groupFailures(dead: OpsSnapshot["dead"]) {
  const groups = new Map<string, { key: string; jobName: string; error: string | null; latest: string; jobs: OpsSnapshot["dead"] }>();
  for (const job of dead) {
    const key = `${job.jobName}|${job.error ?? ""}`;
    const g = groups.get(key) ?? { key, jobName: job.jobName, error: job.error, latest: job.updatedAt, jobs: [] };
    g.jobs.push(job);
    if (job.updatedAt > g.latest) g.latest = job.updatedAt;
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.jobs.length - a.jobs.length);
}

function FailedJob({
  org,
  job,
  canAdmin,
  onResult,
  when,
}: {
  org: string;
  job: OpsSnapshot["dead"][number];
  canAdmin: boolean;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
  when?: ReactNode;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className="flex min-w-0 flex-1 basis-56 flex-wrap items-center gap-x-3 text-caption text-fg-secondary">
        {job.attempts} of {job.maxAttempts} attempts
        {when}
        {Object.keys(job.payload).length > 0 && <span className="font-mono break-all text-fg-muted">{JSON.stringify(job.payload)}</span>}
      </span>
      {canAdmin && (
        <span className="flex flex-wrap items-center gap-2">
          <RetryButton org={org} jobId={job.id} onResult={onResult} />
        </span>
      )}
    </div>
  );
}

/**
 * How long a backlog has been waiting, as a sentence.
 *
 * A queue of four hundred that is thirty seconds old is healthy; a queue of
 * three that is six hours old is not. `0019`'s view computes the age precisely
 * so a screen does not have to infer health from a count.
 *
 * Here rather than beside the loader because the loader is `server-only` and
 * this is rendered by a client component. Types cross that boundary — they are
 * erased — and functions do not.
 */
function describeBacklog(seconds: number | null): string {
  if (seconds === null) return "nothing waiting";
  if (seconds < 90) return "up to date";
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes behind`;
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} hours behind`;
  return `${Math.round(seconds / 86_400)} days behind`;
}

/**
 * How long ago something happened, in the units that matter here.
 *
 * `elapsedLabel` from the UI package rounds to whole days, which is right for
 * an evidence date and useless for a queue tick: "today" is its answer whether
 * the engine ran nine seconds ago or nine hours ago, and the difference between
 * those two is the entire question this screen exists to answer.
 */
function describeAge(at: string, now: string): string {
  const seconds = Math.max(0, (new Date(now).getTime() - new Date(at).getTime()) / 1000);
  if (seconds < 90) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86_400)}d ago`;
}

function pct(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}
