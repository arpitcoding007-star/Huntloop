import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ContinueTarget } from "../../../lib/data/destination";
import { LeadCard } from "./LeadCard";
import { LoopFlow } from "./LoopFlow";
import { Engine, STAGES, Stage, Tag } from "./loop-parts";
import { StartLink } from "./StartLink";

/**
 * The home hero (owner, 9 Dec 2026: mockup option C, "we can use this and
 * remove the last loop section"). The headline and the call to action, then
 * the product as one picture: the six forward stages, the learning engine
 * under them, the blue lines that carry its decisions back to Discover and
 * Qualify, and the one company that came out of it called out over Qualify.
 * It replaced the self-playing tour and the separate loop section.
 *
 * The loop runs by itself once the page is drawn: each stage glows in turn,
 * the outcomes ride down into the engine, which glows while it learns, and
 * the decisions ride back up (v3.css, "The loop in motion"). Every pulse
 * travels on a line the picture already draws. Only on screen, never under
 * reduced motion.
 *
 * Wide screens get the diagram (LoopFlow.tsx: cards over one SVG of
 * connectors, spanning the frame); tablets and phones get the same
 * parts as a column, with no lines. The counts are an example and the note
 * says so.
 */
/** Tablets and phones: the same parts in reading order, no lines. */
function Stack() {
  return (
    <div className="lp-stack">
      <LeadCard />
      <ol className="lp-grid" aria-label="Forward stages">
        {STAGES.map(([name, count, Icon]) => (
          <Stage key={name} name={name} count={count} Icon={Icon} />
        ))}
      </ol>
      <Tag>
        <ArrowDown aria-hidden size={14} strokeWidth={2.2} />
        Outcomes in
      </Tag>
      <Engine />
      <Tag blue>
        <ArrowUp aria-hidden size={14} strokeWidth={2.2} />
        Better decisions out, to Discover and Qualify
      </Tag>
    </div>
  );
}

export function LoopHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="v3 lh" id="top">
      <div className="f">
        <div className="lh-top">
          <h1>Know who needs you before you reach out.</h1>
          <div className="lh-side">
            <p className="lead">
              Huntloop finds the companies with a dated, sourced reason to talk,
              drafts the first message for your approval, and learns from every
              reply.
            </p>
            <div className="row wrap">
              <StartLink next={next} />
              <a className="btn s" href="#problem">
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
        </div>
        <div className="lh-pic">
          <p className="sr-only">
            How Huntloop works: it discovers, researches and qualifies
            companies, finds the people, reaches out and tracks the replies. The
            outcomes feed a learning engine, which improves Discover and
            Qualify.
          </p>
          <LoopFlow />
          <Stack />
        </div>
        <p className="v3note">
          An example workspace. The names and numbers are illustrative.
        </p>
      </div>
    </section>
  );
}
