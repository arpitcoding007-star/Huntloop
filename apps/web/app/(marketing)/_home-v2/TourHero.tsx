import Link from "next/link";
import type { ContinueTarget } from "../../../lib/data/destination";
import { StartLink } from "./StartLink";
import { ProductTour } from "./ProductTour";
import "./tour.css";

/**
 * The home page hero, after dub.co (owner approved, 6 Dec 2026): still words
 * over a faint grid, then a notched band whose tabs drive a self-playing tour
 * of the workspace (ProductTour.tsx). In one screen, the window takes what
 * the words leave (snap.css).
 */
export function TourHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="hzd" id="top">
      <div className="f hx">
        <Link href="/changelog" className="ann">
          <span>See what’s new in Huntloop</span>
          <span className="ann-r">Changelog ↗</span>
        </Link>
        <h1>Know who needs you before you reach out</h1>
        <p>
          Huntloop finds the companies with a dated, sourced reason to talk, drafts the first message for your approval,
          and learns from every reply.
        </p>
        <div className="row justify-center">
          <StartLink next={next} />
          <a className="btn s hl-glow hl-glow-q" href="#how">
            See it work
          </a>
          {/* Development only — see app/dev/onboarded/route.ts. `next build`
              inlines NODE_ENV, so this link is dead code in every deployed
              bundle; it must stay a comparison here for that to happen. */}
          {process.env.NODE_ENV === "development" && (
            <Link
              href="/dev/onboarded"
              prefetch={false}
              className="hl-focusable rounded-sm border border-dashed border-line px-2 py-1 text-ui text-fg-muted max-sm:hidden"
            >
              Dev: open onboarded workspace
            </Link>
          )}
        </div>
      </div>
      <div className="band">
        <div className="f">
          <ProductTour />
        </div>
      </div>
    </section>
  );
}
