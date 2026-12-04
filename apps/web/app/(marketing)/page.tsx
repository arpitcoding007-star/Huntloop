import Link from "next/link";
import { ClosingMark } from "./_home/ClosingMark";
import { Dial } from "./_home/Dial";
import { FindReasons } from "./_home/FindReasons";
import { HeroParticles } from "./_home/HeroParticles";
import { Help } from "./_home/Help";
import { helpItems } from "./_home/help-items";
import { Bento } from "./_home/Bento";
import { SnapToProblem } from "./_home/SnapToProblem";
import { Tiles } from "./_home/Tiles";
import "./_home/home.css";
import "./_home/bento.css";
import "./_home/features.css";
import { homeStructuredData, jsonLdText } from "../../lib/machine-readable";
import { siteUrl } from "../../lib/site-url";
import { continueTarget, resolveVisitorDestination, type ContinueTarget } from "../../lib/data/destination";
import { CREATE, SiteFooter, SiteHeader } from "./_site/SiteChrome";

/**
 * Whether research and sending are switched on in production. Until they are,
 * the page says so beside every demonstration. Set this to true only after a
 * real company has gone through the whole loop there.
 */
const LIVE: boolean = false;

/**
 * The front door, in seven sections: hero, problem, features, how it works,
 * comparison, questions, closing.
 *
 * Rules it keeps:
 *
 *  · Every company on it is invented, and it says so.
 *  · It shows what is built, and says what is not switched on (`LIVE`).
 *  · No pricing (owner, 30 Nov 2026): onboarding comes first. Plan limits
 *    are shown inside the app (Settings → General), where they apply.
 *  · Autonomy is described as it behaves: a person approves every message
 *    until an owner or admin says otherwise.
 *
 * A signed-in visitor sees it too. Redirecting them made the domain itself
 * resolve to their dashboard, so a stale session turned "open huntloop.pro"
 * into an error screen. Their buttons read "Open workspace" instead.
 */
