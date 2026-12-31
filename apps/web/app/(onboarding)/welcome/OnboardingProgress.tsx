"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { VISIBLE_STEPS } from "../../../lib/onboarding/steps";

/** Per-tab memory of the furthest step reached, keyed by workspace. */
const FURTHEST_KEY = (org: string) => `huntloop.onboarding.furthest.${org}`;

/**
 * The five steps a person is asked to do, and where they are in them.
 *
 * ── Why five and not eight ───────────────────────────────────────────────
 *
 * `building`, `review` and `done` are real steps in `0024`'s column and are
 * deliberately absent here. Building is a progress screen, review is the
 * payoff, and neither is work the user has to get through — showing "step 6 of
 * 8" on the screen that hands somebody their first three qualified companies
 * would frame the reward as more homework.
 *
 * ── Which steps are links ────────────────────────────────────────────────
 *
 * Going *back* has to be possible: §77 Principle 7 gives the user control over
 * the ICP and the sources, and a wizard you can only move forward through
 * quietly removes that. Going forward is offered only as far as this tab has
 * already been — each step consumes the previous one's output, so a jump past
 * that would recommend sources from a profile that does not exist yet. Without
 * that memory, going back to "You" turned every later step into plain text and
 * the only way forward was to answer everything again.
 *
 * ── "Finish later" ───────────────────────────────────────────────────────
 *
 * Available on every step once the workspace exists. The workspace does not
 * require a finished setup — its layout shows what is missing and what that
 * blocks — so holding somebody in the wizard protects nothing.
 *
 * The org travels in the query string, so a back-link that dropped it would
 * bounce the user to the step that creates a workspace they already have.
 */
export function OnboardingProgress() {
  const pathname = usePathname();
  const params = useSearchParams();
  const org = params.get("org");

  /* The first-job fork is not one of the five, and only one of its answers
     leads into them — a bar there would be a promise of steps most people
     never see. It has its own way back. */
  /* The redesign's two screens (About you, objectives) carry their own
     "1 of 2" caption; a five-step bar over a two-screen flow would promise
     steps nobody is asked (SPEC §3). The bar stays for the detailed profile
     screens, which Discover still links to. */
  const fork = pathname === "/welcome/start" || pathname === "/welcome" || pathname === "/welcome/objectives";

  const current = Math.max(
    0,
    VISIBLE_STEPS.findIndex((s) => s.href === pathname),
  );

  // A path outside the five — `/welcome/building` or `/welcome/review` — is
  // past the last of them, not before the first. Rendering it as "step one"
  // would walk the bar backwards at the moment of success.
  const beyond = !VISIBLE_STEPS.some((s) => s.href === pathname);

  /* Beyond the five, "back" is the last of them — sources — which is where
     the building screen's own "change the profile" buttons already point. */
  const here = beyond ? VISIBLE_STEPS.length - 1 : current;

  /* Storage can throw (private windows, blocked site data); the bar then
     behaves as it did before this existed, which is correct, just shorter. */
  const [furthest, setFurthest] = useState(here);
  useEffect(() => {
    if (!org) {
      setFurthest(here);
      return;
    }
    let stored = -1;
    try {
      stored = Number(sessionStorage.getItem(FURTHEST_KEY(org)) ?? -1);
    } catch {
      /* Unavailable storage: fall back to the current step. */
    }
    const next = Math.max(here, Number.isFinite(stored) ? stored : -1);
    setFurthest(next);
    try {
      sessionStorage.setItem(FURTHEST_KEY(org), String(next));
    } catch {
      /* Unavailable storage: fall back to the current step. */
    }
  }, [org, here]);

  const previous = beyond
    ? VISIBLE_STEPS[VISIBLE_STEPS.length - 1]
    : current > 0
      ? VISIBLE_STEPS[current - 1]
      : null;

  /* The redesign's two screens: which of the two. Each has its own words, so these are only dots. */
  if (fork) {
    if (pathname === "/welcome/start") return null;
    const at = pathname === "/welcome" ? 1 : 2;
    return (
      <div role="img" aria-label={`Step ${at} of 2`} className="absolute top-7 left-1/2 flex -translate-x-1/2 gap-2">
        {[1, 2].map((n) => (
          <i key={n} className={`size-2 rounded-full ${n <= at ? "bg-brand-vivid" : "bg-(--hl-btn-neutral-hover)"}`} />
        ))}
      </div>
    );
  }

  return (
    <nav aria-label="Setup progress" className="absolute top-3 left-1/2 w-max max-w-[calc(100vw-160px)] -translate-x-1/2">
      <ol className="flex items-center justify-center">
        {VISIBLE_STEPS.map((step, i) => {
          const done = beyond || i < current;
          const active = !beyond && i === current;
          /* A later step this tab has already reached: a link, but not drawn
             as done, because being there once is not finishing it. */
          const reachable = done || (!active && i <= furthest);
          const dot = (
            <>
              <i aria-hidden className={`size-2 rounded-full ${done || active ? "bg-brand-vivid" : "bg-(--hl-btn-neutral-hover)"}`} />
              <span className="sr-only">
                {step.label}
                {done ? ", done" : ""}
              </span>
            </>
          );
          return (
            <li key={step.step}>
              {/* Every step carries the org, the first one included: without it
                  `/welcome` reads a returning person as one who has answered. */}
              {reachable ? (
                <Link href={hrefFor(step.href, org)} title={step.label} className="hl-focusable grid h-10 w-6 place-items-center rounded-control">
                  {dot}
                </Link>
              ) : (
                <span title={step.label} aria-current={active ? "step" : undefined} className="grid h-10 w-6 place-items-center">
                  {dot}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {(previous || org) && (
        <div className="c-sm flex items-center justify-center gap-x-5 whitespace-nowrap">
          {previous && (
            <Link href={hrefFor(previous.href, org)} className="hl-focusable hl-hit rounded-sm font-semibold text-brand-text hover:underline">
              Back
            </Link>
          )}
          {/* Everything so far is saved step by step, so leaving loses nothing;
              Today's setup card leads back to the step still open. */}
          {org && (
            <Link href={`/${encodeURIComponent(org)}/dashboard`} className="hl-focusable hl-hit rounded-sm font-semibold text-brand-text hover:underline">
              Finish later
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}

function hrefFor(path: string, org: string | null): string {
  return org ? `${path}?org=${encodeURIComponent(org)}` : path;
}
