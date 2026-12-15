import { cn } from "../utils/cn";

export interface EvidenceCounts {
  fact: number;
  inference: number;
  unknown: number;
}

const PARTS = [
  { key: "fact", one: "fact", many: "facts", fill: "bg-success" },
  { key: "inference", one: "inference", many: "inferences", fill: "bg-ai" },
  /* An open outline, not a third fill: an unknown is a gap, not a finding. */
  { key: "unknown", one: "unknown", many: "unknown", fill: "border-2 border-dashed border-line-strong" },
] as const;

/** "2 facts, 1 inference, 2 unknown". The bar's words. */
export function evidenceWords(c: EvidenceCounts): string {
  const said = PARTS.filter((p) => c[p.key] > 0).map((p) => `${c[p.key]} ${c[p.key] === 1 ? p.one : p.many}`);
  return said.length > 0 ? said.join(", ") : "No evidence yet";
}

/**
 * How much of a claim's evidence is fact, inference and unknown, to scale.
 * The counts are always said in words too, so colour never carries it alone.
 */
export function EvidenceBar({
  counts,
  size = "sm",
  short = false,
  className,
}: {
  counts: EvidenceCounts;
  size?: "sm" | "lg";
  /** One line for a narrow column: "2 facts of 5". The full words stay for a screen reader and on hover. */
  short?: boolean;
  className?: string;
}) {
  const total = counts.fact + counts.inference + counts.unknown;
  return (
    <div className={className}>
      <div aria-hidden className={cn("flex gap-1", size === "sm" ? "h-2" : "h-9")}>
        {total === 0 ? (
          <span className={cn("w-full bg-surface-active", size === "sm" ? "rounded-full" : "rounded-control")} />
        ) : (
          PARTS.filter((p) => counts[p.key] > 0).map((p) => (
            <span
              key={p.key}
              className={cn("min-w-2", p.fill, size === "sm" ? "rounded-full" : "rounded-control")}
              style={{ flexGrow: counts[p.key], flexBasis: 0 }}
            />
          ))
        )}
      </div>
      {size === "sm" ? (
        short && total > 0 ? (
          <p className="mt-1 text-caption whitespace-nowrap text-fg-muted" title={evidenceWords(counts)}>
            <span aria-hidden>
              {counts.fact} {counts.fact === 1 ? "fact" : "facts"} of {total}
            </span>
            <span className="sr-only">{evidenceWords(counts)}</span>
          </p>
        ) : (
          <p className="mt-1 text-caption text-fg-muted">{evidenceWords(counts)}</p>
        )
      ) : (
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          {PARTS.map((p) => (
            <div key={p.key} className="flex items-center gap-2 text-ui">
              <span aria-hidden className={cn("size-3 shrink-0 rounded-sm", p.fill)} />
              <dt className="order-2 text-fg-secondary">{p.key === "fact" ? "Facts" : p.key === "inference" ? "Inferences" : "Open questions"}</dt>
              <dd className="hl-tabular order-1 font-semibold text-fg">{counts[p.key]}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
