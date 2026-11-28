"use client";

import { useState, useTransition } from "react";
import { KeyRound, ShieldCheck, Trash2, X } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Field, FormMessage, Input } from "@huntloop/ui";
import { MAX_AUTHENTICATORS } from "../../../../../lib/two-step";
import {
  confirmAuthenticatorAction,
  removeAuthenticatorAction,
  startAuthenticatorAction,
  type PendingAuthenticator,
} from "./two-step-actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;
type Authenticator = { id: string; name: string; addedAt: string | null };

/** "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP": easier to type into an app. */
const grouped = (secret: string) => secret.replace(/(.{4})(?=.)/g, "$1 ");

const added = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;

/**
 * Two-step sign-in (ML-2). Off: name an authenticator and start. Setting up:
 * scan the QR code (or type the secret), then enter a code to prove it
 * works; nothing is on until that code matches. On: the list, a spare, and
 * removal, which asks for a current code.
 */
export function TwoStepCard({ org, authenticators, live }: { org: string; authenticators: Authenticator[]; live: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  /* The list as this card last knew it. Updated the moment an action
     succeeds, so the header never says "Off." beside "Two-step sign-in is
     on" while the refreshed page is still on its way; replaced by the
     server's list whenever that arrives (React's "adjust state when a prop
     changes" pattern, not an effect). */
  const [list, setList] = useState(authenticators);
  const [seen, setSeen] = useState(authenticators);
  if (seen !== authenticators) {
    setSeen(authenticators);
    setList(authenticators);
  }
  const [name, setName] = useState(authenticators.length ? "Spare" : "Phone");
  const [setup, setSetup] = useState<(PendingAuthenticator & { name: string }) | null>(null);
  const [code, setCode] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const on = list.length > 0;

  const run = <T,>(
    fn: () => Promise<{ ok: true; data: T; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> }>,
    then?: (data: T) => void,
  ) =>
    start(async () => {
      setResult(null);
      setErrors({});
      const res = await fn();
      if (res.ok) {
        setResult(res.message ? { ok: true, message: res.message } : null);
        then?.(res.data);
      } else {
        setResult({ ok: false, error: res.error });
        setErrors(res.fieldErrors ?? {});
      }
    });

  return (
    <Card id="two-step">
      <CardHeader
        title="Two-step sign-in"
        description={
          on
            ? "On. After the email link, Huntloop asks for a code from your authenticator app."
            : "Off. Add an authenticator app, and signing in will need its code as well as the email link."
        }
      />
      <CardBody className="space-y-4">
        {on && (
          <ul className="divide-y divide-line-subtle rounded-[8px] border border-line">
            {list.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <ShieldCheck aria-hidden className="size-4 shrink-0 text-brand-text" strokeWidth={1.75} />
                <div className="min-w-[160px] flex-1">
                  <p className="text-[13px] font-medium text-fg">{a.name}</p>
                  {added(a.addedAt) && <p className="text-[12px] text-fg-muted">Added {added(a.addedAt)}</p>}
                </div>
                {removing === a.id ? (
                  <div className="flex flex-wrap items-end gap-2">
                    <Field label="Current code" error={errors.code} className="w-[150px]">
                      {(f) => (
                        <Input
                          {...f}
                          value={code}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={7}
                          disabled={pending}
                          onChange={(e) => setCode(e.target.value)}
                        />
                      )}
                    </Field>
                    <Button
                      icon={Trash2}
                      disabled={pending || !code.trim()}
                      onClick={() =>
                        run(
                          () => removeAuthenticatorAction(org, { factorId: a.id, code }),
                          () => {
                            setList((l) => l.filter((x) => x.id !== a.id));
                            setRemoving(null);
                            setCode("");
                          },
                        )
                      }
                    >
                      Remove
                    </Button>
                    <Button variant="ghost" icon={X} disabled={pending} onClick={() => (setRemoving(null), setCode(""), setErrors({}))}>
                      Keep
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    disabled={!live || pending || Boolean(setup)}
                    onClick={() => (setRemoving(a.id), setCode(""), setResult(null))}
                  >
                    Remove…
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {setup ? (
          <div className="space-y-4 rounded-[8px] border border-line p-4">
            <div className="flex flex-wrap items-start gap-5">
              {/* The secret, drawn by Supabase. White behind it so a dark theme
                  does not turn it into a code no camera can read. */}
              <img src={setup.qr} alt="QR code to add Huntloop to your authenticator app" width={176} height={176} className="rounded-[6px] bg-white p-2" />
              <div className="min-w-[220px] flex-1 space-y-2 text-[13px] text-fg-secondary">
                <p>1. Scan this in your authenticator app (Google Authenticator, Microsoft Authenticator, 1Password and others).</p>
                <p>
                  No camera? Enter this key instead:{" "}
                  <code className="rounded bg-hover px-1.5 py-0.5 font-mono text-[12px] text-fg select-all" data-testid="totp-secret">
                    {grouped(setup.secret)}
                  </code>
                </p>
                <p>2. Enter the six-digit code the app shows.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Code from the app" error={errors.code} className="w-[180px]">
                {(f) => (
                  <Input
                    {...f}
                    value={code}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    disabled={pending}
                    onChange={(e) => setCode(e.target.value)}
                  />
                )}
              </Field>
              <Button
                variant="primary"
                icon={ShieldCheck}
                disabled={pending || !code.trim()}
                onClick={() =>
                  run(
                    () => confirmAuthenticatorAction(org, { factorId: setup.factorId, code }),
                    () => {
                      setList((l) => [...l, { id: setup.factorId, name: setup.name, addedAt: new Date().toISOString() }]);
                      setSetup(null);
                      setCode("");
                      setName("Spare");
                    },
                  )
                }
              >
                {on ? "Add authenticator" : "Turn on two-step sign-in"}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => (setSetup(null), setCode(""), setErrors({}), setResult(null))}>
                Cancel
              </Button>
            </div>
            <p className="text-[12px] text-fg-muted">Nothing changes until the code matches.</p>
          </div>
        ) : (
          list.length < MAX_AUTHENTICATORS && (
            <div className="flex flex-wrap items-end gap-2">
              <Field
                label={on ? "Name for the spare" : "Name this authenticator"}
                hint={on ? "A second device, so losing one phone does not lock you out." : "So you can tell two apart later."}
                error={errors.name}
                className="min-w-[220px] flex-1"
              >
                {(f) => <Input {...f} value={name} maxLength={40} disabled={!live || pending} onChange={(e) => setName(e.target.value)} />}
              </Field>
              <Button
                variant={on ? "secondary" : "primary"}
                icon={KeyRound}
                disabled={!live || pending || !name.trim()}
                onClick={() => run(() => startAuthenticatorAction(org, { name }), (data) => (setSetup({ ...data, name: name.trim() }), setCode("")))}
              >
                {on ? "Add a spare" : "Set up an authenticator app"}
              </Button>
            </div>
          )
        )}

        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}
