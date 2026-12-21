"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Undo2 } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, FormMessage } from "@huntloop/ui";
import {
  PERSON_MATCH_REASONS,
  type DuplicatePair,
  type DuplicateSide,
  type PersonMerge,
} from "../../../../../lib/data/duplicate-people.shared";
import { keepPeopleApartAction, mergePeopleAction, undoPersonMergeAction } from "./actions";

type Result = { ok: true; message?: string } | { ok: false; error: string };

/**
 * One pair, one decision. Unlike a company merge there is no confirming step:
 * undo puts everything back, and it is offered in the same place the moment
 * the merge is done.
 */
export function DuplicateReview({
  org,
  pairs,
  more,
  merges,
  canWrite,
}: {
  org: string;
  pairs: DuplicatePair[];
  more: boolean;
  merges: PersonMerge[];
  canWrite: boolean;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  /* The merge just made, so its undo sits beside the message about it. */
  const [last, setLast] = useState<string | null>(null);

  const run = (action: () => Promise<{ ok: true; message?: string; data?: unknown } | { ok: false; error: string }>) =>
    start(async () => {
      setLast(null);
      const res = await action();
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
      const made = res.ok ? (res.data as { mergeId?: string } | undefined)?.mergeId : undefined;
      if (made) setLast(made);
    });

  return (
    <div className="space-y-stack">
      <div aria-live="polite">
        {result && (
          <div className="flex flex-wrap items-center gap-3">
            <FormMessage result={result} />
            {last && merges.some((m) => m.id === last) && (
              <Button size="sm" variant="secondary" icon={Undo2} disabled={pending} onClick={() => run(() => undoPersonMergeAction(org, last))}>
                Undo
              </Button>
            )}
          </div>
        )}
      </div>

      {pairs.length === 0 ? (
        <EmptyState
          preview="list"
          title="No duplicates to review"
          description="When two contacts at one company share a name or a LinkedIn profile, they appear here."
          action={
            <Button variant="secondary" href={`/${org}/contacts`} linkComponent={Link}>
              Back to People
            </Button>
          }
        />
      ) : (
        <ul className="space-y-stack">
          {pairs.map((p) => (
            <li key={p.id}>
              <Card>
                <CardHeader
                  title={p[p.fuller ?? "a"].name}
                  description={
                    <>
                      {PERSON_MATCH_REASONS[p.matchedOn] ?? p.matchedOn}
                      {" · "}
                      <Link href={`/${org}/companies/${p.company.id}`} className="hl-focusable rounded-sm text-brand-text hover:underline">
                        {p.company.name}
                      </Link>
                    </>
                  }
                />
                <CardBody className="space-y-4">
                  <div className="grid gap-3 @2xl:grid-cols-2">
                    {(["a", "b"] as const).map((k) => (
                      <Side
                        key={k}
                        org={org}
                        side={p[k]}
                        fuller={p.fuller === k}
                        canWrite={canWrite}
                        pending={pending}
                        onKeep={() => run(() => mergePeopleAction(org, p[k].id, p[k === "a" ? "b" : "a"].id))}
                      />
                    ))}
                  </div>
                  {canWrite && (
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => keepPeopleApartAction(org, p.a.id, p.b.id))}>
                      These are two different people
                    </Button>
                  )}
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {more && (
        <p role="status" className="text-caption text-fg-muted">
          Showing the first {pairs.length}. More appear as you decide these.
        </p>
      )}

      {merges.length > 0 && (
        <Card>
          <CardHeader title="Merged" description="Undo returns each address, note and deal to the contact it came from." />
          <CardBody>
            <ul className="space-y-3">
              {merges.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 text-ui text-fg">
                    <Link href={`/${org}/contacts/${m.winnerId}`} className="hl-focusable rounded-sm font-medium hover:underline">
                      {m.winner}
                    </Link>
                    <span className="block text-caption text-fg-muted">
                      {[m.loser === m.winner ? null : `With ${m.loser}`, m.company, m.mergedAt.slice(0, 10)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {canWrite && m.canUndo && (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={Undo2}
                      disabled={pending}
                      aria-label={`Undo the merge of ${m.loser} into ${m.winner}`}
                      onClick={() => run(() => undoPersonMergeAction(org, m.id))}
                    >
                      Undo
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

function Side({
  org,
  side,
  fuller,
  canWrite,
  pending,
  onKeep,
}: {
  org: string;
  side: DuplicateSide;
  fuller: boolean;
  canWrite: boolean;
  pending: boolean;
  onKeep: () => void;
}) {
  const facts: [string, React.ReactNode][] = [
    ["Title", side.title],
    [
      "Email",
      side.emails.length > 0 &&
        side.emails.map((e) => (
          <span key={e.value} className="flex flex-wrap items-center gap-x-2">
            <span className="break-all">{e.value}</span>
            {e.verified && (
              <Badge variant="success" size="sm">
                Verified
              </Badge>
            )}
          </span>
        )),
    ],
    ["Phone", side.phones.join(", ")],
    ["LinkedIn", side.linkedin && <span className="break-all">{side.linkedin.replace(/^https?:\/\/(www\.)?/, "")}</span>],
    ["Contact for", side.contactFor > 0 && `${side.contactFor} ${side.contactFor === 1 ? "opportunity" : "opportunities"}`],
  ];
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-md border border-line-subtle bg-canvas p-4" data-testid="duplicate-side">
      <p className="flex flex-wrap items-center gap-2 text-ui font-medium text-fg">
        <Link href={`/${org}/contacts/${side.id}`} className="hl-focusable rounded-sm hover:underline">
          {side.name}
        </Link>
        {fuller && (
          <Badge variant="neutral" size="sm">
            More complete
          </Badge>
        )}
      </p>
      <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-2 text-ui">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-muted">{label}</dt>
            <dd className={value ? "min-w-0 text-fg" : "text-fg-muted"}>{value || "None"}</dd>
          </div>
        ))}
      </dl>
      {canWrite && (
        <Button size="sm" variant={fuller ? "primary" : "secondary"} className="mt-auto self-start" disabled={pending} onClick={onKeep}>
          Same person, keep this one
        </Button>
      )}
    </div>
  );
}
