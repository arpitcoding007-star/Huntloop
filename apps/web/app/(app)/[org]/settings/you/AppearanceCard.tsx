"use client";

import { ChoiceRow, Group, useThemeChoice, VISION_OPTIONS, useVisionPreference, type VisionPreference } from "@huntloop/ui";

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
  const [theme, setTheme] = useThemeChoice();

  return (
      <Group id="appearance" title="Appearance" plain>
        <div className="c-list p-[18px]">
          <div role="group" aria-label="Theme" className="grid grid-cols-[repeat(2,minmax(0,170px))] gap-[18px]">
            {PICTURES.map((t) => (
              <button key={t.value} type="button" aria-pressed={theme === t.value} onClick={() => setTheme(t.value)} className="hl-focusable flex flex-col items-center gap-2.5 rounded-callout">
                {/* A drawing of each theme, in that theme's own colours whatever the current one is. */}
                <span aria-hidden className="flex aspect-[1.5] w-full gap-[7px] rounded-callout p-[9px]" style={{ background: t.ground, boxShadow: theme === t.value ? "0 0 0 3px var(--hl-brand-vivid)" : "0 0 0 1px var(--hl-hair)" }}>
                  <i className="w-[26%] rounded-[8px]" style={{ background: t.card }} />
                  <span className="flex flex-1 flex-col gap-1.5">
                    <i className="h-[9px] w-[56%] rounded-full" style={{ background: t.ink }} />
                    <i className="flex-1 rounded-[9px]" style={{ background: t.card }} />
                  </span>
                </span>
                <span className="c-sm font-semibold">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </Group>
  );
}

/** A palette for the way a person sees colour. Applies at once, in this browser. */
export function ColourVision() {
  const [vision, setVision] = useVisionPreference();
  return (
      <Group title="Colour vision" note="Changes the colours of status, priority and scores so they stay easy to tell apart. Each also has a word.">
        <div role="radiogroup" aria-label="Colour vision">
          {VISION_OPTIONS.map((option) => (
            <ChoiceRow key={option.value} name="colour-vision" value={option.value} label={option.label} hint={option.description} checked={(vision ?? "default") === option.value} disabled={vision === null} onChange={() => setVision(option.value)}>
              <span aria-hidden className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                {SWATCHES[option.value].map((s) => (
                  <span key={s.label} className="c-xs c-st">
                    <i className="c-dot" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                ))}
              </span>
            </ChoiceRow>
          ))}
        </div>
      </Group>
  );
}

const PICTURES = [
  { value: "light", label: "Light", ground: "#f5f5f7", card: "#ffffff", ink: "#1d1d1f" },
  { value: "dark", label: "Dark", ground: "#000000", card: "#2c2c2e", ink: "#f5f5f7" },
] as const;
