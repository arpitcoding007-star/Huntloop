import { funnelShape } from "../../../../lib/pictures/funnel-shape";

export interface FunnelStage {
  key: string;
  label: string;
  value: number;
  /** Against the previous period, in words. */
  change?: string;
}

/**
 * The period's counts as one narrowing shape. It replaced seven number cards
 * (owner, 15 Dec 2026).
 *
 * These are events in the window, not one group followed through it: somebody
 * contacted this month may have been found last month. So the shape carries no
 * percentage between steps. The rates under it are measured on a real cohort.
 */
export function FunnelPicture({ stages }: { stages: readonly FunnelStage[] }) {
  const shape = funnelShape(stages.map((s) => s.value));
  return (
    <ol data-testid="funnel" className="grid gap-y-3 @3xl:grid-flow-col @3xl:auto-cols-fr">
      {stages.map((s, i) => {
        const { own, next } = shape[i]!;
        return (
          <li
            key={s.key}
            className="grid min-w-0 grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-3 @3xl:flex @3xl:flex-col @3xl:items-stretch"
          >
            <div className="min-w-0 @3xl:order-2 @3xl:mt-3 @3xl:pr-2">
              <div className="flex items-baseline justify-between gap-2 @3xl:block">
                <p className="text-ui text-fg-secondary">{s.label}</p>
                <p className="hl-tabular text-lead leading-6 font-medium text-fg @3xl:text-metric-sm @3xl:leading-7">{s.value}</p>
              </div>
              <p className="text-caption text-fg-muted @3xl:min-h-8">{s.change}</p>
            </div>
            {/* Phone: a bar from the middle out, so the stack itself narrows. */}
            <div aria-hidden className="flex h-9 items-center justify-center @3xl:hidden">
              <span
                className={s.value > 0 ? "h-full rounded-control bg-brand-vivid" : "h-1 w-full rounded-full bg-surface-active"}
                style={s.value > 0 ? { width: `${own}%`, opacity: 1 - i * 0.09 } : undefined}
              />
            </div>
            {/* Wider: each step runs into the next one's height. */}
            <div aria-hidden className="relative hidden h-40 @3xl:block">
              <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-surface-active" />
              {s.value > 0 && (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-brand-vivid" style={{ opacity: 1 - i * 0.09 }}>
                  <path
                    fill="currentColor"
                    d={`M0 ${50 - own / 2} C55 ${50 - own / 2} 45 ${50 - next / 2} 97 ${50 - next / 2} L97 ${50 + next / 2} C45 ${50 + next / 2} 55 ${50 + own / 2} 0 ${50 + own / 2} Z`}
                  />
                </svg>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
