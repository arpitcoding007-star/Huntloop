import { ExternalLink } from "lucide-react";
import { ClaimBadge } from "@huntloop/ui";

/**
 * Proof (PLAN.md §3.2): a still copy of the product's why-now card. A fact
 * carries its source; the guess says it is one. Nothing here is clickable,
 * so nothing here looks it.
 */
const FACTS = [
  ["First finance hire, posted", "Careers page · 3 days ago"],
  ["Month-end on spreadsheets", "Job post, line 14"],
] as const;

export function Proof() {
  return (
    <section className="v3" id="proof">
      <div className="f v3act">
        <div className="hd v3h">
          <h2>
            Every reason
            <br /> comes with proof.
          </h2>
          <p className="lead">A fact has a source. A guess says it is one.</p>
        </div>
        <figure className="v3card v3pad" aria-label="An example reason, with its evidence">
          <p className="v3eye">
            <span className="v3tone" data-tone="hot">
              <i aria-hidden className="v3dot" />
              Hot
            </span>{" "}
            · Halden Health
          </p>
          <p className="pf-t">Hiring its first Head of Finance</p>
          <p className="pf-b">
            Month-end still runs on spreadsheets, and the new hire will be asked to fix it.{" "}
            <ClaimBadge kind="inference" size="md" className="ml-1 align-middle" />
          </p>
          <ul className="pf-l">
            {FACTS.map(([what, source]) => (
              <li key={what}>
                <span className="pf-w">{what}</span>
                <ClaimBadge kind="fact" size="md" />
                <span className="pf-s">{source}</span>
                <ExternalLink aria-hidden size={15} className="pf-x" />
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