export default async function LandingPage() {
  const next = continueTarget(await resolveVisitorDestination());

  return (
    <div className="hm">
      {/* JSON-LD (ML-17, ML-32): the organisation, the product and every help
          question, in the page's own words. A data block, never executed, so
          the CSP nonce is not needed. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(homeStructuredData(siteUrl().toString(), helpItems(LIVE))) }} />
      <SnapToProblem />
      <SiteHeader next={next} home />
      <main id="main">
        <Hero next={next} />
        <Problem />
        <Features />
        <HowItWorks />
        <Compare />
        <Faq />
        <Closing next={next} />
      </main>
      <SiteFooter home />
    </div>
  );
}


/** The one action on the page: start, or pick up where they are. */
function StartLink({ next, className = "btn" }: { next: ContinueTarget | null; className?: string }) {
  return (
    <Link href={next?.href ?? "/signup"} className={className}>
      {next?.label ?? CREATE}
    </Link>
  );
}

/* ── 1 · Hero ────────────────────────────────────────────────────────────── */

function Hero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="hz" id="top">
      <div className="hzt f">
        <h1>Know who needs you before you reach out.</h1>
        <p>
          Huntloop finds the companies with a reason to hear from you, shows the evidence, and drafts the
          first message.
        </p>
        <div className="row justify-center">
          <StartLink next={next} />
          <a className="btn s" href="#how">
            See how it works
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
      {/* The engine as a picture (design/hero-particles/PLAN.md). The Dial
          that stood here moved to How it works (owner, 5 Dec 2026). */}
      <HeroParticles />
    </section>
  );
}

/* ── 2 · Problem and solution ────────────────────────────────────────────── */

function Problem() {
  return (
    <section id="problem">
      <div className="f w-full">
        <div className="hd">
          <div>
            <h2>Finding companies is easy. Knowing who actually needs you is not.</h2>
            <p className="cap mt-3">The problem</p>
          </div>
          <p className="lead">
            A list gives you names, no timing and no reasons. Huntloop keeps the companies with a dated reason
            and sets the rest aside.
          </p>
        </div>
        <FindReasons />
      </div>
    </section>
  );
}

/* ── 3 · Features and benefits ───────────────────────────────────────────── */

function Features() {
  return (
    <section className="sc alt" id="features">
      <div className="f">
        <div className="hd">
          <div>
            <h2 className="rise">Less guessing. More control.</h2>
            <p className="cap mt-3">Features</p>
          </div>
        </div>
        <Tiles
          note={
            (LIVE ? "Examples are illustrative." : "Examples are illustrative. Built and tested; live services are not on yet.") +
            " Exchange is a preview and switched off."
          }
        />
      </div>
    </section>
  );
}

/* ── 4 · How it works ────────────────────────────────────────────────────── */

function HowItWorks() {
  return (
    <section className="sc" id="how">
      <div className="f">
        <div className="hd">
          <div>
            <h2 className="rise">One loop. Intelligence in motion.</h2>
            <p className="cap mt-3">How it works</p>
          </div>
          <p className="lead">
            One company, from first clue to first reply. Each stage plays in turn, or pick one. The last stage
            waits for you, and every change you approve is tested against a held-back group before it is trusted.
          </p>
        </div>
        <div className="hz-dial">
          <Dial note={LIVE ? "Examples. These companies are invented." : "Invented examples. Built and tested, not live yet."} />
        </div>
        <Bento />
      </div>
    </section>
  );
}

/* ── 5 · Comparison ──────────────────────────────────────────────────────── */

const APPROACHES = [
  ["List tools", "Names that match a filter", "Varies", "Usually written elsewhere"],
  ["Conventional CRM", "Accounts you already have", "Varies", "Templates, in many"],
  ["Huntloop", "Companies that fit, with a reason", "Dated, with its source", "A draft that cites the evidence"],
] as const;
const COLUMNS = ["Approach", "Who to contact", "Why now", "What you send"] as const;

/* Pricing left this page on 30 Nov 2026 (owner): onboarding comes first. The
   comparison stayed, because it answers "why this and not a list?" */
function Compare() {
  return (
    <section className="sc alt" id="compare">
      <div className="f">
        <div className="hd">
          <div>
            <h2 className="rise">Three ways to find customers.</h2>
            <p className="cap mt-3">Compare</p>
          </div>
          <p className="lead">The difference is the reason: who to contact, why now, and what you can say.</p>
        </div>
        <div className="cmp" role="table" aria-label="Three approaches">
          <div role="row">
            {COLUMNS.map((c) => (
              <span key={c} role="columnheader" className="mut">
                {c}
              </span>
            ))}
          </div>
          {APPROACHES.map(([name, ...cells]) => (
            <div key={name} role="row" className={name === "Huntloop" ? "us" : undefined}>
              <b role="rowheader">{name}</b>
              {cells.map((cell, i) => (
                <span key={COLUMNS[i + 1]} role="cell" data-label={COLUMNS[i + 1]}>
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── 6 · Questions ───────────────────────────────────────────────────────── */

function Faq() {
  return (
    <section className="sc" id="faq">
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

/* ── 7 · Closing ─────────────────────────────────────────────────────────── */

function Closing({ next }: { next: ContinueTarget | null }) {
  return (
    /* Centred, the hero's shape, so the page closes on the sentence it
       opened with. It was a two-column block with the mark drawn at 380px on
       the right: alone on the band, the mark read as a stray blob, and the
       call to action sat off the axis every other heading uses. */
    <section className="alt">
      <div className="f end">
        <ClosingMark />
        <h2>Your next opportunity is out there. Find it with Huntloop.</h2>
        <p className="lead">
          {LIVE
            ? "Create a workspace, set up your profile and see who has a reason to hear from you."
            : "Create a workspace and set up your profile. Research begins when live services are switched on."}
        </p>
        <div className="row wrap justify-center">
          <StartLink next={next} />
          <a className="btn s" href="#how">
            Explore the demo
          </a>
        </div>
      </div>
    </section>
  );
}

export const metadata = {
  /* `absolute`: the root layout's template appends "· Huntloop", which on the
     one page whose title already opens with the name read "Huntloop — … ·
     Huntloop" in every tab and search result. */
  title: { absolute: "Huntloop: know who needs you before you reach out" },
  description:
    "Huntloop finds the companies with a reason to hear from you, shows the evidence, and drafts the first message.",
  alternates: { canonical: "/" },
};

/* Dynamic because `resolveDestination` reads cookies: the nav and the hero
   CTA differ for a signed-in visitor, and a cached copy would show one
   visitor's "Continue" button to everybody. */
export const dynamic = "force-dynamic";
