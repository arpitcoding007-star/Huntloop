"use client";

import { useState, useTransition } from "react";
import { Badge, Button, ConfirmButton, Field, FormMessage, Freshness, Group, Input, Modal, Select } from "@huntloop/ui";
import { Copy, Mail, Trash2, X } from "lucide-react";
import type { Role } from "../../../../lib/data/membership";
import type { Invitation, Member } from "../../../../lib/data/team";
import {
  inviteMemberAction,
  removeMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
  setMemberRoleAction,
} from "./actions";
import { useOpenFromQuery } from "../../../../lib/use-open-from-query";
import { sentenceCase } from "../../../../lib/sentence-case";

/**
 * Members — the role enum from `0001`, made editable, and `0007`'s invitations.
 *
 * ── Identity ────────────────────────────────────────────────────────────
 *
 * This screen used to show uuids, because names live in `auth.users` and
 * tenants cannot read that table. `0007`'s `profiles` — one row per user,
 * written by a trigger, readable only by co-members — closes that.
 *
 * The uuid is still the last fallback and is still shown when there is
 * genuinely nothing else, because a profile row can legitimately have no name:
 * a magic-link signup supplies an address and nothing more. Address, then id.
 * Never a name derived from either.
 */

const ROLE_HELP: Record<Role, string> = {
  owner: "Everything, including billing",
  admin: "Manage people and settings",
  member: "Work opportunities, hunt and send",
  viewer: "Look, but not change anything",
};

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

export function MemberList({
  org,
  members,
  invitations,
  emailConfigured = false,
  canAdmin,
  now,
}: {
  org: string;
  members: Member[];
  invitations: Invitation[];
  /** Whether invitations are emailed (Resend) or only shown as a link. */
  emailConfigured?: boolean;
  canAdmin: boolean;
  now: string;
}) {
  const [result, setResult] = useState<Result>(null);
  const [inviting, setInviting] = useState(false);
  useOpenFromQuery("invite", () => setInviting(true), canAdmin);
  const [issued, setIssued] = useState<{ url: string; email: string; emailed: boolean } | null>(null);

  const owners = members.filter((m) => m.role === "owner").length;

  return (
    <div className="flex flex-col gap-[26px]">
      {issued && <IssuedLink url={issued.url} email={issued.email} emailed={issued.emailed} />}
      <FormMessage result={result} />
      <ul className="c-list" aria-label="Members">
        {members.map((m) => (
          <MemberRow key={m.id} org={org} member={m} canAdmin={canAdmin} isLastOwner={m.role === "owner" && owners <= 1} onResult={setResult} />
        ))}
        {canAdmin && (
          <li>
            <button
              type="button"
              onClick={() => {
                setInviting(true);
                setIssued(null);
              }}
              className="c-li hl-focusable text-brand-text"
            >
              Invite someone
            </button>
          </li>
        )}
      </ul>

      {/* Only when there is something to show. `invitation_admin` in 0007 is
          admin-scoped, so an empty list would read to a member as "nobody has
          been invited", which this screen cannot claim. */}
      {invitations.length > 0 && (
        <Group title="Invited, not joined yet" note={emailConfigured ? undefined : "Nothing is emailed for you. Each of these is a link somebody has to be sent."}>
          <ul>
            {invitations.map((inv) => (
              <InvitationRow emailConfigured={emailConfigured} key={inv.id} org={org} invitation={inv} now={now} onResult={setResult} />
            ))}
          </ul>
        </Group>
      )}

      <Group title="What each role can do">
        <dl>
          {(Object.keys(ROLE_HELP) as Role[]).map((role) => (
            <div key={role} className="c-li !min-h-[52px]">
              <dt className="w-[90px] shrink-0 font-semibold">{sentenceCase(role)}</dt>
              <dd className="c-sec">{ROLE_HELP[role]}</dd>
            </div>
          ))}
        </dl>
      </Group>

      <InviteSheet
        key={String(inviting)}
        open={inviting}
        org={org}
        emailConfigured={emailConfigured}
        onIssued={(r) => {
          setIssued(r);
          setInviting(false);
        }}
        onClose={() => setInviting(false)}
        onResult={setResult}
      />
    </div>
  );
}

const ROLES: Role[] = ["owner", "admin", "member", "viewer"];
/** Owner is not offerable at invite time — see the note on `inviteSchema`. */
const INVITE_ROLES: Role[] = ["admin", "member", "viewer"];

