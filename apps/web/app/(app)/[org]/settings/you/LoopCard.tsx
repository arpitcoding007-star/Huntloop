"use client";

import { Card, CardBody, CardHeader } from "@huntloop/ui";
import { LoopMascot } from "../../../../_components/loop/LoopMascot";
import { useDeviceReducedMotion, useLoopPrefs, type LoopMode } from "../../../../../lib/loop/prefs";

const MODES: { value: LoopMode; label: string; description: string }[] = [
  { value: "full", label: "Full motion", description: "Every animation and interaction: Loop works alongside you and reacts to what happens." },
  { value: "reduced", label: "Reduced motion", description: "Only short, meaningful moments, like a check being drawn. Waiting and resting are still pictures." },
  { value: "paused", label: "Paused", description: "Loop freezes where it is until you resume, here or from Loop's own menu." },
  { value: "static", label: "Static", description: "Loop stays visible as a still picture of what is happening. Nothing moves." },
  { value: "hidden", label: "Hidden", description: "No Loop anywhere in Huntloop: no corner, no pictures, nothing running in the background." },
];

/**
 * Loop's settings: how it appears, when the corner shows it, and page tips.
 * Saved in this browser at once and to your account, so they follow you.
 */
export function LoopCard() {
  const [prefs, setPrefs] = useLoopPrefs();
  const deviceReduce = useDeviceReducedMotion();
  const disabled = prefs === null;
  const mode = prefs?.mode ?? "full";
  const shown = mode !== "hidden";

  const choose = (m: LoopMode) =>
    setPrefs(m === "paused" ? { mode: m, resume: mode === "reduced" || mode === "static" ? mode : "full" } : { mode: m, tucked: false });

  return (
    <Card id="loop">
      <CardHeader
        title="Loop"
        description="Huntloop's little detective. It shows the work you start while it runs, and opens help for the page you are on. Saved to your account, so it follows you to other devices."
      />
      <CardBody className="py-0">
        <fieldset className="min-w-0 py-4" disabled={disabled}>
          <legend className="text-ui font-medium text-fg">How Loop appears</legend>
          {deviceReduce && (
            <p className="text-caption text-fg-muted">Your device asks for reduced motion, so Full motion plays as Reduced.</p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {MODES.map((m) => {
              const checked = mode === m.value;
              return (
                <label
                  key={m.value}
                  className={[
                    "flex min-h-11 cursor-pointer items-start gap-3 rounded-callout border p-3 transition-colors duration-(--hl-duration-fast)",
                    "has-[:focus-visible]:shadow-[0_0_0_2px_var(--hl-brand-vivid)] has-[:disabled]:cursor-default has-[:disabled]:opacity-60",
                    checked ? "border-brand-vivid bg-brand-surface" : "border-line hover:bg-hover",
                  ].join(" ")}
                >
                  <input
                    type="radio"
                    name="loop-mode"
                    value={m.value}
                    checked={checked}
                    onChange={() => choose(m.value)}
                    aria-label={m.label}
                    aria-describedby={`loop-mode-${m.value}`}
                    className="mt-0.5 size-4 shrink-0 accent-[var(--hl-brand-vivid)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-ui font-medium text-fg">{m.label}</span>
                    <span id={`loop-mode-${m.value}`} className="block text-caption text-fg-muted">
                      {m.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {mode === "paused" && prefs && (
            <button
              type="button"
              onClick={() => setPrefs({ mode: prefs.resume })}
              className="hl-focusable mt-3 rounded-md text-ui font-medium text-brand-text hover:underline"
            >
              Resume Loop
            </button>
          )}
        </fieldset>

        {shown && (
          <div className="flex items-center gap-4 pb-4">
            {/* What the choice looks like, using the setting itself. */}
            <LoopMascot action="idle" size={96} interactive label="Loop, as it will appear. Click to wave." />
            <p className="text-caption text-fg-muted">Click Loop to say hello.</p>
          </div>
        )}

        <fieldset className="min-w-0 py-4" disabled={disabled || !shown}>
          <legend className="text-ui font-medium text-fg">The corner</legend>
          <div className="mt-3 space-y-2">
            {(
              [
                ["always", "Always", "Loop keeps you company in the corner of every page."],
                ["contextual", "Only when something is happening", "Loop appears while your work runs and for its result, then steps away."],
              ] as const
            ).map(([value, label, description]) => (
              <label key={value} className="flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="loop-presence"
                  value={value}
                  checked={(prefs?.presence ?? "always") === value}
                  onChange={() => setPrefs({ presence: value })}
                  aria-label={label}
                  aria-describedby={`loop-presence-${value}`}
                  className="mt-0.5 size-4 accent-[var(--hl-brand-vivid)]"
                />
                <span className="min-w-0">
                  <span className="block text-ui text-fg">{label}</span>
                  <span id={`loop-presence-${value}`} className="block text-caption text-fg-muted">
                    {description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p id="loop-tips" className="text-ui font-medium text-fg">Page tips</p>
            <p className="text-caption text-fg-muted">A one-line note the first time you open each page in a session.</p>
          </div>
          <input
            type="checkbox"
            role="switch"
            aria-labelledby="loop-tips"
            checked={prefs?.tips ?? true}
            disabled={disabled || !shown}
            onChange={(e) => setPrefs({ tips: e.target.checked })}
            className="size-4 accent-[var(--hl-brand-vivid)]"
          />
        </div>

        {shown && prefs && (prefs.corner !== "bottom-right" || prefs.tucked) && (
          <div className="py-4">
            <button
              type="button"
              onClick={() => setPrefs({ corner: "bottom-right", tucked: false })}
              className="hl-focusable rounded-md text-ui font-medium text-brand-text hover:underline"
            >
              Put Loop back in the bottom-right corner
            </button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
