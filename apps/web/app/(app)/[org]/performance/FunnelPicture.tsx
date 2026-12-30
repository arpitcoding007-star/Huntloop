import { funnelShape } from "../../../../lib/pictures/funnel-shape";

/**
 * The period's funnel: one bar per step, to one scale, with a mark where the
 * period before stood.
 *
 * No step-to-step percentages: the counts are events in the period, not one
 * group followed through it, so "39 found, 34 contacted" is not 87% of anything.
 * The rates that are about one group sit in the card beside it.
 */
export interface FunnelStage {
  key: string;
  label: string;
  value: number;
  before: number;
}

export function FunnelPicture({ stages }: { stages: readonly FunnelStage[] }) {
  /* One scale for both periods, or the marks would not be comparable with the bars. */
  const shape = funnelShape([...stages.map((s) => s.value), ...stages.map((s) => s.before)]);
  const width = (v: number, i: number) => (v > 0 ? `${shape[i]!.own}%` : "3px");
  return (
    <>
      <ol data-testid="funnel" className="grid gap-y-3">
        {stages.map((s, i) => (
          <li key={s.key} className="grid min-h-8 grid-cols-[6.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-3 @2xl:grid-cols-[7.5rem_minmax(0,1fr)_3rem]">
            <span className="text-ui text-fg-secondary">{s.label}</span>
            <span className="relative block h-6" title={`${s.value} now, ${s.before} in the period before`}>
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 rounded-r-sm ${s.value > 0 ? "bg-brand-vivid" : "bg-surface-active"}`}
                style={{ width: width(s.value, i) }}
              />
              {s.before > 0 && (
                <span
                  aria-hidden
                  className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-fg ring-2 ring-surface"
                  style={{ left: width(s.before, i + stages.length) }}
                />
              )}
            </span>
            <span className={`hl-tabular text-right text-lead font-semibold ${s.value > 0 ? "text-fg" : "text-fg-muted"}`}>
              {s.value}
              <span className="sr-only">, {s.before} in the period before</span>
            </span>
          </li>
        ))}
      </ol>
      {stages.some((s) => s.before > 0) && (
        <p className="mt-4 flex items-center gap-2 text-caption text-fg-muted">
          <span aria-hidden className="h-4 w-0.5 rounded-full bg-fg" /> Where the period before stood
        </p>
      )}
    </>
  );
}
