import { headers } from "next/headers";
import { ClosingMark } from "./ClosingMark";
import { fitScript, HERO_FIT, LOOP_FIT } from "./fit-script";
import { FlowStage } from "./FlowStage";
import { Help } from "../_home/Help";
import { helpItems } from "../_home/help-items";
import { LIVE } from "../_home/live";
import { SiteFooter, SiteHeader } from "../_site/SiteChrome";
import { homeStructuredData, jsonLdText } from "../../../lib/machine-readable";
import { siteUrl } from "../../../lib/site-url";
import type { ContinueTarget } from "../../../lib/data/destination";
import { Approval } from "./Approval";
import { Connects } from "./Connects";
import { Everything } from "./Everything";
import { Funnel } from "./Funnel";
import { Proof } from "./Proof";
import { Reasons } from "./Reasons";
import { StartLink } from "./StartLink";
import { Trust } from "./Trust";
import { CatchHero } from "./CatchHero";
import { LoopSection } from "./LoopHero";
import "../_home/home.css";
import "./flow.css";
import "./v3.css";
import "./catch.css";
import "./trust.css";
import "./reasons.css";

/**
 * The home page (third pass, design/mockups/landing/PLAN.md, 8 Dec 2026):
 * minimal, with room to breathe and a story, told by one real piece of the
 * product per screen instead of paragraphs:
 *
 *   hero          what is it?                      (one lead caught, written, approved, CatchHero.tsx)
 *   how           how does it work?                (the loop as the picture, LoopHero.tsx)
 *   problem       from everyone to the few          (the funnel)
 *   reasons       why them, why now, why this person? (the six, each a different kind, Reasons.tsx)
 *   proof         why believe a reason?             (a why-now card)
 *   approve       who sends?                        (a draft waiting for you)
 *   trust         why trust it over time?           (memory with its authors, a tested change, Trust.tsx)
 *   features      what does it do?                  (six groups)
 *   connects      who is it for?                    (what it connects, and what not)
 *   faq           fair questions
 *   closing       start
 *
 * The hero fills the first screen; each section below it is as tall as what
 * it holds, and the page scrolls normally (flow.css). Every company is invented, the
 * loop's numbers are labelled as an example, nothing is priced, and what is
 * not switched on says so (`LIVE`).
 *
 * Earlier passes are in git history: the first version at c612183, the
 * second (sieve, bento loop, tiles, audiences, compare) at feb7c3d.
 */
export async function HomeV2({ next }: { next: ContinueTarget | null }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <div className="hm v2 v3p flow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(homeStructuredData(siteUrl().toString(), helpItems(LIVE))) }} />
      <SiteHeader next={next} home />
      <main id="main">
        <CatchHero next={next} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: fitScript(HERO_FIT) }} />
        <LoopSection />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: fitScript(LOOP_FIT) }} />
        <Funnel />
        <Reasons />
        <Proof />
        <Approval />
        <Trust />
        <Everything />
        <Connects />
        <Faq />
        <Closing next={next} />
      </main>
      <SiteFooter home />
      <FlowStage />
    </div>
  );
}

function Faq() {
  return (
    <section className="v3" id="faq">
      <Help
        items={helpItems(LIVE)}
        intro={
          <>
            <h2 className="rise">Fair questions.</h2>
            <p className="lead mt-4">How Huntloop works, what it will and will not do, and what is switched on today.</p>
          </>
        }
      />
    </section>
  );
}

function Closing({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="v3 v3end">
      <div className="f">
        <div className="v3end-t">
          <h2>
            Find the companies with a reason
            <br /> to hear from you.
          </h2>
          <p className="lead">
            {LIVE
              ? "Create a workspace, set up your profile and see who has a reason to hear from you."
              : "Create a workspace and set up your profile. Research begins when live services are switched on."}
          </p>
          <div className="row wrap">
            <StartLink next={next} />
            <a className="btn s" href="#top">
              See it work
            </a>
          </div>
        </div>
        {/* The mark, large: the loop draws itself in and closes on its dot. */}
        <ClosingMark />
      </div>
    </section>
  );
}
