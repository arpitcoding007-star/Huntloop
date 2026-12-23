"use client";

import { sentenceCase } from "../../../../lib/sentence-case";
import { DEFAULT_FRESH_DAYS, STEP_CHECKS, describeCondition, type StepCheck } from "@huntloop/db/step-condition";
import { MAX_VERSIONS, type MessageMode, type TemplateVersion } from "@huntloop/db/message-template";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmButton,
  EmptyState,
  Field,
  Figure,
  Figures,
  FormMessage,
  Input,
  List,
  QuotaBar,
  SectionLabel,
  Select,
  Textarea,
} from "@huntloop/ui";
import { Mail, Plus, Save, Send, Trash2, Unplug } from "lucide-react";
import type { ProviderId } from "@huntloop/jobs";
import type { Campaign, Mailbox, Outreach, Sequence, SequenceStep } from "../../../../lib/data/outreach";
import { BOUNCE_LINE, COMPLAINT_LINE, HEALTH_DAYS, type MailboxHealth } from "../../../../lib/outreach/mailbox-health";
import type { StepResult } from "../../../../lib/outreach/step-results";
import {
  createSequenceAction,
  deleteCampaignAction,
  deleteStepAction,
  disconnectMailboxAction,
  listEnrollmentsAction,
  saveCampaignAction,
  saveStepAction,
  setEnrollmentStatusAction,
  type CampaignInput,
  type EnrollmentRow,
} from "./actions";

/**
 * Outreach — master context §46.
 *
 * ── The autonomy ladder is the whole screen ──────────────────────────────
 *
 * Every other field on a campaign is a label. `autonomy_level` decides whether
 * messages leave without a human reading them, so it is rendered as six named
 * choices with what each one does written next to it — not as a 0–5 number
 * whose meaning lives in a spec nobody editing a campaign has open.
 *
 * A campaign is created at level 0 and status draft, by the action rather than
 * by this form, so the safe state is not something the UI is trusted to send.
 */

const AUTONOMY: { level: number; label: string; what: string }[] = [
  { level: 0, label: "Draft only", what: "Nothing sends. Messages are written and wait for you." },
  { level: 1, label: "Approve each", what: "Every message needs your approval before it goes." },
  { level: 2, label: "Approve the first", what: "You approve the opening message; follow-ups go on their own." },
  { level: 3, label: "Approve exceptions", what: "Sends on its own to verified addresses. A draft that fails its checks comes back to you with the reasons." },
  /* Levels 4 and 5 send exactly as level 3 does today (advance-enrollments.ts,
     send-message.ts): there is no after-the-fact notice and no adapting. Their
     descriptions said otherwise, which presented planned behaviour as built
     (exposure and documentation audit, 17 Dec 2026). What they should become
     is the owner's decision; until then they say what they do. */
  { level: 4, label: "Notify only", what: "Sends on its own, the same as Approve exceptions for now." },
  { level: 5, label: "Autonomous", what: "Sends on its own, the same as Approve exceptions for now." },
];

const STATUSES: CampaignInput["status"][] = ["draft", "active", "paused", "archived"];

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

