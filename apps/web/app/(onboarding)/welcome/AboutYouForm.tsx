"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@huntloop/ui";
import type { UserRole } from "../../../lib/onboarding/steps";
import { TitleField } from "./TitleField";
import { saveAboutYou, type AboutYouResult } from "./actions";
import type { ActionResult } from "../../../lib/data/org";

const FIELD =
  "hl-focusable mt-1.5 h-10 w-full rounded-md border border-line bg-field px-3 text-body text-fg placeholder:text-fg-muted transition-[border-color,background-color] duration-(--hl-duration-fast) ease-out-hl hover:border-line-strong focus:bg-surface disabled:opacity-60";
const LABEL = "block text-micro font-semibold tracking-label text-fg-muted uppercase";

/**
 * About you (redesign, screens 04–06): the only form onboarding asks for.
 *
 * The job title is free text with search (0102): any profession, any custom
 * title. Department, seniority and the Home layout are read from it in code
 * and shown for correction; they order Home and never limit access. The company is asked here, once, because the
 * workspace is named after it and research starts from its website. The
 * website is optional, and "No company yet" turns both off (a personal
 * workspace; nothing is blocked).
 */
export function AboutYouForm({
  initialName,
  initialRole = null,
  initialTitle = "",
  initialCompany,
  initialWebsite,
  prefilledFrom,
  isNew = false,
  job,
}: {
  initialName: string;
  initialRole?: UserRole | null;
  initialTitle?: string;
  initialCompany: string;
  initialWebsite: string;
  /** Says where a pre-filled company came from, so it is never presented as typed. */
  prefilledFrom: "email" | "discover" | null;
  isNew?: boolean;
  /** `?job=buy` from /find: the workspace is a buyer's, and opens on its requests. */
  job?: "buy";
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [title, setTitle] = useState(initialTitle);
  const [company, setCompany] = useState(initialCompany);
  const [website, setWebsite] = useState(initialWebsite);
  const [noCompany, setNoCompany] = useState(false);
  /* P1-7: reading the website is a choice, made here, before any model runs. */
  const [readSite, setReadSite] = useState(true);

  const [state, formAction, pending] = useActionState<ActionResult<AboutYouResult> | null, FormData>(
    saveAboutYou,
    null,
  );

  useEffect(() => {
    if (state?.ok) router.push(state.data.next);
  }, [state, router]);

  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const ready = Boolean(name.trim()) && Boolean(title.trim()) && (noCompany || Boolean(company.trim()));

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {isNew && <input type="hidden" name="new" value="1" />}
      {job && <input type="hidden" name="job" value={job} />}

      <div className="max-w-md">
        <label htmlFor="fullName" className={LABEL}>
          Your name
        </label>
        <input
          id="fullName"
          name="fullName"
          required
          maxLength={120}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the screen's first and only task
          autoFocus={!initialName}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Alex Rivera"
          autoComplete="name"
          aria-invalid={errors?.fullName ? true : undefined}
          aria-describedby={errors?.fullName ? "fullName-error" : undefined}
          className={FIELD}
        />
        {initialName && !errors?.fullName && (
          <p className="mt-1.5 text-caption text-fg-muted">From your account.</p>
        )}
        {errors?.fullName && (
          <p id="fullName-error" role="alert" className="mt-1.5 text-ui text-danger">
            {errors.fullName}
          </p>
        )}
      </div>

      <TitleField
        initialTitle={initialTitle}
        initialRole={initialRole}
        error={errors?.jobTitle ?? errors?.role}
        onTitleChange={setTitle}
      />

      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="companyName" className={LABEL}>
            Company
          </label>
          <input
            id="companyName"
            name="companyName"
            maxLength={160}
            value={noCompany ? "" : company}
            disabled={noCompany}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Acme"
            autoComplete="organization"
            aria-invalid={errors?.companyName ? true : undefined}
            aria-describedby={errors?.companyName ? "companyName-error" : undefined}
            className={FIELD}
          />
          {errors?.companyName && (
            <p id="companyName-error" role="alert" className="mt-1.5 text-ui text-danger">
              {errors.companyName}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="website" className={LABEL}>
            Website <span className="font-normal normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id="website"
            name="website"
            inputMode="url"
            autoComplete="url"
            maxLength={2048}
            value={noCompany ? "" : website}
            disabled={noCompany}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="acme.com"
            aria-invalid={errors?.website ? true : undefined}
            aria-describedby={errors?.website ? "website-error" : "website-help"}
            className={FIELD}
          />
          {errors?.website ? (
            <p id="website-error" role="alert" className="mt-1.5 text-ui text-danger">
              {errors.website}
            </p>
          ) : (
            <p id="website-help" className="mt-1.5 text-caption text-fg-muted">
              {prefilledFrom === "email"
                ? "Guessed from your email. "
                : prefilledFrom === "discover"
                  ? "The site you looked up. "
                  : ""}
              {readSite ? "Huntloop reads it in the background while you carry on." : "Kept for your profile. Nothing is read until you ask."}
            </p>
          )}
          {!noCompany && website.trim() && (
            <label className="hl-focusable-within mt-2 flex w-fit cursor-pointer items-center gap-2 text-ui text-fg-secondary">
              <input
                type="checkbox"
                name="readSite"
                checked={readSite}
                onChange={(e) => setReadSite(e.target.checked)}
                className="size-4 accent-[var(--color-brand)]"
              />
              Read my website to fill in my profile (one AI run)
            </label>
          )}
        </div>
      </div>

      <label className="hl-focusable-within flex w-fit cursor-pointer items-center gap-2 text-ui text-fg-secondary">
        <input
          type="checkbox"
          name="noCompany"
          checked={noCompany}
          onChange={(e) => setNoCompany(e.target.checked)}
          className="size-4 accent-[var(--color-brand)]"
        />
        No company yet, or I&rsquo;m exploring on my own
      </label>

      {state && !state.ok && !state.fieldErrors && (
        <p role="alert" className="text-ui text-danger">
          {state.error}
        </p>
      )}

      <Button type="submit" variant="primary" size="lg" disabled={pending || !ready}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
