"use client";

import { useState, useTransition } from "react";
import { Button, Field, Input } from "@huntloop/ui";
import { finishRemoval, startRemoval, type ProofState, type RemovalState } from "./actions";

/** Step one shows the proof to publish; step two checks it and removes the domain. */
export function RemoveForm() {
  const [domain, setDomain] = useState("");
  const [proof, setProof] = useState<ProofState | null>(null);
  const [done, setDone] = useState<RemovalState | null>(null);
  const [pending, start] = useTransition();

  if (done?.ok) {
    return <p className="max-w-xl text-body leading-prose text-fg">{done.message}</p>;
  }

  return (
    <div className="max-w-xl space-y-6">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setDone(null);
          start(async () => setProof(await startRemoval(domain)));
        }}
      >
        <Field label="Your company's domain" hint="The domain you control, like acme.com." error={proof && !proof.ok ? proof.error : undefined}>
          {(p) => <Input {...p} value={domain} maxLength={253} placeholder="acme.com" disabled={pending} onChange={(e) => setDomain(e.target.value)} />}
        </Field>
        <Button type="submit" variant="secondary" disabled={pending || domain.trim().length < 4}>
          {pending && !proof ? "Working…" : "Show me how to prove it"}
        </Button>
      </form>

      {proof?.ok && (
        <section className="space-y-4" aria-labelledby="remove-proof">
          <h2 id="remove-proof" className="text-title-sm leading-8 font-semibold text-fg">
            Prove you control {proof.domain}
          </h2>
          <p className="text-body leading-prose text-fg-secondary">Do one of these, then press the button below.</p>
          <div className="space-y-2">
            <p className="text-body font-medium text-fg">Add a DNS TXT record</p>
            <p className="text-caption text-fg-muted">Host</p>
            <code className="block break-all rounded-md bg-surface-sunken px-3 py-2 text-caption text-fg">{proof.txtHost}</code>
            <p className="text-caption text-fg-muted">Value</p>
            <code className="block break-all rounded-md bg-surface-sunken px-3 py-2 text-caption text-fg">{proof.txtValue}</code>
          </div>
          <div className="space-y-2">
            <p className="text-body font-medium text-fg">Or publish a file</p>
            <p className="text-caption text-fg-muted">At</p>
            <code className="block break-all rounded-md bg-surface-sunken px-3 py-2 text-caption text-fg">{proof.fileUrl}</code>
            <p className="text-caption text-fg-muted">Containing</p>
            <code className="block break-all rounded-md bg-surface-sunken px-3 py-2 text-caption text-fg">{proof.fileBody}</code>
          </div>
          <Button
            variant="primary"
            disabled={pending}
            onClick={() => start(async () => setDone(await finishRemoval(proof.domain)))}
          >
            {pending ? "Checking…" : `Check and remove ${proof.domain}`}
          </Button>
          {done && !done.ok && <p className="text-caption text-danger-text">{done.error}</p>}
        </section>
      )}
    </div>
  );
}
