"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChartLine, Compass, Globe, PenLine, Search, Store, Upload, UserSearch, type LucideIcon } from "lucide-react";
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
 * "What do you want to do?" (screens 07–08). Any number of rows; any number,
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
    <div className="flex flex-col gap-[22px]">
      <fieldset>
        <legend className="sr-only">What do you want Huntloop to help with?</legend>
        <div className="c-list">
          {options.map((o, i) => {
            const Icon = ICONS[o.icon] ?? Compass;
            return (
              <label key={o.value} className="c-li c-li-hover !min-h-[72px] cursor-pointer">
                <span aria-hidden className="c-gi" style={{ background: `var(--hl-tile-${(i % 7) + 1})` }}>
                  <Icon className="size-[18px]" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{o.label}</span>
                  <span className="c-sm c-sec block">{o.description}</span>
                </span>
                <input type="checkbox" checked={picked.includes(o.value)} onChange={() => toggle(o.value)} />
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
        <p role="alert" className="c-body text-danger-text">
          {error}
        </p>
      )}

      <div className="flex flex-col items-center gap-2">
        <Button variant="primary" size="lg" disabled={pending || picked.length === 0} onClick={() => submit(picked)} className="w-[min(440px,100%)]">
          {pending ? "Opening your workspace…" : "Open my workspace"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => submit([])} className="text-brand-text hover:text-brand-text">
          Skip for now
        </Button>
      </div>
    </div>
  );
}
