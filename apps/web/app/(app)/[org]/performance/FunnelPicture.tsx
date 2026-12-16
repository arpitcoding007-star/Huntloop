import { funnelShape } from "../../../../lib/pictures/funnel-shape";

export interface FunnelStage {
  key: string;
  label: string;
  value: number;
  /** Against the previous period, in words. */
  change?: string;
}

/**
 * The period's counts as columns, one per step. It replaced seven number
 * cards (owner, 15 Dec 2026), and on 16 Dec a flowing shape that thinned to a
 * hairline after two steps and became rounded bars on a phone.
 *
 * These are events in the window, not one group followed through it: somebody
 * contacted this month may have been found last month. So nothing flows from
 * one column into the next and no percentage sits between them. The rates
 * under the picture are measured on a real cohort.
 *
 * Columns where the card is wide enough for seven names (`@3xl`); a row each
 * below that, with the bar running from the label towards the number.
 */
export function FunnelPicture({ stages }: { stages: readonly FunnelStage[] }) {
  const shape = funnelShape(stages.map((s) => s.value));
  return (
    <ol data-testid="funnel" className="grid gap-y-2 @3xl:grid-cols-7 @3xl:gap-x-4">
      {stages.map((s, i) => {
        const { own } = shape[i]!;
        const on = s.value > 0;
        return (
          <li
            key={s.key}
            className="grid min-h-11 min-w-0 grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-3 @3xl:flex @3xl:flex-col @3xl:items-stretch @3xl:gap-2"
          >
            <div className="min-w-0 @3xl:order-3">
              <p className="text-ui text-fg-secondary">{s.label}</p>
              <p className="text-caption text-fg-muted @3xl:min-h-8">{s.change}</p>
            </div>
            {/* The bar: across on a phone, up in a column. Square ends. */}
            <div aria-hidden className="flex h-3.5 items-center @3xl:order-2 @3xl:h-40 @3xl:items-end">
              <span
                className={`block h-full w-(--hl-col) rounded-r-xs @3xl:h-(--hl-col) @3xl:w-full @3xl:rounded-t-xs @3xl:rounded-r-none ${on ? "bg-brand-vivid" : "bg-surface-active"}`}
                style={{ ["--hl-col" as string]: on ? `${own}%` : "3px" }}
              />
            </div>
            <p className={`hl-tabular text-right text-lead leading-6 font-medium @3xl:order-1 @3xl:text-left @3xl:text-metric-sm @3xl:leading-7 ${on ? "text-fg" : "text-fg-muted"}`}>
              {s.value}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
