import { cn } from "../../utils/cn";

export interface SegmentPart {
  label: string;
  value: number;
  /** A colour utility naming a token: "bg-hot-dot", "bg-success". */
  className: string;
}

/**
 * One whole split into its parts, as a thin bar: work by priority, jobs by how
 * they ended. `of` sets the length against a larger whole, so several bars in a
 * list compare with each other. The parts are named for a screen reader; next
 * to the bar, the caller writes the figure that matters.
 */
export function SegmentBar({ parts, of, className }: { parts: readonly SegmentPart[]; of?: number; className?: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const whole = Math.max(of ?? total, total);
  const live = parts.filter((p) => p.value > 0);
  return (
    <span className={cn("block h-2 min-w-0 overflow-hidden rounded-full bg-surface-active", className)}>
      <span className="flex h-full gap-0.5" style={{ width: whole > 0 ? `${(total / whole) * 100}%` : 0 }}>
        {live.map((p) => (
          <span key={p.label} title={`${p.label}: ${p.value}`} className={cn("h-full min-w-1 rounded-xs", p.className)} style={{ flexGrow: p.value, flexBasis: 0 }} />
        ))}
      </span>
      <span className="sr-only">{live.map((p) => `${p.value} ${p.label.toLowerCase()}`).join(", ") || "none"}</span>
    </span>
  );
}
