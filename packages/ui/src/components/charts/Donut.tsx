import { cn } from "../../utils/cn";
import { formatValue, SLOTS, TONE_VAR, type ChartFormat } from "./shared";

export interface DonutPart {
  label: string;
  value: number;
  /** A second fact about the part, under its name: "38 runs". */
  note?: string;
}

/** Past five the slices cannot be told apart, so the rest become one grey part. */
export function foldParts(parts: readonly DonutPart[], keep = SLOTS.length): DonutPart[] {
  const live = parts.filter((p) => p.value > 0);
  if (live.length <= keep) return [...live];
  const rest = live.slice(keep);
  return [...live.slice(0, keep), { label: `${rest.length} others`, value: rest.reduce((s, p) => s + p.value, 0) }];
}

/**
 * One whole and its parts, largest first. The ring gives the shape at a glance
 * and the list beside it carries every value and share, so the picture is
 * hidden from screen readers and nothing depends on telling two hues apart.
 */
export function Donut({ parts, format = "count", center, className }: { parts: readonly DonutPart[]; format?: ChartFormat; center?: string; className?: string }) {
  const shown = foldParts(parts);
  const total = shown.reduce((s, p) => s + p.value, 0);
  if (total <= 0) return null;
  const color = (i: number) => TONE_VAR[SLOTS[i] ?? "rest"];
  let from = 0;
  return (
    <div className={cn("@container", className)}>
      <div className="flex flex-col items-center gap-6 @md:flex-row">
        <div aria-hidden className="relative size-40 shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90">
            {shown.map((p, i) => {
              const share = (p.value / total) * 100;
              const start = from;
              from += share;
              /* A gap of 0.8% between parts, and never a part too thin to see. */
              const drawn = shown.length > 1 ? Math.max(0.6, share - 0.8) : 100;
              return <circle key={p.label} cx="50" cy="50" r="42" pathLength={100} fill="none" stroke={color(i)} strokeWidth="13" strokeDasharray={`${drawn} ${100 - drawn}`} strokeDashoffset={-start} />;
            })}
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-heading leading-7 font-semibold tracking-heading text-fg">{formatValue(total, format)}</span>
            {center && <span className="text-caption text-fg-secondary">{center}</span>}
          </span>
        </div>
        <ul className="grid w-full min-w-0 flex-1 gap-2.5">
          {shown.map((p, i) => (
            <li key={p.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto_3rem] items-baseline gap-x-2.5 text-ui">
              <span aria-hidden className="size-2.5 self-center rounded-xs" style={{ backgroundColor: color(i) }} />
              <span className="min-w-0 text-fg-secondary">
                {p.label}
                {p.note && <span className="ml-1.5 text-caption whitespace-nowrap text-fg-muted">{p.note}</span>}
              </span>
              <span className="hl-tabular text-right font-semibold text-fg">{formatValue(p.value, format)}</span>
              <span className="hl-tabular text-right text-caption text-fg-secondary">{formatValue(p.value / total, "percent")}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
