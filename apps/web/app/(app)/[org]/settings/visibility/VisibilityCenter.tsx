"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Download, Plus } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Field, FormMessage, Input, Select } from "@huntloop/ui";
import {
  ADDRESS_CLASSES,
  ADDRESS_CLASS_LABEL,
  NEVER_SHARED,
  SCOPE_LABEL,
  addressKind,
  suggestEmailClass,
  type AddressClass,
  type ConsentScope,
} from "@huntloop/db/consent";
import type { AddressView, PurposeView, VisibilityCenter as Center } from "../../../../../lib/data/consent";
import { addAddressAction, removeAddressAction, requestCodeAction, setConsentAction, verifyCodeAction } from "./actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  job_title: "Job title",
  department: "Department",
  seniority: "Seniority",
  specializations: "Specialisations",
  company: "Company",
  work_email: "Work email",
  work_phone: "Work phone",
  website: "Website",
  industry: "Industry",
  business_type: "Business type",
  company_size: "Size",
  company_email: "Company email",
  company_phone: "Company phone",
};

const SCOPES: ConsentScope[] = ["connections", "network"];

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function VisibilityCenter({ org, center, isAdmin }: { org: string; center: Center; isAdmin: boolean }) {
  if (!center.available) {
    return (
      <Card>
        <CardHeader title="Your data & visibility" description="Choose what others on Huntloop can see about you and your company." />
        <CardBody>
          <p className="text-ui text-fg-secondary">
            These controls switch on once the latest database update is applied. Until then nothing about you is shared
            outside your workspaces: that is the default, and it stays the default.
          </p>
        </CardBody>
      </Card>
    );
  }
  const labelOf = (key: string) => [...center.person, ...center.company].find((p) => p.key === key)?.label ?? key.replace(/_/g, " ");

  return (
    <div className="space-y-stack">
      <Card>
        <CardHeader
          title="What others can see"
          description="Exactly what someone outside your workspaces sees when they search Huntloop for professionals. Every switch below is off until you turn it on."
        />
        <CardBody>
          <Preview card={center.preview} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Your permissions"
          description="Each one is optional and separate. Saying no to any of them never limits what you can do in Huntloop."
        />
        <CardBody className="space-y-5">
          {center.person.map((p) => (
            <PurposeRow key={p.key} org={org} purpose={p} editable />
          ))}
        </CardBody>
      </Card>

      <Addresses org={org} center={center} isAdmin={isAdmin} />

      {center.company.length > 0 && (
        <Card>
          <CardHeader
            title="Your company"
            description={
              isAdmin
                ? `What Huntloop may do with this workspace's company information${center.orgDomain ? ` (${center.orgDomain})` : ""}. Only owners and admins can change these.`
                : "Set by this workspace's owners and admins."
            }
          />
          <CardBody className="space-y-5">
            {center.company.map((p) => (
              <PurposeRow key={p.key} org={org} purpose={p} editable={isAdmin} />
            ))}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="History" description="Every change to these permissions, newest first. Kept as a record of what you agreed to and when." />
        <CardBody>
          {center.history.length === 0 ? (
            <p className="text-ui text-fg-muted">No changes yet.</p>
          ) : (
            <ul className="space-y-2">
              {center.history.map((e) => (
                <li key={e.id} className="text-ui">
                  <span className="text-fg">
                    {e.action === "granted" ? "Turned on" : e.action === "changed" ? "Changed" : "Turned off"}: {labelOf(e.purpose)}
                  </span>
                  <span className="text-fg-muted">
                    {e.forCompany ? " · company" : ""}
                    {e.action !== "withdrawn" && e.scope !== "private" ? ` · ${SCOPE_LABEL[e.scope]}` : ""} · {day(e.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Your data" description="Download, correct or delete what Huntloop holds about you." />
        <CardBody className="space-y-3 text-ui text-fg-secondary">
          <p>
            <a href={`/${org}/settings/visibility/export`} download className="hl-focusable inline-flex items-center gap-1.5 rounded-sm text-brand hover:underline">
              <Download className="size-4" strokeWidth={1.75} aria-hidden />
              Download your data (JSON)
            </a>
            <span className="text-fg-muted"> · your profile, permissions, their history and your addresses.</span>
          </p>
          <p>
            Correct your name, title or picture under{" "}
            <Link href={`/${org}/settings/you`} className="hl-focusable rounded-sm text-brand hover:underline">
              You
            </Link>
            . Disconnect integrations under{" "}
            <Link href={`/${org}/settings/integrations`} className="hl-focusable rounded-sm text-brand hover:underline">
              Integrations
            </Link>
            .
          </p>
          <p>
            Delete your account, or answer a request from someone in your contacts, under{" "}
            <Link href={`/${org}/settings/privacy`} className="hl-focusable rounded-sm text-brand hover:underline">
              Data & privacy
            </Link>
            .
          </p>
        </CardBody>
      </Card>
    </div>
  );
}

function Preview({ card }: { card: Record<string, unknown> | null }) {
  if (!card) {
    return (
      <p className="text-ui text-fg-secondary">
        Nobody outside your workspaces can find you. Turn on <span className="text-fg">Professional profile discoverability</span> below to
        appear in searches.
      </p>
    );
  }
  const rows: [string, string][] = [];
  if (card.name) rows.push(["Name", String(card.name)]);
  if (card.job_title) rows.push(["Title", String(card.job_title)]);
  if (card.department) rows.push(["Department", String(card.department).replace(/_/g, " ")]);
  if (card.seniority) rows.push(["Seniority", String(card.seniority).replace(/_/g, " ")]);
  if (Array.isArray(card.specializations) && card.specializations.length) rows.push(["Specialisations", card.specializations.join(", ")]);
  if ("company" in card) rows.push(["Company", card.company ? `${String(card.company)} (confirmed)` : "Not shown until you confirm a work email at its domain"]);
  rows.push(["Work email", card.work_email_available ? "Available on request" : "Not shared"]);
  rows.push(["Introductions", card.accepts_intros ? "Open to relevant requests" : "Not accepting"]);
  return (
    <dl className="grid gap-x-6 gap-y-2 text-ui sm:grid-cols-[160px_minmax(0,1fr)]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-fg-muted">{k}</dt>
          <dd className="text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function PurposeRow({ org, purpose, editable }: { org: string; purpose: PurposeView; editable: boolean }) {
  const granted = purpose.grant?.granted === true;
  const [scope, setScope] = useState<ConsentScope>(granted ? purpose.grant!.scope : "network");
  const [fields, setFields] = useState<string[]>(granted ? purpose.grant!.fields : purpose.fields);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const audience = purpose.maxScope !== "private";
  const choosable = purpose.fields.length > 1;

  const save = (next: boolean, nextScope = scope, nextFields = fields) =>
    start(async () => {
      const r = await setConsentAction(org, {
        purpose: purpose.key,
        granted: next,
        scope: audience ? nextScope : null,
        fields: choosable ? nextFields : null,
      });
      setResult(r.ok ? { ok: true, message: r.message } : { ok: false, error: r.error });
    });

  return (
    <div className="space-y-2">
      <label className={`flex items-start gap-2.5 ${editable ? "cursor-pointer" : ""}`}>
        <input
          type="checkbox"
          checked={granted}
          disabled={!editable || pending}
          onChange={(e) => save(e.target.checked)}
          className="mt-0.5 size-4 accent-[var(--color-brand)]"
        />
        <span className="min-w-0">
          <span className="block text-ui font-medium text-fg">{purpose.label}</span>
          <span className="block text-caption text-fg-secondary">{purpose.description}</span>
          {purpose.grant?.outdated && (
            <span className="block text-caption text-warning">This description changed since you agreed. Turn it off and on again to accept the new wording.</span>
          )}
          {granted && purpose.grant && <span className="block text-caption text-fg-muted">On since {day(purpose.grant.updatedAt)}</span>}
        </span>
      </label>
      {granted && editable && (audience || choosable) && (
        <div className="ml-[26px] grid gap-3 sm:grid-cols-2">
          {audience && (
            <Field label="Who can see it">
              {(a) => (
                <Select
                  {...a}
                  value={scope}
                  disabled={pending}
                  onChange={(e) => {
                    const s = e.target.value as ConsentScope;
                    setScope(s);
                    save(true, s);
                  }}
                >
                  {SCOPES.filter((s) => purpose.maxScope === "network" || s === "connections").map((s) => (
                    <option key={s} value={s}>
                      {SCOPE_LABEL[s]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          {choosable && (
            <fieldset>
              <legend className="mb-1 block text-micro leading-4 font-semibold tracking-label text-fg-muted uppercase">What it includes</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {purpose.fields.map((f) => (
                  <label key={f} className="inline-flex cursor-pointer items-center gap-1.5 text-ui text-fg-secondary">
                    <input
                      type="checkbox"
                      checked={fields.includes(f)}
                      disabled={pending || (fields.length === 1 && fields.includes(f))}
                      onChange={(e) => {
                        const next = e.target.checked ? [...fields, f] : fields.filter((x) => x !== f);
                        setFields(next);
                        save(true, scope, next);
                      }}
                      className="size-4 accent-[var(--color-brand)]"
                    />
                    {FIELD_LABEL[f] ?? f}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}
      <FormMessage result={result} />
    </div>
  );
}

function Addresses({ org, center, isAdmin }: { org: string; center: Center; isAdmin: boolean }) {
  const [value, setValue] = useState("");
  const [cls, setCls] = useState<AddressClass>("work");
  const [link, setLink] = useState(true);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const classes = ADDRESS_CLASSES.filter((c) => isAdmin || (c !== "company_email" && c !== "company_phone"));

  const add = () =>
    start(async () => {
      const r = await addAddressAction(org, { value, cls, linkToWorkspace: link });
      setResult(r.ok ? { ok: true, message: r.message } : { ok: false, error: r.error });
      if (r.ok) setValue("");
    });

  return (
    <Card>
      <CardHeader
        title="Your addresses"
        description={`You sign in with ${center.loginEmail || "your account email"}. It is used only for your account and is never shown or shared unless you add it here yourself.`}
      />
      <CardBody className="space-y-5">
        {center.addresses.length === 0 ? (
          <p className="text-ui text-fg-muted">No addresses added. Add a work email to be reachable through Huntloop, if you want to be.</p>
        ) : (
          <ul className="space-y-4">
            {center.addresses.map((a) => (
              <AddressRow key={a.id} org={org} address={a} />
            ))}
          </ul>
        )}

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <Field label="Add an address or number">
            {(a) => (
              <Input
                {...a}
                value={value}
                maxLength={320}
                placeholder="name@company.com or +44 20 7946 0000"
                disabled={pending}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (e.target.value.includes("@") && addressKind(cls) === "email") setCls(suggestEmailClass(e.target.value, center.orgDomain));
                }}
              />
            )}
          </Field>
          <Field label="What it is">
            {(a) => (
              <Select {...a} value={cls} disabled={pending} onChange={(e) => setCls(e.target.value as AddressClass)}>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {ADDRESS_CLASS_LABEL[c]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Button icon={Plus} disabled={pending || value.trim().length < 5} onClick={add}>
            Add
          </Button>
        </div>
        {!NEVER_SHARED.has(cls) && cls !== "company_email" && cls !== "company_phone" && (
          <label className="flex cursor-pointer items-start gap-2.5 text-ui text-fg-secondary">
            <input type="checkbox" checked={link} disabled={pending} onChange={(e) => setLink(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
            <span>This is how to reach me at this workspace&apos;s company. A confirmed work address at the company&apos;s domain also confirms where you work.</span>
          </label>
        )}
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}

function AddressRow({ org, address }: { org: string; address: AddressView }) {
  const [code, setCode] = useState("");
  const [asked, setAsked] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setResult(r.ok ? { ok: true, message: r.message } : { ok: false, error: r.error });
      if (r.ok) after?.();
    });
  const verified = Boolean(address.ownershipVerifiedAt);

  return (
    <li className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-ui">
        <span className="font-medium text-fg">{address.value}</span>
        <span className="text-caption text-fg-muted">{ADDRESS_CLASS_LABEL[address.cls]}</span>
        <span className={`text-caption ${verified ? "text-success" : "text-fg-muted"}`}>
          {address.kind === "phone"
            ? "Not verified (phone checks are not available yet)"
            : verified
              ? `Confirmed${address.ownershipMethod === "sign_in" ? " by sign-in" : ""}${address.affiliationVerifiedAt ? " · at the company's domain" : ""}`
              : "Not confirmed"}
        </span>
        {address.revealsTotal > 0 && (
          <span className="text-caption text-fg-muted">
            Given out {address.revealsTotal} time{address.revealsTotal === 1 ? "" : "s"} ({address.revealsLast30Days} in the last 30 days)
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {address.kind === "email" && !verified && (
          <>
            <Button size="sm" disabled={pending} onClick={() => run(() => requestCodeAction(org, { addressId: address.id }), () => setAsked(true))}>
              {asked ? "Send another code" : "Send a code"}
            </Button>
            {asked && (
              <>
                <Input
                  aria-label={`Code sent to ${address.value}`}
                  value={code}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6 digits"
                  className="w-28"
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                />
                <Button size="sm" variant="primary" disabled={pending || code.length !== 6} onClick={() => run(() => verifyCodeAction(org, { addressId: address.id, code }))}>
                  Confirm
                </Button>
              </>
            )}
          </>
        )}
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => removeAddressAction(org, { addressId: address.id, suppress: false }))}>
          Remove
        </Button>
        {address.kind === "email" && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              if (window.confirm(`Remove ${address.value} and ask Huntloop never to surface it again, from any source? This cannot be undone here.`)) {
                run(() => removeAddressAction(org, { addressId: address.id, suppress: true }));
              }
            }}
          >
            Remove and never surface
          </Button>
        )}
      </div>
      <FormMessage result={result} />
    </li>
  );
}
