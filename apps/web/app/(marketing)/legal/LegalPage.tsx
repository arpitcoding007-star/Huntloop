import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { ScrollRegion } from "@huntloop/ui";
import { legalIsComplete, missingLegalFacts } from "../../../lib/legal";
import { SitePage } from "../_site/SiteChrome";

/**
 * The chrome every legal page shares (lib/legal.ts LEGAL_PAGES).
 *
 * ── Why the draft banner is loud ─────────────────────────────────────────
 *
 * A half-written policy that looks finished is the failure worth designing
 * against here. Somebody arriving at this page — a reviewer, a customer's
 * procurement team, a regulator — has to be able to tell in one glance
 * whether this document is in force. So the incomplete state is a warning
 * surface at the top, not a footnote, and the page is `noindex` until every
 * `PENDING` in `lib/legal.ts` is filled.
 */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  const missing = missingLegalFacts();

  return (
    <SitePage narrow>

      <h1 className="hl-heading text-fg">
        {title}
      </h1>
      <p className="mt-2 text-ui text-fg-muted">Last updated {updated}</p>

      {!legalIsComplete() && (
        <div className="mt-6 rounded-md border border-warning-border bg-warning-surface p-4">
          <p className="flex items-center gap-2 text-ui font-medium text-warning-text">
            <AlertTriangle className="size-4 shrink-0" strokeWidth={1.75} />
            Draft: not in force
          </p>
          <p className="mt-2 text-ui leading-prose text-fg-secondary">
            Everything below describing what the software does is accurate and
            was checked against the source. {missing.length} fact
            {missing.length === 1 ? "" : "s"} that only the business or its
            lawyers can supply
            {missing.length === 1 ? " is" : " are"} still missing, and
            {missing.length === 1 ? " it is" : " they are"} marked in place
            rather than guessed. This page is excluded from search engines and
            is not linked from the site until they are filled in.
          </p>
        </div>
      )}

      <div className="mt-8 space-y-8">{children}</div>
    </SitePage>
  );
}

/** A plain table for the legal pages: header row, one row per item, scrolls sideways on a phone. */
export function LegalTable({
  label,
  head,
  rows,
}: {
  label: string;
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <ScrollRegion label={label}>
      <table className="mt-2 w-full border-collapse text-left text-ui">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} scope="col" className="py-2 pr-4 font-medium text-fg">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line-subtle align-top">
              {row.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="py-2.5 pr-4 font-medium text-fg-secondary">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="py-2.5 pr-4 text-fg-muted">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

/** An inline link in legal prose. */
export const legalLink = "hl-focusable rounded-sm text-brand-text underline underline-offset-2";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-section leading-7 font-semibold text-fg">{title}</h2>
      <div className="mt-3 space-y-3 text-body leading-[1.7] text-fg-secondary">
        {children}
      </div>
    </section>
  );
}

/**
 * A fact nobody has supplied yet, rendered as a visible gap.
 *
 * Deliberately not a blank, an ellipsis, or a plausible placeholder like
 * "Huntloop Ltd, London". Each of those reads as content. This reads as an
 * absence, which is what it is.
 */
export function Pending({ what, why }: { what: string; why: string }) {
  return (
    <span className="inline-flex flex-col gap-0.5 rounded-sm border border-dashed border-warning-border bg-warning-surface px-2 py-1 align-top">
      <span className="font-mono text-micro font-medium tracking-[0.04em] text-warning-text uppercase">
        Requires legal review: {what}
      </span>
      <span className="text-caption leading-normal text-fg-muted">{why}</span>
    </span>
  );
}

/** A fact if we have it, a visible gap if we do not. */
export function Fact({
  value,
  what,
  why,
}: {
  value: string | null;
  what: string;
  why: string;
}) {
  if (value) return <>{value}</>;
  return <Pending what={what} why={why} />;
}
