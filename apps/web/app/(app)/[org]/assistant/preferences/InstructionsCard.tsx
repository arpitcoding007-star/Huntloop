"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, CardHeader, Field, FormMessage, Textarea } from "@huntloop/ui";
import { saveInstructionsAction } from "./actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const MAX = 2000;

/**
 * Standing instructions (0087): yours, and the workspace's for admins. The
 * assistant reads them before every answer, yours first. Learned
 * preferences below still apply underneath.
 */
export function InstructionsCard({
  org,
  mine,
  workspace,
  canEditWorkspace,
  live,
}: {
  org: string;
  mine: string;
  workspace: string;
  canEditWorkspace: boolean;
  live: boolean;
}) {
  return (
    <Card id="instructions">
      <CardHeader
        title="Your instructions"
        description="Written once, followed in every answer, like “Answer in bullet points” or “Always say which source a number came from”."
      />
      <CardBody className="space-y-6">
        <InstructionField
          org={org}
          scope="mine"
          label="For me"
          hint="Private to you. Yours win where they disagree with the workspace's."
          initial={mine}
          live={live}
        />
        {canEditWorkspace ? (
          <InstructionField
            org={org}
            scope="workspace"
            label="For everyone in this workspace"
            hint="Admins only. Every member's assistant follows these."
            initial={workspace}
            live={live}
          />
        ) : workspace ? (
          <div>
            <p className="text-ui font-medium text-fg">For everyone in this workspace</p>
            <p className="mt-1 whitespace-pre-wrap text-ui text-fg-secondary">{workspace}</p>
            <p className="mt-1 text-caption text-fg-muted">Set by an admin.</p>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

function InstructionField({
  org,
  scope,
  label,
  hint,
  initial,
  live,
}: {
  org: string;
  scope: "mine" | "workspace";
  label: string;
  hint: string;
  initial: string;
  live: boolean;
}) {
  const [body, setBody] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const changed = body.trim() !== saved.trim();

  const save = (value: string) =>
    start(async () => {
      setResult(null);
      const res = await saveInstructionsAction(org, { scope, body: value });
      if (res.ok) {
        setBody(value);
        setSaved(value);
        setResult({ ok: true, message: res.message });
      } else setResult({ ok: false, error: res.error });
    });

  return (
    <div className="space-y-2">
      <Field label={label} hint={hint}>
        {(a) => (
          <Textarea
            {...a}
            rows={3}
            maxLength={MAX}
            value={body}
            disabled={!live || pending}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={!live || pending || !changed} onClick={() => save(body)}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {saved && (
          <Button disabled={!live || pending} onClick={() => save("")}>
            Clear
          </Button>
        )}
        <span className="text-caption text-fg-muted">{body.length} / {MAX}</span>
      </div>
      <FormMessage result={result} />
    </div>
  );
}
