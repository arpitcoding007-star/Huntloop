"use client";

import { useState, useTransition } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Field,
  FormMessage,
  Input,
  SectionLabel,
  type BadgeVariant,
} from "@huntloop/ui";
import { Check, FlaskConical, Undo2 } from "lucide-react";
import type { LearningSettings } from "@huntloop/db/experiments";
import type { ExperimentView } from "../../../../lib/data/experiments";
import { decideExperimentAction, saveLearningSettingsAction } from "./actions";

/**
 * Experiments: what Huntloop is testing, what the data says, and the ledger
 * of what was kept and what was reverted (0081).
 *
 * The screen answers three questions in order: what needs a decision now,
 * what is still collecting, and what has been learned. A verdict is shown
 * with both rates, both counts and the p-value, because "the data supports
 * it" is only worth acting on if a person can check what it rests on.
 */

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  pending: { label: "Waiting for activation", variant: "neutral" },
  running: { label: "Collecting", variant: "info" },
  supported: { label: "Supported", variant: "success" },
  harmful: { label: "Hurting results", variant: "danger" },
  inconclusive: { label: "Inconclusive", variant: "warning" },
  kept: { label: "Kept", variant: "success" },
  reverted: { label: "Reverted", variant: "neutral" },
  cancelled: { label: "Cancelled", variant: "neutral" },
};

const ARM_LABEL: Record<string, string> = {
  treatment: "With the change",
  control: "Held back",
  baseline: "Everyone else",
};

const SUBJECT_LABEL: Record<ExperimentView["subjectType"], string> = {
  scoring_rule: "Scoring rule",
  memory: "Writing note",
  habit: "Personal habit, pooled across everyone who has it",
};

const ORIGIN_LABEL: Record<ExperimentView["origin"], string> = {
  finding: "from an analysis",
  manual: "a person started this test",
  habit: "learned from edits",
};

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function ExperimentsPanel({
  org,
  experiments,
  settings,
  canAdmin,
}: {
  org: string;
  experiments: ExperimentView[];
  settings: LearningSettings;
  canAdmin: boolean;
}) {
  const awaiting = experiments.filter((e) => ["supported", "harmful", "inconclusive"].includes(e.status));
  const live = experiments.filter((e) => ["pending", "running"].includes(e.status));
  const decided = experiments.filter((e) => ["kept", "reverted"].includes(e.status));
  const kept = decided.filter((e) => e.status === "kept").length;
  const reverted = decided.filter((e) => e.status === "reverted").length;

  return (
    <section id="experiments" aria-labelledby="experiments-heading" className="space-y-section">
      <Card>
        <CardHeader
          title={<span id="experiments-heading">Experiments</span>}
          description={
            <>
              Every change you approve here is tested before it is trusted. It applies to most
              companies and is held back from a random {settings.holdoutPct}%, so its effect is
              measured rather than assumed. A change that makes results worse
              {settings.guardrails ? ", or raises bounces, unsubscribes or spam complaints," : ""} is
              {settings.autoRevert ? " switched off automatically" : " flagged for you to revert"}. You can
              also test a rule you wrote yourself from Settings → Scoring
              {settings.testHabits ? ", and the writing habits Huntloop learns from people’s edits are tested the same way" : ""}.
            </>
          }
        />
        <CardBody>
          <dl className="grid grid-cols-2 gap-3 text-caption sm:grid-cols-4">
            <Stat label="Need a decision" value={awaiting.length} />
            <Stat label="Collecting" value={live.length} />
            <Stat label="Kept" value={kept} />
            <Stat label="Reverted" value={reverted} />
          </dl>
        </CardBody>
      </Card>

      {experiments.length === 0 && (
        <Card>
          <CardBody>
            <EmptyState
              icon={FlaskConical}
              title="Nothing is being tested yet"
              description="When you approve a finding that changes scoring or writing, or test a rule from Settings → Scoring, it starts here as an experiment."
            />
          </CardBody>
        </Card>
      )}

      {awaiting.length > 0 && (
        <div className="space-y-3">
          <SectionLabel>Needs a decision</SectionLabel>
          {awaiting.map((e) => (
            <ExperimentCard key={e.id} org={org} experiment={e} canAdmin={canAdmin} />
          ))}
        </div>
      )}

      {live.length > 0 && (
        <div className="space-y-3">
          <SectionLabel>Collecting</SectionLabel>
          {live.map((e) => (
            <ExperimentCard key={e.id} org={org} experiment={e} canAdmin={canAdmin} />
          ))}
        </div>
      )}

      {decided.length > 0 && (
        <div className="space-y-3">
          <SectionLabel>What has been learned</SectionLabel>
          {decided.map((e) => (
            <ExperimentCard key={e.id} org={org} experiment={e} canAdmin={canAdmin} />
          ))}
        </div>
      )}

      {canAdmin && <SettingsCard org={org} settings={settings} />}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border px-3 py-2">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="text-title tabular-nums text-fg">{value}</dd>
    </div>
  );
}

