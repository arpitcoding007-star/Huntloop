import { headers } from "next/headers";
import { fitScript, LOOP_FIT } from "./fit-script";
import { FlowStage } from "./FlowStage";
import { Help } from "../_home/Help";
import { helpItems } from "../_home/help-items";
import { BrandMark } from "@huntloop/ui";
import { LIVE } from "../_home/live";
import { SiteFooter, SiteHeader } from "../_site/SiteChrome";
import { homeStructuredData, jsonLdText } from "../../../lib/machine-readable";
import { siteUrl } from "../../../lib/site-url";
import type { ContinueTarget } from "../../../lib/data/destination";
import { Approval } from "./Approval";
import { Connects } from "./Connects";
import { Everything } from "./Everything";
import { Funnel } from "./Funnel";
import { NotLists } from "./NotLists";
import { Reasons } from "./Reasons";
import { StartLink } from "./StartLink";
import { Trust } from "./Trust";
import { CalmHero } from "./CalmHero";
import { LoopSection } from "./LoopHero";
import "../_home/home.css";
import "./flow.css";
import "./v3.css";
import "./trust.css";
import "./reasons.css";

/**
 * The home page (design/calm/mock/4): the mock's first screen, "Reasons, not
 * lists" and closing, with the product's own parts between them, one real
 * piece per section instead of paragraphs:
 *
 *   hero          what is it?                      (one lead from the event to the reply, playing, HeroStory.tsx)
 *   proof         why believe a reason?             (fact, inference, unknown, NotLists.tsx)
 *   how           how does it work?                (the loop as the picture, LoopHero.tsx)
 *   problem       from everyone to the few          (the funnel)
 *   reasons       why them, why now, why this person? (the six, each a different kind, Reasons.tsx)
 *   approve       who sends?                        (a draft waiting for you)
 *   trust         why trust it over time?           (memory with its authors, a tested change, Trust.tsx)
 *   features      what does it do?                  (six groups)
 *   connects      who is it for?                    (what it connects, and what not)
 *   faq           fair questions
 *   closing       start
 *
 * Every company is invented, the loop's numbers are labelled as an example,
 * nothing is priced, and what is not switched on says so (`LIVE`).
 */
export async function HomeV2({ next }: { next: ContinueTarget | null }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <div className="hm v2 v3p flow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(homeStructuredData(siteUrl().toString(), helpItems(LIVE))) }} />
      <SiteHeader next={next} home />
      <main id="main">
        <CalmHero next={next} />
        <NotLists />
        <LoopSection />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: fitScript(LOOP_FIT) }} />
        <Funnel />
        <Reasons />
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
    <section className="s-in pt-[130px] pb-[120px] text-center max-md:py-20">
      <BrandMark aria-hidden className="mx-auto mb-5 size-24 text-fg" />
      <h2 className="s-h2">Start with one company.</h2>
      <p className="s-lead mx-auto mt-3.5 mb-7">Free to begin. Nothing sends without you.</p>
      <StartLink next={next} />
      {!LIVE && <p className="c-sm c-sec mt-6">Set up your profile now. Research begins when live services are switched on.</p>}
      <p className="c-xs c-sec mt-14">Example companies, names and messages.</p>
    </section>
  );
}
