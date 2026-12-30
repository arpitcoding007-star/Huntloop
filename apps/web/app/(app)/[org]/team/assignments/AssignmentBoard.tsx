"use client";

import { sentenceCase } from "../../../../../lib/sentence-case";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  FormMessage,
  List,
  PriorityBadge,
  SectionLabel,
  SegmentBar,
  Select,
} from "@huntloop/ui";
import { UserCheck } from "lucide-react";
import type { Assignment, Member } from "../../../../../lib/data/team";
import { assignOpportunityAction } from "../actions";

/**
 * Assignments — who owns which opportunity.
 *
 * ── Why unassigned work is its own section ───────────────────────────────
 *
 * Because it is the only part of this screen anybody comes here to change. An
 * assignment view that mixes owned and unowned rows in one list makes the
 * question "what is nobody working on?" a scanning exercise, and that question
 * is the reason the screen exists. §14 makes an opportunity a unit of work,
 * and work with no owner is the failure state.
 *
 * Ordering inside each section is priority then recency — the same rule as the
 * opportunity list, so unassigned work is triaged in the order it would be
 * worked rather than in insertion order.
 *
 * Members are named through `profiles` (0007), which is what makes the owner
 * dropdown usable: handing work to a colleague means recognising them in a
 * list, and a list of uuids is a list you cannot choose from. Where a person
 * has supplied no name the address stands in, and the uuid is the last
 * fallback — see `memberLabel` below.
 */
export function AssignmentBoard({
  org,
  assignments,
  members,
  canWrite,
}: {
  org: string;
  assignments: Assignment[];
  members: Member[];
  canWrite: boolean;
}) {
  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);

  const { unassigned, assigned } = useMemo(
    () => ({
      unassigned: assignments.filter((a) => !a.ownerId),
      assigned: assignments.filter((a) => a.ownerId),
    }),
    [assignments],
  );

  return (
    <div className="space-y-section">
      <Workload assignments={assignments} members={members} />

      <FormMessage result={result} />

      <section>
        <SectionLabel>Nobody is working on these</SectionLabel>
        <Card flush className="mt-3">
          {unassigned.length === 0 ? (
            <CardBody>
              <p className="text-ui text-fg-muted">
                Every opportunity has an owner. New ones arrive here as a hunt
                finds them.
              </p>
            </CardBody>
          ) : (
            <List>
              {unassigned.map((a) => (
                <AssignmentRow
                  key={a.id}
                  org={org}
                  assignment={a}
                  members={members}
                  canWrite={canWrite}
                  onResult={setResult}
                />
              ))}
            </List>
          )}
        </Card>
      </section>

      <section>
        <SectionLabel>Assigned</SectionLabel>
        <Card flush className="mt-3">
          {assigned.length === 0 ? (
            <CardBody>
              <EmptyState
                preview="list"
                icon={UserCheck}
                title="Nothing is assigned yet"
                description="Give an opportunity an owner above and it moves here, and its status moves to assigned."
              />
            </CardBody>
          ) : (
            <List>
              {assigned.map((a) => (
                <AssignmentRow
                  key={a.id}
                  org={org}
                  assignment={a}
                  members={members}
                  canWrite={canWrite}
                  onResult={setResult}
                />
              ))}
            </List>
          )}
        </Card>
      </section>
    </div>
  );
}