function ExperimentCard({ org, experiment: e, canAdmin }: { org: string; experiment: ExperimentView; canAdmin: boolean }) {
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const status = STATUS[e.status] ?? STATUS.running!;
  const decide = (decision: "keep" | "revert") =>
    start(async () => {
      const res = await decideExperimentAction(org, { id: e.id, decision });
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });
  const canKeep = ["running", "supported", "inconclusive", "harmful"].includes(e.status);
  const canRevert = canKeep || e.status === "kept";
  const compared = e.design === "segment" ? "the held-back segment against everyone else" : "drafts with it against drafts without it";

  return (
    <Card>
      <CardBody className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-body font-medium text-fg">{e.name}</p>
            <p className="text-caption text-fg-muted">
              {SUBJECT_LABEL[e.subjectType]} · {ORIGIN_LABEL[e.origin]} · predicts {e.metricLabel}{" "}
              {e.direction === "up" ? "higher" : "lower"} · {e.holdoutPct}% held back
            </p>
          </div>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>

        <p className="text-caption text-fg">{e.hypothesis}</p>

        {e.result && e.result.arms.length > 0 && (
          <div className="space-y-2">
            <table className="w-full text-caption">
              <caption className="sr-only">Results by group</caption>
              <thead>
                <tr className="text-left text-fg-muted">
                  <th scope="col" className="py-1 font-normal">Group</th>
                  <th scope="col" className="py-1 text-right font-normal">Measured</th>
                  <th scope="col" className="py-1 text-right font-normal">Converted</th>
                  <th scope="col" className="py-1 text-right font-normal">Rate</th>
                  <th scope="col" className="py-1 text-right font-normal">Still maturing</th>
                </tr>
              </thead>
              <tbody>
                {e.result.arms.map((a) => (
                  <tr key={a.arm} className="border-t border-border">
                    <th scope="row" className="py-1 text-left font-normal text-fg">{ARM_LABEL[a.arm] ?? a.arm}</th>
                    <td className="py-1 text-right tabular-nums">{a.exposed}</td>
                    <td className="py-1 text-right tabular-nums">{a.converted}</td>
                    <td className="py-1 text-right tabular-nums">{a.exposed ? pct(a.converted / a.exposed) : "–"}</td>
                    <td className="py-1 text-right tabular-nums text-fg-muted">{a.pending}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-caption text-fg-muted">
              Compares {compared}. {e.result.reason}
              {e.result.verdict !== "collecting" && (
                <>
                  {" "}Difference {pct(e.result.difference)} (95% interval {pct(e.result.differenceLow)} to{" "}
                  {pct(e.result.differenceHigh)}).
                </>
              )}{" "}
              Day {e.result.daysRunning} of at most {e.maxDays}.
            </p>
            {e.result.guardrail && (
              <p
                className={
                  e.result.guardrail.breached
                    ? "rounded-md border border-danger-border bg-danger-surface px-3 py-2 text-caption text-fg"
                    : "text-caption text-fg-muted"
                }
              >
                Guardrail · {e.result.guardrail.reason}
              </p>
            )}
            {e.result.exceptions > 0 && (
              <p className="text-caption text-fg-muted">
                Paused for {e.result.exceptions === 1 ? "one person" : `${e.result.exceptions} people`} whose own drafts
                it clearly did not help. They were told; everyone else keeps it.
              </p>
            )}
          </div>
        )}
        {e.status === "pending" && (
          <p className="text-caption text-fg-muted">
            Starts when you activate the rule under Settings → Scoring.
          </p>
        )}
        {e.status === "running" && !e.result && (
          <p className="text-caption text-fg-muted">
            Live. The first measurement comes once the first companies have had a full observation window to respond.
          </p>
        )}
        {e.decisionNote && <p className="text-caption text-fg-muted">{e.decisionNote}</p>}
        {e.decidedAt && (
          <p className="text-caption text-fg-muted">
            {e.status === "kept" ? "Kept" : e.status === "reverted" ? "Reverted" : "Closed"}{" "}
            {e.decidedByEngine ? "automatically" : "by a person"} on {e.decidedAt.slice(0, 10)}.
          </p>
        )}

        {canAdmin && (canKeep || canRevert) && (
          <div className="flex flex-wrap gap-2">
            {canKeep && (
              <Button size="sm" variant={e.status === "supported" ? "primary" : "secondary"} icon={Check} disabled={pending} onClick={() => decide("keep")}>
                Keep for everyone
              </Button>
            )}
            {canRevert && (
              <Button size="sm" variant={e.status === "harmful" ? "primary" : "secondary"} icon={Undo2} disabled={pending} onClick={() => decide("revert")}>
                Revert
              </Button>
            )}
          </div>
        )}
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}

function SettingsCard({ org, settings }: { org: string; settings: LearningSettings }) {
  const [values, setValues] = useState({
    holdoutPct: settings.holdoutPct,
    minPerArm: settings.minPerArm,
    observationDays: settings.observationDays,
    maxDays: settings.maxDays,
    maxConcurrent: settings.maxConcurrent,
    autoRevert: settings.autoRevert,
    guardrails: settings.guardrails,
    testHabits: settings.testHabits,
    driftAlerts: settings.driftAlerts,
  });
  const toggle = (key: "autoRevert" | "guardrails" | "testHabits" | "driftAlerts", label: string) => (
    <label className="flex items-center gap-2 text-caption text-fg">
      <input type="checkbox" checked={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.checked })} />
      {label}
    </label>
  );
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const number = (key: keyof typeof values, label: string, hint: string, min: number, max: number) => (
    <Field label={label} hint={hint}>
      {(control) => (
        <Input
          {...control}
          type="number"
          min={min}
          max={max}
          value={String(values[key])}
          onChange={(event) => setValues({ ...values, [key]: Number(event.target.value) })}
        />
      )}
    </Field>
  );

  return (
    <Card>
      <CardHeader
        title="How changes are tested"
        description="Applies to experiments started from now on. A running experiment keeps the terms it started with."
      />
      <CardBody className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {number("holdoutPct", "Held back (%)", "Share of matching companies kept without the change. Higher learns faster and costs more.", 5, 50)}
          {number("minPerArm", "Minimum per group", "Measured companies each group needs before any verdict.", 5, 1000)}
          {number("observationDays", "Observation window (days)", "How long each company is followed for a reply.", 7, 180)}
          {number("maxDays", "Deadline (days)", "After this, a test with no clear answer is inconclusive.", 14, 365)}
          {number("maxConcurrent", "Tests at once", "More at once makes each result harder to attribute.", 1, 10)}
        </div>
        <div className="space-y-2">
          {toggle("autoRevert", "Switch a change off automatically when the data shows it hurts results")}
          {toggle("guardrails", "Treat a rise in bounces, unsubscribes or spam complaints as hurting results")}
          {toggle("testHabits", "Test the writing habits Huntloop learns from each person's edits")}
          {toggle("driftAlerts", "Check weekly whether scores still predict replies")}
        </div>
        <Button
          variant="secondary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await saveLearningSettingsAction(org, values);
              setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
            })
          }
        >
          {pending ? "Saving…" : "Save"}
        </Button>
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}
