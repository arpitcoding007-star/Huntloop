/**
 * Shared pieces for the route skeletons (`loading.tsx`) of screens whose
 * shape is not a list: Pipeline, Home and Matches.
 *
 * A skeleton earns its place only if the real page lands where it was. Each
 * `loading.tsx` that uses these mirrors its page's container, gaps and card
 * sizes, so nothing jumps when the content arrives.
 *
 * Every placeholder is `aria-hidden`. The one `role="status"` is `Announce`,
 * so a screen reader hears "Loading…" once rather than once per block.
 */

const PULSE = "animate-pulse motion-reduce:animate-none";

/** The default corner, unless the caller asks for its own (a score ring, a mark). */
const corner = (className: string) => (/(^|\s)rounded-/.test(className) ? "" : "rounded-md");

/** A bar on the page canvas. */
export function Bone({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`${PULSE} ${corner(className)} bg-surface ${className}`} />;
}

/** A bar inside a card, one step darker so it shows against the card. */
export function InnerBone({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`${PULSE} ${corner(className)} bg-surface-active ${className}`} />;
}

/** A card outline with the real card's radius, border and padding. */
export function CardBone({
  children,
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={`c-list min-w-0 ${className}`}
    >
      {children}
    </div>
  );
}

/** The page title and the line under it, as `PageHeader` draws them. */
export function HeaderBone({ title = "w-56", line = "w-80" }: { title?: string; line?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Bone className={`h-9 ${title} max-w-full`} />
      <Bone className={`h-4 ${line} max-w-full`} />
    </div>
  );
}

/** The single live region for the whole skeleton. */
export function Announce() {
  return (
    <span role="status" className="sr-only">
      Loading…
    </span>
  );
}

/** The figures and the days under them, as `MetricExplorer` draws them. */
export function ExplorerBone({ figures }: { figures: number }) {
  return (
    <div aria-hidden className="c-card">
      <div className="c-kps" style={{ gridTemplateColumns: `repeat(${figures}, minmax(0, 1fr))` }}>
        {Array.from({ length: figures }, (_, i) => (
          <InnerBone key={i} className="h-24 rounded-callout max-md:w-[150px] max-md:shrink-0" />
        ))}
      </div>
      <InnerBone className="mt-7 h-8 w-64 max-w-full" />
      <InnerBone className="mt-3 h-5 w-48" />
      <InnerBone className="mt-6 h-[230px]" />
    </div>
  );
}

/** Rows of a list: a mark, two lines, what is at the end. */
export function RowsBone({ rows, plain = false }: { rows: number; plain?: boolean }) {
  return (
    <div aria-hidden className={plain ? "c-plain" : "c-list"}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="c-li">
          <InnerBone className="size-[38px] shrink-0 rounded-tile" />
          <div className="min-w-0 flex-1 space-y-2">
            <InnerBone className={`h-4 ${["w-1/2", "w-2/3", "w-2/5"][i % 3]}`} />
            <InnerBone className={`h-3 ${["w-1/3", "w-1/4", "w-2/5"][i % 3]}`} />
          </div>
          <InnerBone className="h-3 w-10 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** A record: its name, its buttons, a card and a list. */
export function RecordBone() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      <div className="space-y-3">
        <InnerBone className="h-8 w-56 max-w-full" />
        <InnerBone className="h-5 w-72 max-w-full" />
      </div>
      <div className="flex gap-3">
        <InnerBone className="h-11 w-40 rounded-button" />
        <InnerBone className="h-11 w-28 rounded-button" />
      </div>
      <div className="c-card space-y-3">
        <InnerBone className="h-4 w-20" />
        <InnerBone className="h-6 w-2/3" />
        <InnerBone className="h-5 w-5/6" />
      </div>
      <RowsBone rows={3} />
    </div>
  );
}

/** A list and what is open beside it; on a phone, the list. */
export function SplitBone({ title }: { title: string }) {
  return (
    <div className="c-split" data-open="false">
      <div className="c-pane">
        <p aria-hidden className="c-t1 px-3 pb-1">
          {title}
        </p>
        <InnerBone className="mx-3 mt-2 mb-4 h-4 w-40" />
        <InnerBone className="mx-1.5 mb-4 h-11 w-64 rounded-button" />
        <RowsBone rows={9} plain />
      </div>
      <div className="c-pane2">
        <RecordBone />
      </div>
    </div>
  );
}
