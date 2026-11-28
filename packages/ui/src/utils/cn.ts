type ClassValue =
  | string
  | number
  | null
  | undefined
  | false
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

/** Minimal class joiner — no dependency, no merge magic. */
export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];

  for (const input of inputs) {
    if (!input) continue;

    if (typeof input === "string" || typeof input === "number") {
      out.push(String(input));
    } else if (Array.isArray(input)) {
      const nested = cn(...input);
      if (nested) out.push(nested);
    } else {
      for (const [key, active] of Object.entries(input)) {
        if (active) out.push(key);
      }
    }
  }

  return out.join(" ");
}

/*
 * A component's defaults, with the caller's classes winning where both set
 * the same property.
 *
 * `cn` concatenates; it does not merge. So a component that sets `h-10` and
 * a caller that passes `h-8` both put their class on the element, and which
 * applies is decided by the order Tailwind emits them in — not by who asked
 * last. Thirteen compact selects drew at 40px instead of the 32px they asked
 * for, and the account menu's 12px initials drew at the avatar's default
 * 11px. Here a default is dropped when the caller sets the same property
 * without a variant prefix (`sm:h-8` overrides nothing at the base size).
 *
 * Deliberately small: the groups a component in this package actually sets
 * and a caller actually overrides, not a general Tailwind merge.
 */
const GROUP: [string, RegExp][] = [
  ["size", /^size-/],
  ["h", /^h-/],
  ["w", /^w-/],
  ["mt", /^mt-/],
  ["px", /^px-/],
  ["pr", /^pr-/],
  ["rounded", /^rounded(-|$)/],
  /* A font size: an arbitrary value, Tailwind's own steps, or a type-scale
     token from theme.css. Never a colour (`text-fg-muted`). */
  [
    "fs",
    /^text-(\[\d|(xs|sm|base|lg|micro|caption|ui|body|lead|subhead|section|heading|metric|metric-sm)$)/,
  ],
];
const groupOf = (c: string) => GROUP.find(([, re]) => re.test(c))?.[0];

export function cnOverride(defaults: string, className?: string): string {
  if (!className) return defaults;
  const own = new Set(
    className
      .split(/\s+/)
      .filter((c) => c && !c.includes(":"))
      .map(groupOf)
      .filter(Boolean),
  );
  const kept = defaults.split(/\s+/).filter((d) => {
    const g = groupOf(d);
    return !g || !own.has(g);
  });
  return cn(kept.join(" "), className);
}
