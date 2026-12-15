"use client";

import { useState, useTransition } from "react";
import { Bookmark, X } from "lucide-react";
import { Button, FormMessage } from "@huntloop/ui";
import type { SavedView, SavedViewPage } from "../../../lib/data/saved-views";
import { deleteSavedViewAction, saveViewAction } from "./saved-view-actions";

/**
 * ML-25 — a person's own named filters on a table screen.
 *
 * The screen owns its filter state; this only stores a copy under a name and
 * hands it back. Applying a view calls `onApply`, which must accept only
 * values the screen already renders (the state is re-validated on save and
 * again by the screen's own parsers).
 */
export function SavedViews<S extends Record<string, unknown>>({
  org,
  page,
  views: initial,
  current,
  onApply,
}: {
  org: string;
  page: SavedViewPage;
  views: SavedView[];
  current: S;
  onApply: (state: S) => void;
}) {
  const [views, setViews] = useState(initial);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      const res = await saveViewAction(org, { page, name, state: current });
      if (!res.ok) return setError(res.error);
      setViews((v) => [...v, res.data!].sort((a, b) => a.name.localeCompare(b.name)));
      setNaming(false);
      setName("");
    });

  const remove = (id: string) =>
    start(async () => {
      setError(null);
      const res = await deleteSavedViewAction(org, id);
      if (!res.ok) return setError(res.error);
      setViews((v) => v.filter((x) => x.id !== id));
    });

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="saved-views">
      <Bookmark className="size-4 text-fg-muted" strokeWidth={1.75} aria-hidden />
      {views.length === 0 && !naming && <span className="text-caption text-fg-muted">No saved views</span>}
      {views.map((v) => (
        <span key={v.id} className="inline-flex items-center rounded-control border border-line-subtle text-caption">
          <button
            type="button"
            className="hl-focusable rounded-l-full px-2.5 py-1 text-fg hover:bg-hover"
            onClick={() => onApply(v.state as S)}
          >
            {v.name}
          </button>
          <button
            type="button"
            aria-label={`Delete the view ${v.name}`}
            className="hl-focusable rounded-r-full px-1.5 py-1 text-fg-muted hover:text-fg"
            disabled={pending}
            onClick={() => remove(v.id)}
          >
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}
      {naming ? (
        <form
          className="inline-flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            aria-label="Name for this view"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hot, this quarter"
            className="hl-focusable h-7 w-44 rounded-control border border-line bg-surface px-2 text-caption text-fg"
          />
          <Button size="sm" type="submit" disabled={pending || !name.trim()}>
            Save
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setNaming(false)}>
            Cancel
          </Button>
        </form>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setNaming(true)}>
          Save this view
        </Button>
      )}
      {error && <FormMessage result={{ ok: false, error }} className="w-full" />}
    </div>
  );
}
