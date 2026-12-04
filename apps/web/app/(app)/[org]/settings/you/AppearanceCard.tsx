"use client";

import { Card, CardBody, CardHeader, ThemeToggle, VISION_OPTIONS, useVisionPreference, type VisionPreference } from "@huntloop/ui";

/* The four status colours each palette remaps, as the swatches a person
   compares. Fixed values rather than tokens: a preview of a palette that is
   not applied yet cannot read the live tokens. They are the light theme's
   fills from tokens.css (data-vision blocks); keep the two in step. */
const SWATCHES: Record<VisionPreference, { label: string; color: string }[]> = {
  default: [
    { label: "Confirmed", color: "#2e9e67" },
    { label: "Problem", color: "#c22f36" },
    { label: "Warning", color: "#d9730d" },
    { label: "Watch", color: "#1a63bd" },
  ],
  "red-green": [
    { label: "Confirmed", color: "#0072b2" },
    { label: "Problem", color: "#d55e00" },
    { label: "Warning", color: "#b58100" },
    { label: "Watch", color: "#b0568b" },
  ],
  "blue-yellow": [
    { label: "Confirmed", color: "#00796b" },
    { label: "Problem", color: "#c2185b" },
    { label: "Warning", color: "#e65100" },
    { label: "Watch", color: "#546e7a" },
  ],
};

/**
 * How Huntloop looks in this browser: the theme, and a colour-vision palette.
 *
 * Both are display preferences, stored in a cookie rather than on the
 * account, so they apply the moment they change and need no save button.
 * Every status in the product also carries a word and a shape, so these
 * palettes make colour easier to tell apart rather than being the only cue.
 */
export function AppearanceCard() {
  const [vision, setVision] = useVisionPreference();

  return (
    <Card id="appearance">
      <CardHeader title="Appearance" description="How Huntloop looks in this browser. Changes apply at once." />
      <CardBody className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-ui font-medium text-fg">Theme</p>
            <p className="text-caption text-fg-muted">Follows your device until you pick the other one.</p>
          </div>
          <ThemeToggle />
        </div>

        <fieldset className="min-w-0">
          <legend className="text-ui font-medium text-fg">Colour vision</legend>
          <p className="text-caption text-fg-muted">
            Changes the colours used for status, priority and scores so they stay easy to tell apart.
          </p>
          <div className="mt-3 grid gap-2 @2xl:grid-cols-3">
            {VISION_OPTIONS.map((option) => {
              const checked = (vision ?? "default") === option.value;
              return (
                <label
                  key={option.value}
                  className={[
                    "flex min-h-11 cursor-pointer flex-col gap-2 rounded-callout border p-3 transition-colors duration-(--hl-duration-fast)",
                    "has-[:focus-visible]:shadow-[0_0_0_2px_var(--hl-brand-vivid)]",
                    checked ? "border-brand-vivid bg-brand-surface" : "border-line hover:bg-hover",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="colour-vision"
                      value={option.value}
                      checked={checked}
                      disabled={vision === null}
                      onChange={() => setVision(option.value)}
                      className="size-4 accent-[var(--hl-brand-vivid)]"
                    />
                    <span className="text-ui font-medium text-fg">{option.label}</span>
                  </span>
                  <span className="text-caption text-fg-muted">{option.description}</span>
                  <span className="flex flex-wrap gap-x-3 gap-y-1" aria-hidden>
                    {SWATCHES[option.value].map((s) => (
                      <span key={s.label} className="inline-flex items-center gap-1.5 text-micro text-fg-secondary">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                        {s.label}
                      </span>
                    ))}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </CardBody>
    </Card>
  );
}
