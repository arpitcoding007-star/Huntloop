"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button, ConfirmButton, Field, FormMessage, Input, Select } from "@huntloop/ui";
import { addToListAction, createListAction, deleteListAction, removeFromListAction } from "./actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

/** "New list": a name, then the list's own page. */
export function CreateListForm({ org, live }: { org: string; live: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();

  const create = () =>
    start(async () => {
      setResult(null);
      setError(undefined);
      const res = await createListAction(org, { name });
      if (res.ok) router.push(`/${org}/contacts/lists/${res.data.id}`);
      else {
        setResult({ ok: false, error: res.error });
        setError(res.fieldErrors?.name);
      }
    });

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        create();
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <Field label="New list" error={error} className="min-w-0 flex-1 basis-56">
          {(a) => (
            <Input
              {...a}
              value={name}
              maxLength={80}
              placeholder="e.g. Speakers at SaaStr"
              disabled={!live || pending}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" size="lg" variant="primary" disabled={!live || pending || !name.trim()}>
          {pending ? "Creating…" : "Create list"}
        </Button>
      </div>
      <FormMessage result={result} />
    </form>
  );
}

/** One person's row on a list, with "Take off". */
export function RemoveMemberButton({ org, listId, personId, name }: { org: string; listId: string; personId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-2">
      {error && <span role="alert" className="text-caption text-danger-text">{error}</span>}
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Take ${name} off this list`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await removeFromListAction(org, listId, personId);
            if (res.ok) router.refresh();
            else setError(res.error);
          })
        }
      >
        {pending ? "Removing…" : "Take off"}
      </Button>
    </span>
  );
}

/** Delete the list itself. The people on it are not touched. */
export function DeleteListButton({ org, listId }: { org: string; listId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  return (
    <div className="space-y-2">
      <ConfirmButton
        icon={Trash2}
        label="Delete list"
        confirmLabel="Delete this list"
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const res = await deleteListAction(org, listId);
            if (res.ok) router.push(`/${org}/contacts/lists`);
            else setResult({ ok: false, error: res.error });
          })
        }
      />
      <FormMessage result={result} />
    </div>
  );
}

/** On a person's page: the lists they are on, and "Add to list". */
export function PersonLists({
  org,
  personId,
  personName,
  lists,
  onLists,
  live,
}: {
  org: string;
  personId: string;
  personName: string;
  lists: { id: string; name: string }[];
  onLists: string[];
  live: boolean;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const on = new Set(onLists);
  const current = lists.filter((l) => on.has(l.id));
  const available = lists.filter((l) => !on.has(l.id));

  const run = (action: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      setResult(null);
      const res = await action();
      if (res.ok) {
        setChoice("");
        router.refresh();
      } else setResult({ ok: false, error: res.error ?? "That did not work." });
    });

  return (
    <div className="space-y-3">
      {current.length === 0 ? (
        <p className="text-ui text-fg-muted">Not on any list.</p>
      ) : (
        <ul className="space-y-1.5">
          {current.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 text-ui">
              <Link href={`/${org}/contacts/lists/${l.id}`} className="hl-focusable min-w-0 truncate rounded-sm text-fg hover:underline">
                {l.name}
              </Link>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Take ${personName} off ${l.name}`}
                disabled={!live || pending}
                onClick={() => run(() => removeFromListAction(org, l.id, personId))}
              >
                Take off
              </Button>
            </li>
          ))}
        </ul>
      )}
      {available.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Add to list" className="min-w-0 flex-1 basis-40">
            {(a) => (
              <Select {...a} value={choice} disabled={!live || pending} onChange={(e) => setChoice(e.target.value)}>
                <option value="">Choose a list</option>
                {available.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Button disabled={!live || pending || !choice} onClick={() => run(() => addToListAction(org, choice, personId))}>
            {pending ? "Adding…" : "Add"}
          </Button>
        </div>
      )}
      {lists.length === 0 && (
        <p className="text-caption text-fg-muted">
          No lists yet. <Link href={`/${org}/contacts/lists`} className="hl-focusable rounded-sm text-brand-text hover:underline">Create one</Link>.
        </p>
      )}
      <FormMessage result={result} />
    </div>
  );
}
