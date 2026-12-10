"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Power, Unplug } from "lucide-react";
import { Button, Card, CardBody, CardHeader, ConfirmButton, FormMessage, List, ListRow } from "@huntloop/ui";
import type { AssistantAccess } from "../../../../../lib/data/agents";
import { disconnectAssistantAction, setAssistantAccessAction } from "./actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const TOOL_LABEL: Record<string, string> = {
  needs_me: "Asked what needs attention",
  list_opportunities: "Listed opportunities",
  get_opportunity: "Read an opportunity",
  search_companies: "Searched companies",
  get_company: "Read a company",
  draft_message: "Saved a draft",
  add_note: "Added a note",
  set_next_step: "Set a next step",
  unknown: "Asked for something that is not offered",
};

const OUTCOME_LABEL: Record<string, string> = {
  refused: "Refused",
  limited: "Slowed down",
  invalid: "Not understood",
  not_found: "Nothing found",
  failed: "Failed",
};

/* A fixed locale and zone, so the server and the browser write the same text. */
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const MOMENT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

export function AssistantAccessPanel({ org, access, isAdmin, address }: { org: string; access: AssistantAccess; isAdmin: boolean; address: string }) {
  if (!access.available) {
    return (
      <Card>
        <CardHeader title="Assistants" description="Use Claude, ChatGPT or another assistant with this workspace." />
        <CardBody>
          <p className="text-ui text-fg-secondary">This switches on once the latest database update is applied. Until then no assistant can connect.</p>
        </CardBody>
      </Card>
    );
  }
  return (
    <div className="space-y-stack">
      <Access org={org} access={access} isAdmin={isAdmin} />
      {access.enabled && <HowTo address={address} />}
      {(access.enabled || access.connected.length > 0) && <Connected org={org} access={access} isAdmin={isAdmin} />}
      {access.calls.length > 0 && <Calls access={access} isAdmin={isAdmin} />}
    </div>
  );
}

function Access({ org, access, isAdmin }: { org: string; access: AssistantAccess; isAdmin: boolean }) {
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const save = (enabled: boolean, allowWrites: boolean) => {
    setResult(null);
    start(async () => setResult(await setAssistantAccessAction(org, { enabled, allowWrites })));
  };

  return (
    <Card>
      <CardHeader
        title={access.enabled ? "Assistants are on" : "Assistants are off"}
        description={
          access.enabled
            ? "Each person connects their own, and it sees only what that person can see."
            : "When this is on, people here can use Claude, ChatGPT or another assistant with this workspace. Each person connects their own."
        }
        actions={
          !isAdmin ? null : access.enabled ? (
            <ConfirmButton
              icon={Power}
              label="Turn assistants off and disconnect all of them"
              confirmLabel="Turn off"
              pending={pending}
              onConfirm={() => save(false, access.allowWrites)}
            />
          ) : (
            <Button variant="primary" icon={Power} disabled={pending} onClick={() => save(true, access.allowWrites)}>
              {pending ? "Turning on…" : "Turn on"}
            </Button>
          )
        }
      />
      <CardBody className="space-y-4">
        <dl className="grid gap-x-6 gap-y-2 text-ui sm:grid-cols-[120px_minmax(0,1fr)]">
          <dt className="text-fg-muted">Can read</dt>
          <dd className="text-fg">Opportunities, companies, the evidence behind them, and what needs attention</dd>
          <dt className="text-fg-muted">Can save</dt>
          <dd className="text-fg">
            {access.allowWrites ? "Email drafts for a person to approve, notes and next steps" : "Nothing: this workspace lets them read only"}
          </dd>
          <dt className="text-fg-muted">Never</dt>
          <dd className="text-fg">Sends or approves a message, sees an email address or phone number, spends, deletes, or changes a setting</dd>
        </dl>
        <p className="text-ui text-fg-secondary">
          What an assistant reads goes to the company that runs it, under that person&apos;s agreement with them.
        </p>
        {isAdmin && access.enabled && (
          <label className="flex items-start gap-2.5 text-ui text-fg">
            <input
              type="checkbox"
              checked={access.allowWrites}
              disabled={pending}
              onChange={(e) => save(true, e.target.checked)}
            />
            <span>
              Let assistants save drafts, notes and next steps
              <span className="mt-0.5 block text-caption text-fg-muted">
                Applies to every assistant already connected. Drafts always wait for a person.
              </span>
            </span>
          </label>
        )}
        {!isAdmin && !access.enabled && <p className="text-ui text-fg-muted">An owner or admin can turn this on.</p>}
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}

function HowTo({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Card>
      <CardHeader
        title="Connect yours"
        description="In your assistant, open its connectors (also called MCP servers), add a custom one, and paste this address. It brings you back here to agree."
      />
      <CardBody>
        <div className="flex flex-wrap items-center gap-3">
          <code className="min-w-0 text-ui break-all text-fg">{address}</code>
          <Button
            icon={copied ? Check : Copy}
            onClick={() => {
              void navigator.clipboard?.writeText(address).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

function Connected({ org, access, isAdmin }: { org: string; access: AssistantAccess; isAdmin: boolean }) {
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader
        title="Connected now"
        description={isAdmin ? "Everyone's in this workspace. One that is not used for 30 days is disconnected." : "Yours. One that is not used for 30 days is disconnected."}
      />
      <CardBody>
        {access.connected.length === 0 ? (
          <p className="text-ui text-fg-muted">None yet.</p>
        ) : (
          <List label="Connected assistants">
            {access.connected.map((a) => (
              <ListRow
                key={a.id}
                title={a.name}
                meta={
                  <>
                    <span>{a.person}</span>
                    <span>{a.canWrite && access.allowWrites ? "Reads, and saves drafts and notes" : "Reads only"}</span>
                    <span>Signed in from {a.returnsTo}</span>
                    <span>{a.lastUsedAt ? `Last used ${DAY.format(new Date(a.lastUsedAt))}` : `Connected ${DAY.format(new Date(a.connectedAt))}, not used yet`}</span>
                  </>
                }
                trailing={
                  (a.mine || isAdmin) && (
                    <ConfirmButton
                      icon={Unplug}
                      label={`Disconnect ${a.name}`}
                      confirmLabel="Disconnect"
                      pending={pending}
                      onConfirm={() => {
                        setResult(null);
                        start(async () => setResult(await disconnectAssistantAction(org, a.id)));
                      }}
                    />
                  )
                }
              />
            ))}
          </List>
        )}
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}

function Calls({ access, isAdmin }: { access: AssistantAccess; isAdmin: boolean }) {
  return (
    <Card>
      <CardHeader
        title="What they asked for"
        description={`The latest ${access.calls.length}${isAdmin ? " in this workspace" : " of yours"}, times in UTC. Kept 90 days. What was asked and answered is not kept.`}
      />
      <CardBody>
        <ul className="space-y-2">
          {access.calls.map((c) => (
            <li key={c.id} className="text-ui">
              <span className="text-fg">{TOOL_LABEL[c.tool] ?? c.tool}</span>
              <span className="text-fg-muted">
                {OUTCOME_LABEL[c.outcome] ? ` (${OUTCOME_LABEL[c.outcome]!.toLowerCase()})` : ""}, {c.assistant}, {c.person}, {MOMENT.format(new Date(c.at))}
              </span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
