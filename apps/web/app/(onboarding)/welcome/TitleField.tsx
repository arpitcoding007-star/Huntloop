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
    <>
      <div className="relative">
        <div className="c-fld">
        <label htmlFor={`${id}-title`}>Your job title</label>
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
          className="hl-focusable"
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
        </div>
        {showList && (
          <ul
            id={listId}
            role="listbox"
            className="absolute inset-x-3 top-[52px] z-(--hl-z-popover) max-h-64 overflow-auto rounded-callout bg-surface p-1.5 shadow-popover"
          >
            {suggestions.map((s, i) => (
              <li
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={[
                  "cursor-pointer rounded-control px-3 py-2 text-body",
                  i === active ? "bg-hover" : "",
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
          <p id={`${id}-error`} role="alert" className="c-sm px-[18px] pb-3 text-danger-text">
            {error}
          </p>
        ) : (
          <p id={`${id}-help`} className="c-xs c-sec px-[18px] pb-2">
            Pick one or type your own. Every part of Huntloop stays open whatever you choose.
          </p>
        )}
      </div>

      {typed && (
        <>
          <div className="c-fld">
            <label htmlFor={`${id}-dept`}>
              Department
            </label>
            <select
              id={`${id}-dept`}
              name="department"
              value={shownDepartment}
              onChange={(e) => setDepartment(e.target.value as Department | "")}
              className="hl-focusable"
            >
              <option value="">Not sure</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {DEPARTMENT_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div className="c-fld">
            <label htmlFor={`${id}-seniority`}>
              Seniority
            </label>
            <select
              id={`${id}-seniority`}
              name="seniority"
              value={shownSeniority}
              onChange={(e) => setSeniority(e.target.value as Seniority | "")}
              className="hl-focusable"
            >
              <option value="">Not sure</option>
              {SENIORITIES.map((s) => (
                <option key={s} value={s}>
                  {SENIORITY_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="c-fld">
            <label htmlFor={`${id}-focus`}>
              Home leads with
            </label>
            <select
              id={`${id}-focus`}
              name="role"
              value={shownFocus}
              onChange={(e) => setFocus(e.target.value as UserRole)}
              className="hl-focusable"
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <p className="c-xs c-sec px-[18px] pb-3.5" aria-live="polite">
            {ROLE_OPTIONS.find((o) => o.value === shownFocus)?.description} Filled in from your title; change anything that is wrong.
          </p>
        </>
      )}
      {!typed && <input type="hidden" name="role" value={shownFocus} />}
    </>
  );
}
