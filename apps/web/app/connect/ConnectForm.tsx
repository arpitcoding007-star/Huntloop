"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, Field, FormMessage, Note, Select } from "@huntloop/ui";
import type { ConnectableWorkspace } from "../../lib/data/agents";
import { approveAssistantAction } from "./actions";

/**
 * The decision. Reading is what connecting means; saving drafts and notes is
 * a separate choice, offered only where the assistant asked, the workspace
 * allows it and the person's role can.
 */
export function ConnectForm({
  params,
  assistant,
  returnsTo,
  asksToWrite,
  workspaces,
  declineUrl,
}: {
  params: Record<string, string>;
  assistant: string;
  returnsTo: string;
  asksToWrite: boolean;
  workspaces: ConnectableWorkspace[];
  declineUrl: string;
}) {
  const allowed = workspaces.filter((w) => w.enabled);
  const [slug, setSlug] = useState(allowed[0]?.slug ?? "");
  const [writes, setWrites] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState(false);
  const [pending, start] = useTransition();
  const workspace = allowed.find((w) => w.slug === slug);

  if (!workspace) {
    const admin = workspaces.find((w) => w.isAdmin);
    return (
      <div className="space-y-4">
        <p className="text-ui text-fg-secondary">
          {workspaces.length === 0
            ? "You do not have a workspace yet."
            : "Assistants are switched off in your workspace. An owner or admin can turn them on under Settings, Connected assistants, and then you can start again from your assistant."}
        </p>
        {admin && (
          <Link href={`/${admin.slug}/settings/assistants`} className="hl-focusable rounded-sm text-ui text-brand-text underline underline-offset-2">
            Open Connected assistants in {admin.name}
          </Link>
        )}
      </div>
    );
  }

  if (sentTo) {
    return <Note tone="success">Connected. You can go back to {assistant} and close this page.</Note>;
  }

  return (
    <div className="space-y-5">
      <Note tone="warning">
        Only continue if you started this yourself. The assistant chose its own name, and your answer goes to{" "}
        <span className="font-medium break-all text-fg">{returnsTo}</span>.
      </Note>

      {allowed.length > 1 ? (
        <Field label="Workspace">
          {(a) => (
            <Select {...a} value={slug} disabled={pending} onChange={(e) => setSlug(e.target.value)}>
              {allowed.map((w) => (
                <option key={w.slug} value={w.slug}>
                  {w.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : (
        <p className="text-ui text-fg">
          Workspace: <span className="font-medium">{workspace.name}</span>
        </p>
      )}

      <div className="space-y-2 text-ui text-fg">
        <p>It will be able to read what you can: opportunities, companies, the evidence behind them, and what needs attention. What it reads goes to the company that runs it.</p>
        <p>It never sends or approves a message, sees an email address or phone number, spends, deletes, or changes a setting.</p>
      </div>

      {asksToWrite && workspace.canWrite && (
        <label className="flex items-start gap-2.5 text-ui text-fg">
          <input type="checkbox" checked={writes} disabled={pending} onChange={(e) => setWrites(e.target.checked)} />
          <span>
            Let it also save drafts, notes and next steps
            <span className="mt-0.5 block text-caption text-fg-muted">A draft waits in your inbox until a person approves it.</span>
          </span>
        </label>
      )}

      <FormMessage result={error ? { ok: false, error } : null} />

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={pending}
          onClick={() => {
            setError(null);
            start(async () => {
              const result = await approveAssistantAction({
                params,
                workspace: workspace.slug,
                allowWrites: asksToWrite && workspace.canWrite && writes,
              });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              /* An app's own address leaves this page where it is, so it has
                 to say it is finished. */
              setSentTo(true);
              window.location.assign(result.data.url);
            });
          }}
        >
          {pending ? "Connecting…" : "Connect"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => window.location.assign(declineUrl)}>
          Cancel
        </Button>
      </div>

      <p className="text-caption text-fg-muted">You can disconnect it at any time under Settings, Connected assistants.</p>
    </div>
  );
}
