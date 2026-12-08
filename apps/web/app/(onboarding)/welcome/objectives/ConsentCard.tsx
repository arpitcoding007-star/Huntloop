"use client";

import { ShieldCheck } from "lucide-react";
import type { OnboardingChoice } from "../../../../lib/data/consent";

/**
 * The onboarding consent card (migration 0105).
 *
 * Using Huntloop is not consent to be found, so every choice starts off and
 * means one thing each; nothing here is needed to carry on. The wording is
 * the purposes' own, read from the database, so it is the text the history
 * records. Sharing a work email waits for a confirmed address and lives in
 * Settings, where the card points.
 */
export function ConsentCard({
  choices,
  value,
  disabled,
  onChange,
}: {
  choices: OnboardingChoice[];
  value: Record<string, boolean>;
  disabled?: boolean;
  onChange: (key: string, granted: boolean) => void;
}) {
  return (
    <section aria-labelledby="consent-card-title" className="max-w-2xl rounded-lg border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-text" />
        <div>
          <h2 id="consent-card-title" className="text-ui font-semibold text-fg">
            Who can find you
          </h2>
          <p className="mt-1 text-caption leading-normal text-fg-muted">
            Each is off until you turn it on, and you can change any of them later in Settings, Your data &amp; visibility.
            People and lists you import always stay private to your workspace.
          </p>
        </div>
      </div>
      <ul className="mt-4 space-y-3">
        {choices.map((c) => {
          const on = value[c.key] === true;
          const id = `consent-${c.key}`;
          return (
            <li key={c.key} className="flex items-start gap-3">
              <input
                id={id}
                type="checkbox"
                checked={on}
                disabled={disabled}
                onChange={(e) => onChange(c.key, e.target.checked)}
                aria-describedby={`${id}-help`}
                className="hl-focusable mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--color-brand)]"
              />
              <div>
                <label htmlFor={id} className="block cursor-pointer text-ui text-fg">
                  {c.label}
                </label>
                <p id={`${id}-help`} className="text-caption leading-normal text-fg-muted">
                  {c.description}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
