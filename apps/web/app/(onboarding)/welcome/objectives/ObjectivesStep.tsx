"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChartLine, Check, Compass, Globe, PenLine, Search, Store, Upload, UserSearch, type LucideIcon } from "lucide-react";
import { Button } from "@huntloop/ui";
import { OBJECTIVE_OPTIONS, type Objective } from "../../../../lib/onboarding/steps";
import { saveObjectivesAction } from "../actions";
import type { OnboardingChoice } from "../../../../lib/data/consent";
import { ConsentCard } from "./ConsentCard";

const ICONS: Record<string, LucideIcon> = {
  compass: Compass,
  globe: Globe,
  upload: Upload,
  "user-search": UserSearch,
  "pen-line": PenLine,
  "chart-line": ChartLine,
  search: Search,
  store: Store,
};

/**
 * "What do you want to do?" (screens 07–08). Multi-select cards; any number,
 * or none. The answer orders Home and the Onboarding Hub and never hides a
 * feature, which the caption says so nobody picks defensively.
 */
export function ObjectivesStep({
  org,
  initial,
  exchange,
  consent = null,
}: {
  org: string;
  initial: Objective[];
  exchange: boolean;
  /** The visibility choices (0105); null hides the card. */
  consent?: OnboardingChoice[] | null;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<Objective[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [choices, setChoices] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((consent ?? []).map((c) => [c.key, c.granted])),
  );

  const options = OBJECTIVE_OPTIONS.filter((o) => exchange || (o.value !== "buy" && o.value !== "sell"));

  function toggle(value: Objective) {
    setPicked((p) => (p.includes(value) ? p.filter((v) => v !== value) : [...p, value]));
  }

  function submit(objectives: Objective[]) {
    setError(null);
    startTransition(async () => {
      const result = await saveObjectivesAction(org, objectives, consent ? choices : undefined);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(result.data.next);
    });
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="sr-only">What do you want Huntloop to help with?</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {options.map((o) => {
            const on = picked.includes(o.value);
            const Icon = ICONS[o.icon] ?? Compass;
            return (
              <label
                key={o.value}
                className={[
                  "hl-focusable-within relative flex cursor-pointer flex-col gap-1 rounded-lg border p-4 transition-colors duration-(--hl-duration-fast)",
                  on ? "border-brand-border bg-brand-surface" : "border-line bg-surface hover:bg-hover",
                ].join(" ")}
              >
                <input type="checkbox" checked={on} onChange={() => toggle(o.value)} className="sr-only" />
                <span className="flex items-center justify-between">
                  <Icon aria-hidden className={["size-5", on ? "text-brand-text" : "text-fg-muted"].join(" ")} />
                  <span
                    aria-hidden
                    className={[
                      "flex size-5 items-center justify-center rounded border",
                      on ? "border-brand bg-brand text-brand-ink" : "border-line-control",
                    ].join(" ")}
                  >
                    {on && <Check className="size-3.5" />}
                  </span>
                </span>
                <span className={["mt-1 text-ui font-medium", on ? "text-brand-text" : "text-fg"].join(" ")}>{o.label}</span>
                <span className="text-caption leading-normal text-fg-muted">{o.description}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {consent && consent.length > 0 && (
        <ConsentCard
          choices={consent}
          value={choices}
          disabled={pending}
          onChange={(key, granted) => setChoices((c) => ({ ...c, [key]: granted }))}
        />
      )}

      {error && (
        <p role="alert" className="text-ui text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button variant="primary" size="lg" disabled={pending || picked.length === 0} onClick={() => submit(picked)}>
          {pending ? "Opening your workspace…" : "Open my workspace"}
        </Button>
        <button
          type="button"
          disabled={pending}
          onClick={() => submit([])}
          className="hl-focusable rounded-sm text-ui text-fg-muted underline underline-offset-2 hover:text-fg"
        >
          Skip for now
        </button>
        {picked.length > 0 && <span className="text-caption text-fg-muted">{picked.length} picked</span>}
      </div>
    </div>
  );
}
