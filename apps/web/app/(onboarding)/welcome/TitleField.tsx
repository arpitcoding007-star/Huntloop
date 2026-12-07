"use client";

import { useId, useMemo, useState } from "react";
import { ROLE_OPTIONS, type UserRole } from "../../../lib/onboarding/steps";
import {
  DEPARTMENTS,
  DEPARTMENT_LABELS,
  MAX_TITLE_CHARS,
  SENIORITIES,
  SENIORITY_LABELS,
  readTitle,
  searchTitles,
  type Department,
  type Seniority,
} from "../../../lib/onboarding/profile-taxonomy";

const FIELD =
  "hl-focusable mt-1.5 h-10 w-full rounded-md border border-line bg-field px-3 text-body text-fg placeholder:text-fg-muted transition-[border-color,background-color] duration-(--hl-duration-fast) ease-out-hl hover:border-line-strong focus:bg-surface";
const SELECT =
  "hl-focusable mt-1 h-9 w-full rounded-md border border-line bg-field px-2.5 text-ui text-fg hover:border-line-strong";
const LABEL = "block text-micro font-semibold tracking-label text-fg-muted uppercase";

/**
 * Job title, with search over common titles and anything typed accepted.
 *
 * Department, seniority and the Home layout are read from the title in code
 * (`readTitle`, no model) and shown as three small selects the person can
 * correct. A field they change stops following the title. Nothing chosen here
 * limits what they can open later.
 */
export function TitleField({
  initialTitle = "",
  initialRole = null,
  error,
  onTitleChange,
}: {
  initialTitle?: string;
  initialRole?: UserRole | null;
  error?: string;
  onTitleChange?: (title: string) => void;
}) {
  const id = useId();
  const listId = `${id}-titles`;
  const [title, setTitle] = useState(initialTitle);
  const [open, setOpen] = useState(false);
  /* The derived fields wait until the title is settled: half a word reads as "something else". */
  const [settled, setSettled] = useState(Boolean(initialTitle));
  const [active, setActive] = useState(-1);
  const [department, setDepartment] = useState<Department | "" | null>(null);
  const [seniority, setSeniority] = useState<Seniority | "" | null>(null);
  const [focus, setFocus] = useState<UserRole | null>(initialRole);

  const suggestions = useMemo(() => searchTitles(title), [title]);
  const reading = useMemo(() => readTitle(title), [title]);
  /* null means "follow the title"; a value means the person picked it. */
  const shownDepartment = department ?? (reading.department === "other" ? "" : (reading.department ?? ""));
  const shownSeniority = seniority ?? reading.seniority ?? "";
  const shownFocus = focus ?? reading.focus;
  const typed = title.trim().length > 0 && settled;
  const showList = open && suggestions.length > 0 && !(suggestions.length === 1 && suggestions[0] === title);

  const update = (value: string) => {
    setTitle(value);
    onTitleChange?.(value);
  };
  const choose = (value: string) => {
    update(value);
    setSettled(true);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className="max-w-2xl space-y-3">
      <div className="relative max-w-md">
        <label htmlFor={`${id}-title`} className={LABEL}>
          Your job title
        </label>
        <input
          id={`${id}-title`}
          name="jobTitle"
          required
          maxLength={MAX_TITLE_CHARS}
          value={title}
          autoComplete="organization-title"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : `${id}-help`}
          placeholder="Founder, Procurement Manager, Recruiter…"
          className={FIELD}
          onChange={(e) => {
            update(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setOpen(true);
            setSettled(false);
          }}
          onBlur={() =>
            setTimeout(() => {
              setOpen(false);
              setSettled(true);
            }, 120)
          }
          onKeyDown={(e) => {
            if (!showList) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % suggestions.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              choose(suggestions[active]!);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {showList && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-(--hl-z-popover) mt-1 max-h-64 w-full overflow-auto rounded-md border border-line bg-surface py-1 shadow-lg"
          >
            {suggestions.map((s, i) => (
              <li
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={[
                  "cursor-pointer px-3 py-1.5 text-ui",
                  i === active ? "bg-brand-surface text-brand-text" : "text-fg hover:bg-hover",
                ].join(" ")}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(s);
                }}
              >
                {s}
              </li>
            ))}
          </ul>
        )}
        {error ? (
          <p id={`${id}-error`} role="alert" className="mt-1.5 text-ui text-danger">
            {error}
          </p>
        ) : (
          <p id={`${id}-help`} className="mt-1.5 text-caption text-fg-muted">
            Pick one or type your own. Every part of Huntloop stays open whatever you choose.
          </p>
        )}
      </div>

      {typed && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={`${id}-dept`} className={LABEL}>
              Department
            </label>
            <select
              id={`${id}-dept`}
              name="department"
              value={shownDepartment}
              onChange={(e) => setDepartment(e.target.value as Department | "")}
              className={SELECT}
            >
              <option value="">Not sure</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {DEPARTMENT_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-seniority`} className={LABEL}>
              Seniority
            </label>
            <select
              id={`${id}-seniority`}
              name="seniority"
              value={shownSeniority}
              onChange={(e) => setSeniority(e.target.value as Seniority | "")}
              className={SELECT}
            >
              <option value="">Not sure</option>
              {SENIORITIES.map((s) => (
                <option key={s} value={s}>
                  {SENIORITY_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-focus`} className={LABEL}>
              Home leads with
            </label>
            <select
              id={`${id}-focus`}
              name="role"
              value={shownFocus}
              onChange={(e) => setFocus(e.target.value as UserRole)}
              className={SELECT}
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <p className="text-caption text-fg-muted sm:col-span-3" aria-live="polite">
            {ROLE_OPTIONS.find((o) => o.value === shownFocus)?.description} Filled in from your title; change anything that is wrong.
          </p>
        </div>
      )}
      {!typed && <input type="hidden" name="role" value={shownFocus} />}
    </div>
  );
}
