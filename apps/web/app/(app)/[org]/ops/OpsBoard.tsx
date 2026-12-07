"use client";

import { useState, useTransition } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  FormMessage,
  Freshness,
  List,
  PageHeader,
  ScrollRegion,
  SectionLabel,
  StatCard,
  StatGrid,
} from "@huntloop/ui";
import { AlertTriangle, Activity, RotateCcw, XCircle } from "lucide-react";
import type { OpsSnapshot } from "../../../../lib/data/ops";
import { cancelJobAction, retryJobAction } from "./actions";

/**
 * What the engine is doing, and what it has given up on.
 *
 * ── Why the dead letters come first ──────────────────────────────────────
 *
 * The page is read under two circumstances: idle curiosity, and "nothing has
 * happened for two days". Only the second one matters, and in that case the
 * answer is almost always in this list. A dashboard that opens with throughput
 * charts and buries the failures below them is optimised for the reading that
 * does not need it.
 *
 * ── Why depth is reported as age ─────────────────────────────────────────
 *
 * A queue of four hundred that is thirty seconds old is healthy; a queue of
 * three that is six hours old is not. `0019`'s view computes the age precisely
 * so a screen does not have to infer health from a count, and this renders the
 * age with the count beside it rather than the other way round.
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

  const queued = snapshot.pressure?.queued ?? 0;
  const running = snapshot.pressure?.running ?? 0;
  const oldest = snapshot.health
    .filter((row) => row.status === "queued" && row.oldestDueSeconds !== null)
    .reduce<number | null>(
      (worst, row) => (worst === null || row.oldestDueSeconds! > worst ? row.oldestDueSeconds! : worst),
      null,
    );

  return (
    <div className="space-y-section p-6 @4xl:p-8">
      <PageHeader
        title="Engine"
        description={
          <>
            Every piece of work this product does is a job. This is what is
            waiting, what is running, and what has been given up on, which is the
            list that explains why something you expected has not happened.
          </>
        }
      />

      {!live && (
        <EmptyState
          icon={Activity}
          title="No engine to report on"
          description="This deployment has no database connected, so there are no jobs to read. Nothing here is fabricated for the demo."
        />
      )}

      {live && (
        <>
          {!engineRunning && (
            /* The most important sentence on the page when it is true. Without
               `CRON_SECRET` the tick endpoint refuses every caller, so work
               queues and is never claimed — and every other panel here would
               look like a backlog rather than like a stopped engine. */
            <Card>
              <CardBody>
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-text" strokeWidth={1.75} />
                  <div>
                    <p className="text-ui font-medium text-fg">Nothing is running the queue</p>
                    <p className="mt-1 max-w-[70ch] text-caption text-fg-muted">
                      <code className="font-mono">CRON_SECRET</code> is not set on this deployment,
                      so the tick endpoint refuses every request. Work is being queued and nothing is
                      claiming it. Everything below is accurate and will stay frozen until that is
                      set.
                    </p>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {snapshot.pauses.length > 0 && (
            <Card>
              <CardBody>
                <p className="text-ui font-medium text-fg">Paused by an operator</p>
                {snapshot.pauses.map((p) => (
                  <p key={p.scope} className="mt-1 max-w-[70ch] text-caption text-fg-muted">
                    {{ sends: "Sending email", ai: "AI work", providers: "Paid data lookups" }[p.scope]}: {p.reason}
                  </p>
                ))}
              </CardBody>
            </Card>
          )}

          {snapshot.unreadable.length > 0 && (
            <Card>
              <CardBody>
                <p role="status" className="text-ui text-warning-text">
                  Could not read: {snapshot.unreadable.join(", ")}. What is shown below for them is missing, not empty.
                </p>
              </CardBody>
            </Card>
          )}

          <StatGrid>
            <StatCard label="Queued" value={String(queued)} hint={describeBacklog(oldest)} />
            <StatCard label="Running" value={String(running)} />
            <StatCard
              label="Given up on"
              value={snapshot.unreadable.includes("failures") ? "Unknown" : String(snapshot.dead.length)}
              tone={snapshot.dead.length > 0 ? "warning" : undefined}
              hint={snapshot.unreadable.includes("failures") ? "could not be read" : snapshot.dead.length > 0 ? "listed below" : "nothing failed"}
            />
            <StatCard
              label="Last tick"
              value={lastTickAt ? describeAge(lastTickAt, now) : "never"}
              hint={lastTickAt ? undefined : "the queue has never been drained"}
            />
          </StatGrid>

          <section>
            <SectionLabel>Given up on</SectionLabel>
            <p className="mt-2 max-w-[70ch] text-caption text-fg-muted">
              These used every attempt they had. Nothing will retry them on its own; that is what
              being here means. Retrying grants exactly one more attempt, not a fresh three.
            </p>

            <div className="mt-3 space-y-3">
              {snapshot.unreadable.includes("failures") ? null : snapshot.dead.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="Nothing has failed"
                  description="Every job this organisation has run either succeeded or is still being retried."
                />
              ) : (
                snapshot.dead.map((job) => (
                  <Card tone="item" key={job.id}>
                    <CardHeader
                      title={
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-ui text-fg">{job.jobName}</span>
                          <Badge variant="danger">
                            {job.attempts} of {job.maxAttempts} attempts
                          </Badge>
                          <Freshness date={job.updatedAt} now={now} />
                        </span>
                      }
                    />
                    <CardBody>
                      {/* The error verbatim. A constraint in this schema is
                          usually a product rule, and paraphrasing it into
                          "something went wrong" throws away the only
                          explanation there is. */}
                      <p className="font-mono text-caption break-words whitespace-pre-wrap text-fg-secondary">
                        {job.error ?? "No error was recorded, which is itself worth investigating."}
                      </p>

                      {Object.keys(job.payload).length > 0 && (
                        <p className="mt-2 font-mono text-micro break-words text-fg-muted">
                          {JSON.stringify(job.payload)}
                        </p>
                      )}

                      {canAdmin && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <RetryButton org={org} jobId={job.id} onResult={setResult} />
                        </div>
                      )}
                    </CardBody>
                  </Card>
                ))
              )}
            </div>
          </section>

          <section>
            <SectionLabel>By job</SectionLabel>
            <p className="mt-2 max-w-[70ch] text-caption text-fg-muted">
              One row per kind of work and the state it is in. A large queue that is up to date is
              healthy; a small one that is hours behind is not.
            </p>

            <ScrollRegion label="Recent job executions" className="mt-3">
              <table className="w-full min-w-[520px] text-ui">
                <thead>
                  <tr className="border-b border-line text-left text-micro tracking-wide text-fg-muted uppercase">
                    <th className="py-2 pr-3 font-medium">Job</th>
                    <th className="py-2 pr-3 font-medium">State</th>
                    <th className="py-2 pr-3 text-right font-medium">Count</th>
                    <th className="py-2 pr-3 font-medium">Backlog</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.health.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-fg-muted">
                        This organisation has not run any jobs yet.
                      </td>
                    </tr>
                  ) : (
                    snapshot.health.map((row) => (
                      <tr key={`${row.jobName}:${row.status}`} className="border-b border-line-subtle">
                        <td className="py-2 pr-3 font-mono text-fg-secondary">{row.jobName}</td>
                        <td className="py-2 pr-3">
                          <Badge variant={badgeFor(row.status)}>{row.status}</Badge>
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-fg">{row.jobs}</td>
                        <td className="py-2 pr-3 text-fg-muted">
                          {row.status === "queued" ? describeBacklog(row.oldestDueSeconds) : "–"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </ScrollRegion>
          </section>

          {/* Providers, last 24 hours (0019 provider_health). A failure rate is
              over calls actually made — cache hits and refusals are not
              provider failures. */}
          <section aria-labelledby="providers-heading" className="space-y-3">
            <SectionLabel>
              <span id="providers-heading">Data providers · last 24 hours</span>
            </SectionLabel>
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
              <SectionLabel>
                <span id="scorecard-heading">Provider scorecard · last 30 days</span>
              </SectionLabel>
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
              <SectionLabel>
                <span id="web-reading-heading">Web reading</span>
              </SectionLabel>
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

          {result && <FormMessage result={result} />}
        </>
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
        variant="secondary"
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

function badgeFor(status: string): "neutral" | "success" | "warning" | "danger" {
  if (status === "succeeded") return "success";
  if (status === "failed") return "danger";
  if (status === "running") return "warning";
  return "neutral";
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