export function OutreachManager({
  org,
  outreach,
  canWrite,
  providers,
  connectUnavailable,
  notice,
}: {
  org: string;
  outreach: Outreach;
  canWrite: boolean;
  /** Which providers this deployment can actually offer. Possibly none. */
  providers: ProviderId[];
  /** Why connecting is not possible, when it is not. Null when it is. */
  connectUnavailable: string | null;
  /** What the OAuth redirect came back saying, if this is that navigation. */
  notice: Result;
}) {
  const [creating, setCreating] = useState(false);
  /* Seeded from the URL, so the outcome of an OAuth round trip lands in the
     same place every other outcome on this screen does. */
  const [result, setResult] = useState<Result>(notice);

  /* The OAuth outcome is shown once. Leaving it in the URL made every refresh
     announce the connection again (§14.2), so it is removed after it is read. */
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (notice) router.replace(pathname, { scroll: false });
  }, [notice, router, pathname]);

  const { campaigns, mailboxes } = outreach;
  const live = campaigns.filter((c) => c.status === "active");

  return (
    <div className="space-y-section">
      {/* Stated at the top because it is the answer to "is anything emailing
          people right now?", and that should not require reading a list. */}
      <Figures>
        <Figure label="Campaigns" value={campaigns.length} />
        <Figure label="Active" value={live.length} />
        <Figure
          label="Sending without approval"
          value={live.filter((c) => c.autonomyLevel >= 3).length}
        />
      </Figures>

      <FormMessage result={result} />

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionLabel>Campaigns</SectionLabel>
          {canWrite && !creating && (
            <Button size="sm" variant="secondary" icon={Plus} onClick={() => setCreating(true)}>
              New campaign
            </Button>
          )}
        </div>

        {creating && (
          <div className="mt-head">
            <CampaignForm
              org={org}
              campaign={null}
              canWrite={canWrite}
              onDone={() => setCreating(false)}
              onResult={setResult}
            />
          </div>
        )}

        <div className="mt-head space-y-stack">
          {campaigns.length === 0 && !creating ? (
            <Card>
              <CardBody>
                <EmptyState
                  preview="steps"
                  icon={Send}
                  title="No campaigns yet"
                  description="A campaign is a sequence plus the opportunities enrolled in it. New ones start as a draft at autonomy 0, so nothing sends until you say so."
                />
              </CardBody>
            </Card>
          ) : (
            campaigns.map((c) => (
              <CampaignCard
                key={c.id}
                org={org}
                campaign={c}
                canWrite={canWrite}
                onResult={setResult}
              />
            ))
          )}
        </div>
      </section>

      <section>
        <SectionLabel>Mailboxes</SectionLabel>
        <Card className="mt-head">
          <CardHeader
            title="Where mail goes out from"
            description="A campaign cannot send without one."
            actions={
              /* One control per provider this deployment can actually offer,
                 rather than one "Connect a mailbox" that then asks which. The
                 choice is between two names the user already recognises, and
                 putting them in the button skips a dialog that would only ever
                 have those two options in it.

                 A plain link, not a form: the flow is a redirect to somebody
                 else's consent screen, and there is nothing to submit. */
              <ConnectControls
                org={org}
                providers={providers}
                unavailable={connectUnavailable}
                canWrite={canWrite}
              />
            }
          />
          <CardBody>
            {mailboxes.length === 0 ? (
              <p className="text-ui text-fg-muted">
                No mailbox is connected, so nothing can send yet. Campaigns can
                still be written and reviewed.
              </p>
            ) : (
              <ul className="space-y-3">
                {mailboxes.map((m) => (
                  <MailboxRow key={m.id} org={org} mailbox={m} canWrite={canWrite} onResult={setResult} />
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </section>
    </div>
  );
}


/**
 * Connect a mailbox — one button per provider this deployment can offer.
 *
 * The `pending` variant carries the reason rather than a generic "unavailable",
 * because the three reasons have three different fixes and only one of them is
 * something the person reading it can do. Saying which is missing is the
 * difference between "this is broken" and "an environment variable is unset".
 */
function ConnectControls({
  org,
  providers,
  unavailable,
  canWrite,
}: {
  org: string;
  providers: ProviderId[];
  unavailable: string | null;
  canWrite: boolean;
}) {
  if (!canWrite) return null;

  if (unavailable || providers.length === 0) {
    return (
      <Button
        size="sm"
        variant="secondary"
        icon={Mail}
        pending={unavailable ?? "Connecting a mailbox isn't switched on yet."}
      >
        Connect a mailbox
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {providers.map((provider) => (
        <Button
          key={provider}
          size="sm"
          variant="secondary"
          icon={Mail}
          href={`/api/mailboxes/${provider}/start?org=${encodeURIComponent(org)}`}
        >
          Connect {provider === "gmail" ? "Gmail" : "Outlook"}
        </Button>
      ))}
    </div>
  );
}

function MailboxRow({
  org,
  mailbox,
  canWrite,
  onResult,
}: {
  org: string;
  mailbox: Mailbox;
  canWrite: boolean;
  onResult: (r: Result) => void;
}) {
  const [pending, start] = useTransition();
  return (
    <li className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui font-medium text-fg">{mailbox.email}</span>
        <Badge variant="neutral">{mailbox.provider}</Badge>
        <Badge variant={mailbox.status === "connected" ? "success" : "warning"}>
          {sentenceCase(mailbox.status)}
        </Badge>
        {mailbox.warmupStage && <Badge variant="neutral">warm-up: {mailbox.warmupStage}</Badge>}
        {canWrite && !mailbox.id.startsWith("demo") && (
          <ConfirmButton
            className="ml-auto"
            size="sm"
            icon={Unplug}
            label={`Disconnect ${mailbox.email}`}
            confirmLabel="Disconnect"
            pending={pending}
            onConfirm={() =>
              start(async () => {
                const res = await disconnectMailboxAction(org, mailbox.id);
                onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
              })
            }
          />
        )}
      </div>
      <QuotaBar
        label="Sent today"
        used={mailbox.sentToday}
        limit={mailbox.dailyLimit}
      />
      <MailboxHealthLine h={mailbox.health} />
    </li>
  );
}

function CampaignCard({
  org,
  campaign,
  canWrite,
  onResult,
}: {
  org: string;
  campaign: Campaign;
  canWrite: boolean;
  onResult: (r: Result) => void;
}) {
  const [editing, setEditing] = useState(false);
  const autonomy = AUTONOMY[campaign.autonomyLevel] ?? AUTONOMY[0];

  if (editing) {
    return (
      <CampaignForm
        org={org}
        campaign={campaign}
        canWrite={canWrite}
        onDone={() => setEditing(false)}
        onResult={onResult}
      />
    );
  }

  return (
    <Card>
      <CardHeader
        title={campaign.name}
        description={`${autonomy.label} – ${autonomy.what}`}
        actions={
          canWrite ? (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ) : null
        }
      />
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={campaign.status === "active" ? "success" : "neutral"}>
            {sentenceCase(campaign.status)}
          </Badge>
          <Badge variant={campaign.autonomyLevel >= 3 ? "warning" : "neutral"}>
            autonomy {campaign.autonomyLevel}
          </Badge>
          <span className="text-caption text-fg-muted">
            {campaign.enrollmentCount === 0
              ? "Nobody enrolled"
              : `${campaign.enrollmentCount} enrolled`}
          </span>
        </div>

        {campaign.enrollmentCount > 0 && !campaign.id.startsWith("demo") && (
          <EnrollmentList org={org} campaignId={campaign.id} canWrite={canWrite} onResult={onResult} />
        )}

        <SequenceList
          org={org}
          campaign={campaign}
          canWrite={canWrite}
          onResult={onResult}
        />
      </CardBody>
    </Card>
  );
}

function SequenceList({
  org,
  campaign,
  canWrite,
  onResult,
}: {
  org: string;
  campaign: Campaign;
  canWrite: boolean;
  onResult: (r: Result) => void;
}) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();

  return (
    <div className="space-y-4">
      {campaign.sequences.length === 0 ? (
        <p className="text-ui text-fg-muted">
          No sequence yet. A campaign with no sequence has nothing to send.
        </p>
      ) : (
        campaign.sequences.map((s) => (
          <SequenceEditor
            key={s.id}
            org={org}
            sequence={s}
            canWrite={canWrite}
            onResult={onResult}
          />
        ))
      )}

      {canWrite && (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Add a sequence" className="min-w-0 flex-1 basis-40">
            {(a) => (
              <Input
                {...a}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={pending}
                placeholder="First touch"
              />
            )}
          </Field>
          <Button
            variant="secondary"
            size="lg"
            icon={Plus}
            disabled={pending || !name.trim()}
            pending={!name.trim() ? "Give the sequence a name first." : undefined}
            onClick={() =>
              start(async () => {
                const res = await createSequenceAction(org, campaign.id, name);
                onResult(
                  res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
                );
                if (res.ok) setName("");
              })
            }
          >
            Add
          </Button>
        </div>
      )}
    </div>
  );
}

function SequenceEditor({
  org,
  sequence,
  canWrite,
  onResult,
}: {
  org: string;
  sequence: Sequence;
  canWrite: boolean;
  onResult: (r: Result) => void;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <div className="rounded-md bg-well p-compact">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ui font-medium text-fg">
          {sequence.name}{" "}
          <span className="font-normal text-fg-muted">v{sequence.version}</span>
        </span>
        {canWrite && !adding && (
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => setAdding(true)}>
            Add step
          </Button>
        )}
      </div>

      <ol className="mt-3 space-y-3">
        {sequence.steps.map((step) => (
          <li key={step.id}>
            <StepEditor
              org={org}
              sequenceId={sequence.id}
              step={step}
              canWrite={canWrite}
              onResult={onResult}
            />
          </li>
        ))}
      </ol>

      {adding && (
        <div className="mt-3">
          <StepEditor
            org={org}
            sequenceId={sequence.id}
            step={null}
            nextPosition={sequence.steps.length}
            canWrite={canWrite}
            onResult={onResult}
            onDone={() => setAdding(false)}
          />
        </div>
      )}

      {sequence.steps.length === 0 && !adding && (
        <p className="mt-2 text-caption text-fg-muted">No steps yet.</p>
      )}
    </div>
  );
}

/**
 * What this step's sends led to (ML-16). Counts always; a rate only from ten
 * sends, with its interval, because a rate on three sends is a guess wearing a
 * percent sign. The attribution rule is in `lib/outreach/step-results.ts`.
 */
/**
 * What the last thirty days of this mailbox's sends led to (ML-11), against
 * Gmail's and Yahoo's 0.3% spam line and the 2% bounce convention. The rules
 * and their sources are in `lib/outreach/mailbox-health.ts`.
 */
function MailboxHealthLine({ h }: { h: MailboxHealth | null }) {
  if (!h)
    return (
      <p className="text-caption text-fg-muted" data-testid="mailbox-health">
        Nothing sent in the last {HEALTH_DAYS} days.
      </p>
    );
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const parts =
    h.verdict === "too_few"
      ? [`${h.sent} sent`, `${h.bounced} bounced`, `${h.optedOut} opted out`, `${h.negative} negative`]
      : [
          `${h.sent} sent`,
          `${pct(h.bounceRate!)} bounced`,
          `${pct(h.optOutRate!)} opted out`,
          `${pct(h.negativeRate!)} negative replies`,
          ...(h.complaintRate !== null ? [`${pct(h.complaintRate)} reported as spam`] : []),
        ];
  const verdict = {
    too_few: { variant: "neutral", label: "Too few sends to judge" },
    ok: { variant: "success", label: "Within limits" },
    watch: { variant: "warning", label: `Bounces at ${Math.round(BOUNCE_LINE * 100)}% or more` },
    over: { variant: "danger", label: `Over the ${COMPLAINT_LINE * 100}% spam line` },
  }[h.verdict] as { variant: "neutral" | "success" | "warning" | "danger"; label: string };
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-muted" data-testid="mailbox-health">
      <span>
        Last {HEALTH_DAYS} days: {parts.join(" · ")}
      </span>
      <Badge variant={verdict.variant}>{verdict.label}</Badge>
    </p>
  );
}

function StepResultsLine({ r }: { r: StepResult }) {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const parts = [
    `${r.sent} sent`,
    `${r.replied} replied`,
    `${r.positive} positive`,
    `${r.meetings} ${r.meetings === 1 ? "meeting" : "meetings"}`,
    ...(r.unsubscribed ? [`${r.unsubscribed} opted out`] : []),
  ];
  return (
    <p className="w-full pl-7 text-caption text-fg-muted" data-testid="step-results">
      {parts.join(" · ")}
      {" · "}
      {r.replyRate !== null && r.interval
        ? `reply rate ${pct(r.replyRate)} (95%: ${pct(r.interval[0])}–${pct(r.interval[1])})`
        : "too few sends for a rate"}
    </p>
  );
}

function StepEditor({
  org,
  sequenceId,
  step,
  nextPosition = 0,
  canWrite,
  onResult,
  onDone,
}: {
  org: string;
  sequenceId: string;
  step: SequenceStep | null;
  nextPosition?: number;
  canWrite: boolean;
  onResult: (r: Result) => void;
  onDone?: () => void;
}) {
  /* A condition step with no check (saved before 21 Dec 2026) has only ever
     waited, so the editor shows it as the wait it is. */
  const [kind, setKind] = useState<SequenceStep["kind"]>(
    step?.kind === "condition" && !step.condition ? "wait" : step?.kind ?? "email",
  );
  const [check, setCheck] = useState<StepCheck>(step?.condition?.check ?? "fresh_evidence");
  const [withinDays, setWithinDays] = useState(
    String(step?.condition?.check === "fresh_evidence" ? step.condition.withinDays : DEFAULT_FRESH_DAYS),
  );
  const [delayHours, setDelayHours] = useState(String(step?.delayHours ?? 0));
  const [subject, setSubject] = useState(step?.subject ?? "");
  const [body, setBody] = useState(step?.body ?? "");
  const [mode, setMode] = useState<MessageMode>(step?.mode ?? "ai");
  const [versions, setVersions] = useState<TemplateVersion[]>(step?.versions ?? []);
  const [open, setOpen] = useState(step === null);
  const [pending, start] = useTransition();

  const position = step?.position ?? nextPosition;

  if (!open && step) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {/* A fixed-width number column, so badges, titles and the results line
            below share one grid however many steps there are. */}
        <span className="w-5 shrink-0 font-mono text-caption text-fg-muted tabular-nums">{position + 1}</span>
        <Badge variant="neutral">{step.kind === "condition" && !step.condition ? "wait" : step.kind}</Badge>
        {/* Both kinds take the free width, so Edit sits at the row's end on
            every step rather than beside the shorter "wait" text. */}
        {step.kind === "condition" && step.condition ? (
          <span className="min-w-0 flex-1 text-ui text-fg-secondary">
            {describeCondition(step.condition)}, otherwise stop; then wait {step.delayHours} hours
          </span>
        ) : step.kind === "wait" || step.kind === "condition" ? (
          <span className="min-w-0 flex-1 text-ui text-fg-secondary">
            wait {step.delayHours} hours
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-ui text-fg-secondary">
            {step.subject || "No subject"}
          </span>
        )}
        {step.kind === "email" && (
          <span className="text-caption text-fg-muted">
            {step.mode === "ai" ? "AI writes each one" : step.versions.length ? `Your words, ${step.versions.length + 1} versions` : "Your words"}
          </span>
        )}
        {canWrite && (
          <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
            Edit
          </Button>
        )}
        {step.kind === "email" && step.results && <StepResultsLine r={step.results} />}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-md border border-line-subtle bg-canvas px-3 py-3">
      <div className="grid gap-3 @2xl:grid-cols-3">
        <Field label="Step">
          {(a) => (
            <Select
              {...a}
              value={kind}
              onChange={(e) => setKind(e.target.value as SequenceStep["kind"])}
              disabled={!canWrite || pending}
            >
              <option value="email">Email</option>
              <option value="wait">Wait</option>
              <option value="condition">Condition</option>
            </Select>
          )}
        </Field>

        <Field label="Position">
          {(a) => (
            <Input {...a} value={String(position + 1)} disabled readOnly />
          )}
        </Field>

        <Field label="Delay (hours)">
          {(a) => (
            <Input
              {...a}
              type="number"
              min={0}
              value={delayHours}
              onChange={(e) => setDelayHours(e.target.value)}
              disabled={!canWrite || pending}
            />
          )}
        </Field>
      </div>

      {kind === "condition" && (
        <div className="grid gap-3 @2xl:grid-cols-3">
          <Field
            label="Continue only if"
            className="@2xl:col-span-2"
            hint="Checked when a contact reaches this step. If it does not hold, their sequence stops here and the reason is shown on the enrollment. If it holds, the next step follows after the delay above."
          >
            {(a) => (
              <Select {...a} value={check} onChange={(e) => setCheck(e.target.value as StepCheck)} disabled={!canWrite || pending}>
                {STEP_CHECKS.map((c) => (
                  <option key={c.check} value={c.check}>
                    {c.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {check === "fresh_evidence" && (
            <Field label="Within (days)">
              {(a) => (
                <Input
                  {...a}
                  type="number"
                  min={1}
                  max={365}
                  value={withinDays}
                  onChange={(e) => setWithinDays(e.target.value)}
                  disabled={!canWrite || pending}
                />
              )}
            </Field>
          )}
        </div>
      )}

      {/* Only an email step has anything to write. A wait step with a subject
          box would invite filling it in and then silently discard it. */}
      {kind === "email" && (
        <>
          <Field
            label="Who writes it"
            hint={
              mode === "template"
                ? "Everyone gets your words, with their details filled in. No AI, so it costs nothing to write."
                : "AI writes a different message for each company from what Huntloop found. One AI run per message."
            }
          >
            {(a) => (
              <Select {...a} value={mode} onChange={(e) => setMode(e.target.value as MessageMode)} disabled={!canWrite || pending}>
                <option value="template">I do: one message for everyone</option>
                <option value="ai">AI: a message for each company</option>
              </Select>
            )}
          </Field>
          <Field label="Subject">
            {(a) => (
              <Input
                {...a}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                disabled={!canWrite || pending}
              />
            )}
          </Field>
          <Field
            label="Body"
            hint={
              mode === "template"
                ? "Fill in with {{first_name}}, {{company}}, {{title}}, {{industry}}, {{region}} or {{country}}. Add words for when one is missing: {{industry|your market}}."
                : "A starting point for the AI. Every claim it adds has to name its evidence."
            }
          >
            {(a) => (
              <Textarea
                {...a}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={!canWrite || pending}
                rows={4}
              />
            )}
          </Field>
          {mode === "template" && <StepVersions versions={versions} onChange={setVersions} disabled={!canWrite || pending} />}
        </>
      )}

      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            icon={Save}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveStepAction(org, {
                  id: step?.id && !step.id.startsWith("demo-") ? step.id : undefined,
                  sequenceId,
                  position,
                  kind,
                  delayHours: Number(delayHours) || 0,
                  condition:
                    kind === "condition"
                      ? { check, withinDays: check === "fresh_evidence" ? Math.min(365, Math.max(1, Number(withinDays) || DEFAULT_FRESH_DAYS)) : undefined }
                      : undefined,
                  subject,
                  body,
                  mode,
                  versions: mode === "template" ? versions : [],
                });
                onResult(
                  res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
                );
                if (res.ok) {
                  setOpen(false);
                  onDone?.();
                }
              })
            }
          >
            {pending ? "Saving…" : "Save step"}
          </Button>

          {step && (
            <ConfirmButton
              icon={Trash2}
              label="Remove this step"
              confirmLabel="Remove it"
              pending={pending}
              onConfirm={() =>
                start(async () => {
                  const res = await deleteStepAction(org, step.id);
                  onResult(
                    res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
                  );
                })
              }
            />
          )}

          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setOpen(false);
              onDone?.();
            }}
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

/** The same message in another industry's words. First match wins; everyone else gets the message above. */
function StepVersions({
  versions,
  onChange,
  disabled,
}: {
  versions: TemplateVersion[];
  onChange: (next: TemplateVersion[]) => void;
  disabled: boolean;
}) {
  const set = (i: number, patch: Partial<TemplateVersion>) => onChange(versions.map((v, n) => (n === i ? { ...v, ...patch } : v)));
  return (
    <div className="space-y-4">
      {versions.map((v, i) => (
        <fieldset key={i} className="space-y-3" disabled={disabled}>
          <legend className="text-ui font-medium text-fg">Version {i + 2}</legend>
          <Field label="For companies in" hint="Words from their industry or description, separated by commas.">
            {(a) => <Input {...a} value={v.industry} maxLength={200} placeholder="restaurants, catering" onChange={(e) => set(i, { industry: e.target.value })} />}
          </Field>
          <Field label="Subject" hint="Leave empty to use the one above.">
            {(a) => <Input {...a} value={v.subject} onChange={(e) => set(i, { subject: e.target.value })} />}
          </Field>
          <Field label="Body">{(a) => <Textarea {...a} rows={4} value={v.body} onChange={(e) => set(i, { body: e.target.value })} />}</Field>
          <Button size="sm" variant="ghost" onClick={() => onChange(versions.filter((_, n) => n !== i))}>
            Remove this version
          </Button>
        </fieldset>
      ))}
      {versions.length < MAX_VERSIONS && (
        <Button size="sm" variant="secondary" disabled={disabled} onClick={() => onChange([...versions, { industry: "", subject: "", body: "" }])}>
          Add a version for an industry
        </Button>
      )}
    </div>
  );
}

function CampaignForm({
  org,
  campaign,
  canWrite,
  onDone,
  onResult,
}: {
  org: string;
  campaign: Campaign | null;
  canWrite: boolean;
  onDone: () => void;
  onResult: (r: Result) => void;
}) {
  const [name, setName] = useState(campaign?.name ?? "");
  const [autonomyLevel, setAutonomyLevel] = useState(campaign?.autonomyLevel ?? 0);
  const [status, setStatus] = useState<CampaignInput["status"]>(
    (campaign?.status as CampaignInput["status"]) ?? "draft",
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const chosen = AUTONOMY[autonomyLevel] ?? AUTONOMY[0];

  return (
    <Card>
      <CardHeader
        title={campaign ? `Edit ${campaign.name}` : "New campaign"}
        description={
          campaign
            ? "Changing the autonomy level changes whether messages leave without you."
            : "Created as a draft at autonomy 0. Nothing sends until you change both."
        }
        actions={
          campaign && canWrite ? (
            <ConfirmButton
              icon={Trash2}
              label={`Archive ${campaign.name}`}
              confirmLabel="Archive it"
              pending={pending}
              onConfirm={() =>
                start(async () => {
                  const res = await deleteCampaignAction(org, campaign.id);
                  onResult(
                    res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
                  );
                  if (res.ok) onDone();
                })
              }
            />
          ) : null
        }
      />
      <CardBody className="space-y-4">
        <Field label="Name" required error={fieldErrors.name}>
          {(a) => (
            <Input
              {...a}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canWrite || pending}
              placeholder="Agent infrastructure: Q3"
            />
          )}
        </Field>

        {campaign && (
          <>
            <Field
              label="Autonomy"
              hint={chosen.what}
              error={fieldErrors.autonomyLevel}
            >
              {(a) => (
                <Select
                  {...a}
                  value={String(autonomyLevel)}
                  onChange={(e) => setAutonomyLevel(Number(e.target.value))}
                  disabled={!canWrite || pending}
                >
                  {AUTONOMY.map((l) => (
                    <option key={l.level} value={l.level}>
                      {l.level} – {l.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Status" error={fieldErrors.status}>
              {(a) => (
                <Select
                  {...a}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CampaignInput["status"])}
                  disabled={!canWrite || pending}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {sentenceCase(s)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </>
        )}

        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              icon={Save}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setFieldErrors({});
                  const res = await saveCampaignAction(org, {
                    id: campaign?.id && !campaign.id.startsWith("demo-") ? campaign.id : undefined,
                    name,
                    icpId: "",
                    productId: "",
                    autonomyLevel,
                    status,
                  });
                  onResult(
                    res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
                  );
                  if (res.ok) onDone();
                  else setFieldErrors(res.fieldErrors ?? {});
                })
              }
            >
              {pending ? "Saving…" : campaign ? "Save campaign" : "Create campaign"}
            </Button>
            <Button variant="ghost" onClick={onDone} disabled={pending}>
              Cancel
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

const ENROLLMENT_TONE: Record<string, "success" | "warning" | "neutral" | "danger"> = {
  active: "success",
  parked: "warning",
  paused: "neutral",
  stopped: "neutral",
  completed: "neutral",
};

/**
 * Who is in a campaign, opened on demand (§14.2). Parked enrollments say why —
 * the engine parks one when it needs a person (a rejected draft, no address,
 * no mailbox) — and can be resumed or stopped from here.
 */
function EnrollmentList({
  org,
  campaignId,
  canWrite,
  onResult,
}: {
  org: string;
  campaignId: string;
  canWrite: boolean;
  onResult: (r: Result) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<EnrollmentRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const load = () =>
    start(async () => {
      const res = await listEnrollmentsAction(org, campaignId);
      if (res.ok) {
        setRows(res.data);
        setError(null);
      } else setError(res.error);
    });

  const parked = rows?.filter((r) => r.status === "parked").length ?? 0;

  return (
    <div>
      <Button
        size="sm"
        variant="ghost"
        className="hl-flush-start"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          if (!rows) load();
        }}
      >
        {open ? "Hide who's enrolled" : "Show who's enrolled"}
      </Button>
      {open && (
        <div className="mt-2 rounded-md border border-line-subtle">
          {error && <p className="px-3 py-2 text-ui text-danger">{error}</p>}
          {!rows && !error && <p className="px-3 py-2 text-ui text-fg-muted">Loading…</p>}
          {rows && (
            <>
              {parked > 0 && (
                <p className="border-b border-line-subtle bg-warning-surface px-3 py-2 text-caption text-warning-text">
                  {parked} waiting for a person. Each says why.
                </p>
              )}
              <List>
                {rows.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <Link
                      href={`/${org}/opportunities/${r.opportunityId}`}
                      className="hl-focusable min-w-0 flex-1 basis-56 rounded-sm text-ui text-fg hover:underline"
                    >
                      {r.company}
                    </Link>
                    <Badge variant={ENROLLMENT_TONE[r.status] ?? "neutral"}>{sentenceCase(r.status)}</Badge>
                    <span className="text-caption text-fg-muted">step {r.currentStep + 1}</span>
                    {canWrite && (r.status === "parked" || r.status === "paused") && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const res = await setEnrollmentStatusAction(org, r.id, "active");
                            onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                            if (res.ok) load();
                          })
                        }
                      >
                        Resume
                      </Button>
                    )}
                    {canWrite && ["active", "parked", "paused"].includes(r.status) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const res = await setEnrollmentStatusAction(org, r.id, "stopped");
                            onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                            if (res.ok) load();
                          })
                        }
                      >
                        Stop
                      </Button>
                    )}
                    {r.parkedReason && (
                      <p className="w-full text-caption text-fg-muted">{r.parkedReason}</p>
                    )}
                  </li>
                ))}
              </List>
            </>
          )}
        </div>
      )}
    </div>
  );
}
