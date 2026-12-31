"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@huntloop/ui";
import type { UserRole } from "../../../lib/onboarding/steps";
import { TitleField } from "./TitleField";
import { saveAboutYou, type AboutYouResult } from "./actions";
import type { ActionResult } from "../../../lib/data/org";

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
    <form action={formAction} className="flex flex-col gap-[22px] text-left" noValidate>
      {isNew && <input type="hidden" name="new" value="1" />}
      {job && <input type="hidden" name="job" value={job} />}

      {/* The title's suggestions open over what follows, so this list does not clip. */}
      <div className="c-list !overflow-visible">
        <div className="c-fld">
          <label htmlFor="fullName">Your name</label>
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
            className="hl-focusable"
          />
        </div>
        {errors?.fullName && <Problem id="fullName-error">{errors.fullName}</Problem>}
        <TitleField initialTitle={initialTitle} initialRole={initialRole} error={errors?.jobTitle ?? errors?.role} onTitleChange={setTitle} />
      </div>

      <div>
        <div className="c-list">
          <div className="c-fld">
            <label htmlFor="companyName">Company</label>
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
              className="hl-focusable disabled:opacity-50"
            />
          </div>
          {errors?.companyName && <Problem id="companyName-error">{errors.companyName}</Problem>}
          <div className="c-fld">
            <label htmlFor="website">Website</label>
            <input
              id="website"
              name="website"
              inputMode="url"
              autoComplete="url"
              maxLength={2048}
              value={noCompany ? "" : website}
              disabled={noCompany}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="acme.com, if there is one"
              aria-invalid={errors?.website ? true : undefined}
              aria-describedby={errors?.website ? "website-error" : "website-help"}
              className="hl-focusable disabled:opacity-50"
            />
          </div>
          {errors?.website && <Problem id="website-error">{errors.website}</Problem>}
          {!noCompany && website.trim() && (
            <div className="c-fld">
              <label htmlFor="readSite" className="!w-auto min-w-0 !flex-1">
                Read my website to fill in my profile
                <span className="c-sm c-sec block font-normal">One AI run</span>
              </label>
              <input id="readSite" type="checkbox" role="switch" aria-label="Read my website to fill in my profile (one AI run)" name="readSite" checked={readSite} onChange={(e) => setReadSite(e.target.checked)} className="shrink-0" />
            </div>
          )}
          <div className="c-fld">
            <label htmlFor="noCompany" className="!w-auto min-w-0 !flex-1">
              No company yet, or I’m exploring on my own
            </label>
            <input id="noCompany" type="checkbox" role="switch" name="noCompany" checked={noCompany} onChange={(e) => setNoCompany(e.target.checked)} className="shrink-0" />
          </div>
        </div>
        <p id="website-help" className="c-gf">
          {prefilledFrom === "email" ? "The website is guessed from your email. " : prefilledFrom === "discover" ? "This is the site you looked up. " : ""}
          {readSite ? "Huntloop reads it in the background while you carry on." : "It is kept for your profile. Nothing is read until you ask."}
        </p>
      </div>

      {state && !state.ok && !state.fieldErrors && (
        <p role="alert" className="c-body text-danger-text">
          {state.error}
        </p>
      )}

      <Button type="submit" variant="primary" size="lg" disabled={pending || !ready} className="w-[min(440px,100%)] self-center">
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}

function Problem({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="c-sm px-[18px] pb-3 text-danger-text">
      {children}
    </p>
  );
}
