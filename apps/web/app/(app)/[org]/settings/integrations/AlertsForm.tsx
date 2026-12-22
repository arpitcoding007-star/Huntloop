"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, CardHeader, ConfirmButton, Field, FormMessage, Input, Note, StatusDot } from "@huntloop/ui";
import { Copy, Trash2 } from "lucide-react";
import type { AlertTarget } from "../../../../../lib/data/integrations";
import { removeAlertTargetAction, saveAlertTargetAction, testAlertTargetAction, updateAlertTargetAction } from "./alert-actions";

type Kind = "webhook" | "slack";
type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const EVENTS: { id: string; label: string }[] = [
  { id: "opportunity.hot", label: "An opportunity turns hot" },
  { id: "digest.daily", label: "A daily summary of new hot and warm opportunities" },
];

const COPY: Record<Kind, { title: string; description: string; label: string; hint: string; placeholder: string }> = {
  slack: {
    title: "Slack",
    description: "Posts to one channel through a Slack incoming webhook. Names the company and why it matters, never a person.",
    label: "Incoming webhook address",
    hint: "In Slack: Apps → Incoming Webhooks → Add to a channel, then copy the address.",
    placeholder: "https://hooks.slack.com/services/…",
  },
  webhook: {
    title: "Webhook",
    description: "Sends signed JSON to an address of yours, for Zapier, Make or your own service. Each request carries an x-huntloop-signature header.",
    label: "Webhook address",
    hint: "https only, and reachable from the internet.",
    placeholder: "https://example.com/huntloop",
  },
};

/**
 * Alerts that leave Huntloop (0108): one Slack channel and one webhook.
 * Members-only projects and Exchange opportunities are never sent.
 */
export function AlertsForm({ org, targets, canAdmin }: { org: string; targets: AlertTarget[]; canAdmin: boolean }) {
  return (
    <div className="space-y-stack">
      {(["slack", "webhook"] as const).map((kind) => (
        <AlertCard key={kind} org={org} kind={kind} target={targets.find((t) => t.kind === kind) ?? null} canAdmin={canAdmin} />
      ))}
    </div>
  );
}

function AlertCard({ org, kind, target, canAdmin }: { org: string; kind: Kind; target: AlertTarget | null; canAdmin: boolean }) {
  const copy = COPY[kind];
  const [address, setAddress] = useState("");
  const [events, setEvents] = useState<Set<string>>(new Set(target?.events ?? ["opportunity.hot"]));
  const [editing, setEditing] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setResult(null);
      setFieldErrors({});
      const res = await saveAlertTargetAction(org, kind, address, [...events]);
      if (res.ok) {
        setResult({ ok: true, message: res.message });
        setAddress("");
        setEditing(false);
        setSecret(res.data?.secret ?? null);
      } else {
        setResult({ ok: false, error: res.error });
        setFieldErrors(res.fieldErrors ?? {});
      }
    });

  const update = (change: { events?: string[]; enabled?: boolean }) =>
    start(async () => {
      setResult(null);
      const res = await updateAlertTargetAction(org, kind, change);
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });

  const test = () =>
    start(async () => {
      setResult(null);
      const res = await testAlertTargetAction(org, kind);
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });

  const remove = () =>
    start(async () => {
      setResult(null);
      setSecret(null);
      const res = await removeAlertTargetAction(org, kind);
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });

  const toggle = (id: string, on: boolean) => {
    const next = new Set(events);
    if (on) next.add(id);
    else next.delete(id);
    setEvents(next);
    if (target && !editing && next.size > 0) update({ events: [...next] });
  };

  const showForm = canAdmin && (!target || editing);

  return (
    <Card>
      <CardHeader
        title={copy.title}
        description={copy.description}
        actions={
          canAdmin && target ? (
            <ConfirmButton icon={Trash2} label={`Remove ${copy.title}`} confirmLabel="Remove it" pending={pending} onConfirm={remove} />
          ) : null
        }
      />
      <CardBody className="space-y-5">
        {!canAdmin && <Note>Only an owner or an admin can set up alerts, because the address reaches outside this workspace.</Note>}

        {target && (
          <div className="space-y-2 text-ui text-fg-secondary">
            <StatusDot
              variant={target.isEnabled ? "success" : "neutral"}
              label={target.isEnabled ? `On, posting to ${target.host}` : `Off. Saved address at ${target.host}`}
            />
            <p>
              {target.lastDeliveredAt
                ? `Last delivered ${new Date(target.lastDeliveredAt).toLocaleString()}.`
                : "Nothing sent yet."}
            </p>
            {target.disabledReason && <p className="text-danger-text">{target.disabledReason}</p>}
            {target.lastError && !target.disabledReason && <p className="text-danger-text">Last attempt failed: {target.lastError}</p>}
          </div>
        )}

        {secret && (
          <div className="space-y-2">
            <p className="text-ui text-fg">Signing secret, shown once</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 break-all rounded-sm bg-canvas px-2 py-1 text-caption text-fg">{secret}</code>
              <Button size="sm" variant="secondary" icon={Copy} onClick={() => void navigator.clipboard?.writeText(secret)}>
                Copy
              </Button>
            </div>
          </div>
        )}

        <fieldset className="space-y-2" disabled={!canAdmin || pending}>
          <legend className="text-ui font-medium text-fg">Tell it when</legend>
          {EVENTS.map((e) => (
            <label key={e.id} htmlFor={`${kind}-${e.id}`} className="flex items-center gap-2 text-ui text-fg">
              <input id={`${kind}-${e.id}`} type="checkbox" checked={events.has(e.id)} onChange={(ev) => toggle(e.id, ev.target.checked)} />
              {e.label}
            </label>
          ))}
          {fieldErrors.events && <p className="text-caption text-danger-text">{fieldErrors.events}</p>}
        </fieldset>

        {showForm && (
          <Field label={copy.label} hint={copy.hint} error={fieldErrors.address}>
            {(a) => (
              <Input
                {...a}
                type="password"
                autoComplete="off"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={pending}
                placeholder={copy.placeholder}
              />
            )}
          </Field>
        )}

        <FormMessage result={result} />

        {canAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            {showForm ? (
              <>
                <Button variant="primary" onClick={save} disabled={pending || !address.trim() || events.size === 0}>
                  {pending ? "Saving…" : target ? "Save new address" : `Save ${copy.title}`}
                </Button>
                {target && (
                  <Button variant="ghost" onClick={() => setEditing(false)} disabled={pending}>
                    Cancel
                  </Button>
                )}
              </>
            ) : (
              target && (
                <>
                  <Button variant="secondary" onClick={test} disabled={pending}>
                    Send a test
                  </Button>
                  <Button variant="ghost" onClick={() => update({ enabled: !target.isEnabled })} disabled={pending}>
                    {target.isEnabled ? "Switch off" : "Switch on"}
                  </Button>
                  <Button variant="ghost" onClick={() => setEditing(true)} disabled={pending}>
                    {kind === "webhook" ? "Change address and secret" : "Change address"}
                  </Button>
                </>
              )
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
