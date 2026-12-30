import { cn } from "../../utils/cn";
import { TONE_VAR, type ChartTone } from "./shared";

/** Points of a line in a 100 × 100 box. A gap in the data is a gap in the line. */
export function linePath(values: readonly (number | null)[], max: number): string {
  const step = values.length > 1 ? 100 / (values.length - 1) : 0;
  let pen = "M";
  return values
    .map((v, i) => {
      if (v === null) {
        pen = "M";
        return "";
      }
      const at = `${pen}${(i * step).toFixed(2)} ${(100 - (max > 0 ? (v / max) * 100 : 0)).toFixed(2)}`;
      pen = "L";
      return at;
    })
    .join("");
}

/**
 * The shape of a figure over time, without a scale: it always sits beside the
 * figure it belongs to, which carries the value. Hidden from screen readers
 * for the same reason.
 */
export function Sparkline({ values, tone = "found", className }: { values: readonly (number | null)[]; tone?: ChartTone; className?: string }) {
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  if (values.length < 2 || max === 0) return null;
  return (
    <svg aria-hidden viewBox="0 -4 100 108" preserveAspectRatio="none" className={cn("block h-7 w-full overflow-visible", className)}>
      <path
        d={linePath(values, max)}
        fill="none"
        stroke={TONE_VAR[tone]}
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