function InviteSheet({
  open,
  org,
  emailConfigured,
  onIssued,
  onClose,
  onResult,
}: {
  open: boolean;
  org: string;
  emailConfigured: boolean;
  onIssued: (r: { url: string; email: string; emailed: boolean }) => void;
  onClose: () => void;
  onResult: (r: Result) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const res = await inviteMemberAction(org, { email, role });
      if (res.ok) {
        onResult({ ok: true, message: res.message });
        onIssued(res.data);
      } else {
        setFieldErrors(res.fieldErrors ?? {});
        setError(res.fieldErrors ? null : res.error);
      }
    });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Invite someone"
      action={
        <Button variant="primary" disabled={pending || !email.trim()} onClick={send}>
          {pending ? "Sending…" : emailConfigured ? "Send" : "Make a link"}
        </Button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <Field label="Email" error={fieldErrors.email} required>
          {(field) => <Input {...field} type="email" value={email} disabled={pending} placeholder="name@company.com" onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Role" error={fieldErrors.role}>
          {(field) => (
            <Select {...field} value={role} disabled={pending} onChange={(e) => setRole(e.target.value as Role)}>
              {INVITE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {sentenceCase(r)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <p className="c-gf">
          {role === "member" ? "Members can work opportunities, hunt and send." : `${sentenceCase(role)}: ${ROLE_HELP[role].charAt(0).toLowerCase()}${ROLE_HELP[role].slice(1)}.`} You can change this later.{" "}
          {emailConfigured ? "We email them a link." : "This makes a link for you to send."} It only works for this address.
        </p>
        {error && <FormMessage result={{ ok: false, error }} className="mt-3" />}
      </form>
    </Modal>
  );
}

/**
 * The link, shown once and copyable.
 *
 * Deliberately not hidden behind a "copy" button alone: a copy that silently
 * fails — which happens in insecure contexts and in some browsers without a
 * user gesture — would leave the admin with nothing at all. The text is always
 * selectable, and the button is a convenience over it.
 */
function IssuedLink({ url, email, emailed = false }: { url: string; email: string; emailed?: boolean }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="c-list p-[18px]">
      <p className="c-body">
        {emailed ? (
          <>
            Invitation emailed to <span className="font-medium">{email}</span>. The link
            expires in 14 days and works only for that address.
          </>
        ) : (
          <>
            Invitation for <span className="font-medium">{email}</span>. Send them
            this link. It expires in 14 days and works only for that address.
          </>
        )}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 basis-56 overflow-x-auto rounded-sm border border-line bg-canvas px-2 py-1.5 font-mono text-caption text-fg">
          {url}
        </code>
        <Button
          size="sm"
          variant="neutral"
          icon={Copy}
          done={copied}
          doneNote={url.replace(/^https?:\/\//, "")}
          onClick={() => {
            navigator.clipboard?.writeText(url).then(
              () => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              },
              () => setCopied(false),
            );
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}

/**
 * How a member is named, in the order the data can support it.
 *
 * Never falls through to something invented. The uuid is ugly and is the
 * honest answer when there is nothing else — §7 applied to our own interface.
 */
function displayName(member: Member): string {
  return member.name ?? member.email ?? member.userId;
}

function MemberRow({
  org,
  member,
  canAdmin,
  isLastOwner,
  onResult,
}: {
  org: string;
  member: Member;
  canAdmin: boolean;
  isLastOwner: boolean;
  onResult: (r: Result) => void;
}) {
  const [pending, start] = useTransition();
  const name = displayName(member);
  const secondary = member.name && member.email ? member.email : null;

  return (
    <li className="c-li">
      <span aria-hidden data-round className="c-mk">
        {name
          .split(/[\s@.]+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? "")
          .join("")}
      </span>
      <span className="min-w-0 flex-1">
        <span className={member.name ? "block truncate font-semibold" : "block truncate font-mono text-ui"}>
          {name}
          {member.isYou && <span className="c-sec font-normal"> (you)</span>}
        </span>
        <span className="c-sm c-sec block truncate">{secondary ?? (member.joinedAt ? `Joined ${new Date(member.joinedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}` : "")}</span>
      </span>
      {canAdmin && !isLastOwner ? (
        <>
          <label>
            <span className="sr-only">Role for {name}</span>
            <select
              value={member.role}
              disabled={pending}
              className="hl-focusable min-h-11 rounded-control bg-(--hl-btn-neutral) px-3 text-ui font-medium text-brand-text"
              onChange={(e) =>
                start(async () => {
                  const res = await setMemberRoleAction(org, member.id, e.target.value);
                  onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                })
              }
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {sentenceCase(r)}
                </option>
              ))}
            </select>
          </label>
          <ConfirmButton
            icon={Trash2}
            label={`Remove ${name}`}
            /* Named, because this is the one control here that changes somebody else's access. */
            confirmLabel={`Remove ${name}?`}
            pending={pending}
            onConfirm={() =>
              start(async () => {
                const res = await removeMemberAction(org, member.id);
                onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
              })
            }
          />
        </>
      ) : (
        /* The last owner cannot be changed, so there is no control to refuse. */
        <span className="c-sec px-3" title={isLastOwner ? "The last owner: make somebody else an owner first" : undefined}>
          {sentenceCase(member.role)}
        </span>
      )}
    </li>
  );
}

function InvitationRow({
  org,
  invitation,
  now,
  onResult,
  emailConfigured,
}: {
  org: string;
  invitation: Invitation;
  now: string;
  onResult: (r: Result) => void;
  emailConfigured: boolean;
}) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);

  return (
    <li className="c-li flex-wrap">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-body text-fg">{invitation.email}</span>
          <Badge variant="neutral">{sentenceCase(invitation.role)}</Badge>
          {invitation.expired && <Badge variant="warning">Expired</Badge>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-fg-muted">
          <Freshness date={invitation.createdAt} now={new Date(now)} label="Invited" />
          {invitation.invitedByName && <span>by {invitation.invitedByName}</span>}
        </div>
      </div>

      {!invitation.expired && (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            icon={Copy}
            done={copied}
            doneNote={invitation.url.replace(/^https?:\/\//, "")}
            onClick={() =>
              navigator.clipboard?.writeText(invitation.url).then(
                () => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                },
                () => onResult({ ok: false, error: `Copy failed. The link is ${invitation.url}` }),
              )
            }
          >
            {copied ? "Copied" : "Copy link"}
          </Button>
          {emailConfigured && (
            <Button
              size="sm"
              variant="ghost"
              icon={Mail}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await resendInvitationAction(org, invitation.id);
                  onResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
                })
              }
            >
              Email again
            </Button>
          )}
        </div>
      )}

      <ConfirmButton
        icon={X}
        label={`Revoke the invitation for ${invitation.email}`}
        confirmLabel="Revoke it"
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const res = await revokeInvitationAction(org, invitation.id);
            onResult(
              res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
            );
          })
        }
      />
    </li>
  );
}
