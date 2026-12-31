"use client";

import { Group, SwitchRow } from "@huntloop/ui";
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
    <Group title="Who can find you" note="Each is off until you turn it on, and you can change any of them later in Settings, Your data & visibility. People and lists you import always stay private to your workspace.">
      {choices.map((c) => (
        <SwitchRow key={c.key} label={c.label} hint={c.description} checked={value[c.key] === true} disabled={disabled} onChange={(on) => onChange(c.key, on)} />
      ))}
    </Group>
  );
}
