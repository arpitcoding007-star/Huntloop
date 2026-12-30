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
      className={`min-w-0 rounded-lg border border-line-subtle bg-surface shadow-card ${className}`}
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

/** The figures and the line under them, as `MetricExplorer` draws them. */
export function ExplorerBone({ figures }: { figures: number }) {
  return (
    <CardBone className="mt-section p-card">
      <div className="grid grid-cols-2 gap-2 @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none">
        {Array.from({ length: figures }, (_, i) => (
          <InnerBone key={i} className="h-24 @2xl:h-32" />
        ))}
      </div>
      <InnerBone className="mt-6 h-64" />
    </CardBone>
  );
}