function AssignmentRow({
  org,
  assignment,
  members,
  canWrite,
  onResult,
}: {
  org: string;
  assignment: Assignment;
  members: Member[];
  canWrite: boolean;
  onResult: (r: { ok: true; message?: string } | { ok: false; error: string }) => void;
}) {
  const [pending, start] = useTransition();

  return (
    <li className="flex flex-wrap items-center gap-3 px-card py-3.5">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/${org}/opportunities/${assignment.id}`}
            className="hl-focusable truncate text-ui font-medium text-fg underline-offset-2 hover:underline"
          >
            {assignment.company}
          </Link>
          <PriorityBadge
            priority={assignment.priority}
            reason={assignment.priorityReason}
          />
          <Badge variant="neutral">{sentenceCase(assignment.status)}</Badge>
        </div>
        {assignment.ownerId && (
          <p className="mt-1 truncate text-caption text-fg-muted">
            {assignment.ownerIsYou
              ? "You"
              : (assignment.ownerName ?? assignment.ownerId)}
          </p>
        )}
      </div>

      {canWrite ? (
        <label className="flex items-center gap-2">
          <span className="sr-only">Owner for {assignment.company}</span>
          <Select
            value={assignment.ownerId ?? ""}
            disabled={pending}
            className="mt-0 h-9 w-[260px]"
            onChange={(e) =>
              start(async () => {
                const res = await assignOpportunityAction(
                  org,
                  assignment.id,
                  // The empty option is "nobody", which is NULL rather than
                  // an empty string the uuid column would reject.
                  e.target.value || null,
                );
                onResult(
                  res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error },
                );
              })
            }
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {memberLabel(m)}
              </option>
            ))}
          </Select>
        </label>
      ) : (
        <Badge variant="neutral">
          {assignment.ownerId ? (assignment.ownerIsYou ? "Yours" : "Assigned") : "Unassigned"}
        </Badge>
      )}
    </li>
  );
}

/**
 * How a member reads in the owner dropdown.
 *
 * "You" first, because the most common assignment is to yourself and reading
 * your own name in a list of colleagues is slower than reading the word. Then
 * the name, then the address, then the id — each step down is a fact the row
 * genuinely has, and nothing is synthesised from the one below it.
 */
const PRIORITY_PARTS = [
  ["hot", "Hot", "bg-hot-dot"],
  ["warm", "Warm", "bg-warm-dot"],
  ["watch", "Watch", "bg-watch-dot"],
  ["ignore", "Ignore", "bg-ignore-dot"],
] as const;

/**
 * Who is carrying what, on one scale: the uneven load, and the pile nobody has
 * taken, are the two things this page is opened to see.
 */
function Workload({ assignments, members }: { assignments: Assignment[]; members: Member[] }) {
  const open = assignments.filter((a) => !["won", "lost", "archived"].includes(a.status));
  const rows = [
    { key: "none", name: "Unassigned", list: open.filter((a) => !a.ownerId) },
    ...members.map((m) => ({ key: m.userId, name: m.isYou ? "You" : (m.name ?? m.email ?? "A teammate"), list: open.filter((a) => a.ownerId === m.userId) })),
  ];
  const most = Math.max(1, ...rows.map((r) => r.list.length));
  return (
    <Card>
      <CardHeader title="Who has what" description="Open opportunities by owner, split by priority." />
      <CardBody>
        <ul className="grid gap-y-3.5">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[7rem_minmax(0,1fr)_2.5rem] items-center gap-x-4 text-ui @2xl:grid-cols-[10rem_minmax(0,1fr)_3rem]">
              <span className={`truncate ${r.key === "none" ? "font-medium text-fg" : "text-fg-secondary"}`}>{r.name}</span>
              <SegmentBar
                className="h-3"
                of={most}
                parts={PRIORITY_PARTS.map(([key, label, className]) => ({ label, className, value: r.list.filter((a) => a.priority === key).length }))}
              />
              <span className="hl-tabular text-right text-lead font-semibold text-fg">{r.list.length}</span>
            </li>
          ))}
        </ul>
        <ul aria-hidden className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-caption text-fg-secondary">
          {PRIORITY_PARTS.map(([key, label, className]) => (
            <li key={key} className="inline-flex items-center gap-2">
              <span className={`size-2.5 rounded-xs ${className}`} /> {label}
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

function memberLabel(member: Member): string {
  if (member.isYou) return "You";
  if (member.name && member.email) return `${member.name} · ${member.email}`;
  return member.name ?? member.email ?? member.userId;
}
