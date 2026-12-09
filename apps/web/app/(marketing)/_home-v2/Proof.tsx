import { ExternalLink, X } from "lucide-react";
import { ClaimBadge } from "@huntloop/ui";
import { CursorTour, type TourStep } from "./CursorTour";

/**
 * Proof (PLAN.md §3.2): a copy of the product's why-now card. A fact
 * carries its source; the guess says it is one. Nothing here is clickable;
 * a pointer shows how it is read instead (CursorTour): it rests on the
 * first fact, opens its source, reads the second, and points at the guess,
 * which says what it rests on. Then it takes the second fact away, and the
 * guess says it now stands on less (owner, 10 Dec 2026: the "scores you can
 * question" idea from the old Why Huntloop section). The fact comes back as
 * the tour starts again.
 */
const TOUR: TourStep[] = [
  { name: "r1", to: ".pf-l li:nth-child(1)", at: [0.3, 0.55], ms: 1500 },
  { name: "x1", to: ".pf-l li:nth-child(1) .pf-x", ms: 1500, click: true },
  { name: "r2", to: ".pf-l li:nth-child(2)", at: [0.3, 0.55], ms: 1600 },
  { name: "inf", to: ".pf-inf", at: [0.4, 0.6], ms: 2600 },
  { name: "rm", to: ".pf-l li:nth-child(2) .pf-rm", ms: 1300, click: true },
  { name: "gone", to: ".pf-inf", at: [0.4, 0.6], ms: 3000 },
  { name: "", ms: 1400 },
];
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
          <p className="lead">A fact has a source. A guess says what it rests on, so take a fact away and you see what is left.</p>
        </div>
        <CursorTour steps={TOUR}>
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
            <span className="pf-inf">
              <ClaimBadge kind="inference" size="md" className="ml-1 align-middle" />
              <span aria-hidden className="pf-tip">
                <span className="pf-tip-a">A guess, from the two facts below</span>
                <span className="pf-tip-b">Only one fact left: a weaker guess</span>
              </span>
            </span>
          </p>
          <ul className="pf-l">
            {FACTS.map(([what, source]) => (
              <li key={what}>
                <span className="pf-w">{what}</span>
                <ClaimBadge kind="fact" size="md" />
                <span className="pf-s">{source}</span>
                <ExternalLink aria-hidden size={15} className="pf-x" />
                <X aria-hidden size={15} className="pf-rm" />
              </li>
            ))}
          </ul>
        </figure>
        </CursorTour>
      </div>
    </section>
  );
}
