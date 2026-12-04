"use client";

import { useEffect, useRef } from "react";
import { Card, CardBody, CardHeader } from "@huntloop/ui";
import { useCompanionPrefs, type Motion } from "../../../../../lib/companion/prefs";
import { ACTIVITIES, STAGE_H, STAGE_W, paint, type Variant } from "../../../../../lib/companion/sprites";

const VARIANTS: { value: Variant; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

const MOTIONS: { value: Motion; label: string; description: string }[] = [
  { value: "full", label: "Animated", description: "Does something fitting on each page, then rests." },
  { value: "reduced", label: "Reduced", description: "One short animation when a page opens, then still." },
  { value: "still", label: "Still", description: "Never moves." },
];

/** A still of one character, for choosing between them. */
function Portrait({ variant }: { variant: Variant }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) paint(ctx, ACTIVITIES.wave.frames[0]!, variant);
  }, [variant]);
  return (
    <canvas
      ref={ref}
      width={STAGE_W}
      height={STAGE_H}
      aria-hidden
      className="h-12 w-18 [image-rendering:pixelated]"
    />
  );
}

/**
 * The corner companion's settings: on or off, which character, how much it
 * moves, and the one-line tips. Stored in this browser, applied at once.
 */
export function CompanionCard() {
  const [prefs, setPrefs] = useCompanionPrefs();
  const disabled = prefs === null;
  const on = prefs?.on ?? true;

  return (
    <Card id="companion">
      <CardHeader
        title="Companion"
        description="The little character in the corner. Click it for help with the page you are on. Changes apply at once in this browser."
      />
      <CardBody className="divide-y divide-line-subtle py-0">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p id="companion-on" className="text-ui font-medium text-fg">Show the companion</p>
            <p className="text-caption text-fg-muted">Help for each page stays one click away in the corner.</p>
          </div>
          <input
            type="checkbox"
            role="switch"
            aria-labelledby="companion-on"
            checked={on}
            disabled={disabled}
            onChange={(e) => setPrefs({ on: e.target.checked, tucked: false })}
            className="size-4 accent-[var(--hl-brand-vivid)]"
          />
        </div>

        <div className="py-4">
        <fieldset className="min-w-0" disabled={disabled || !on}>
          <legend className="text-ui font-medium text-fg">Character</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {VARIANTS.map((v) => {
              const checked = prefs?.variant === v.value;
              return (
                <label
                  key={v.value}
                  className={[
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-callout border py-2 pr-4 pl-2 transition-colors duration-(--hl-duration-fast)",
                    "has-[:focus-visible]:shadow-[0_0_0_2px_var(--hl-brand-vivid)] has-[:disabled]:cursor-default has-[:disabled]:opacity-60",
                    checked ? "border-brand-vivid bg-brand-surface" : "border-line hover:bg-hover",
                  ].join(" ")}
                >
                  <input
                    type="radio"
                    name="companion-variant"
                    value={v.value}
                    checked={checked}
                    onChange={() => setPrefs({ variant: v.value })}
                    aria-label={v.label}
                    className="sr-only"
                  />
                  <Portrait variant={v.value} />
                  <span className="text-ui font-medium text-fg">{v.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        </div>

        <div className="py-4">
        <fieldset className="min-w-0" disabled={disabled || !on}>
          <legend className="text-ui font-medium text-fg">Animation</legend>
          <p className="text-caption text-fg-muted">If your device asks for reduced motion, Animated behaves like Reduced.</p>
          <div className="mt-3 space-y-2">
            {MOTIONS.map((m) => (
              <label key={m.value} className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="companion-motion"
                  value={m.value}
                  checked={prefs?.motion === m.value}
                  onChange={() => setPrefs({ motion: m.value })}
                  aria-label={m.label}
                  aria-describedby={`companion-motion-${m.value}`}
                  className="mt-0.5 size-4 accent-[var(--hl-brand-vivid)]"
                />
                <span className="min-w-0">
                  <span className="block text-ui text-fg">{m.label}</span>
                  <span id={`companion-motion-${m.value}`} className="block text-caption text-fg-muted">{m.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p id="companion-tips" className="text-ui font-medium text-fg">Page tips</p>
            <p className="text-caption text-fg-muted">A one-line note the first time you open each page in a session.</p>
          </div>
          <input
            type="checkbox"
            role="switch"
            aria-labelledby="companion-tips"
            checked={prefs?.tips ?? true}
            disabled={disabled || !on}
            onChange={(e) => setPrefs({ tips: e.target.checked })}
            className="size-4 accent-[var(--hl-brand-vivid)]"
          />
        </div>

        {on && prefs && (prefs.corner !== "bottom-right" || prefs.tucked) && (
          <div className="py-4">
            <button
              type="button"
              onClick={() => setPrefs({ corner: "bottom-right", tucked: false })}
              className="hl-focusable rounded-md text-ui font-medium text-brand-text hover:underline"
            >
              Put it back in the bottom-right corner
            </button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
