import Link from "next/link";
import { Bento } from "../_home/Bento";
import { ClosingMark } from "../_home/ClosingMark";
import { FindReasons } from "../_home/FindReasons";
import { HeroParticles } from "../_home/HeroParticles";
import { Help } from "../_home/Help";
import { helpItems } from "../_home/help-items";
import { LIVE } from "../_home/live";
import { Limit, Replies, Scores, Tiles, type TileItem } from "../_home/Tiles";
import { USE_CASES } from "../for/use-cases";
import { CREATE, SiteFooter, SiteHeader, type SiteSection } from "../_site/SiteChrome";
import { homeStructuredData, jsonLdText } from "../../../lib/machine-readable";
import { siteUrl } from "../../../lib/site-url";
import type { ContinueTarget } from "../../../lib/data/destination";
import { Audiences, type Audience } from "./Audiences";
import { Memory } from "./Memory";
import { Proof } from "./Proof";
import "../_home/home.css";
import "../_home/bento.css";
import "../_home/features.css";
import "./v2.css";

/** The header and footer link to v2's own sections, in page order. */
export const V2_SECTIONS: readonly SiteSection[] = [
  { hash: "#how", label: "How it works" },
  { hash: "#features", label: "Why Huntloop" },
  { hash: "#for", label: "Who it's for" },
  { hash: "#faq", label: "FAQ" },
];

/**
 * The home page, second version (design/homepage-v2/PROPOSAL.md). Eight
 * sections, each answering the next question a visitor has:
 *
 *   hero          what is it?
 *   problem       why do I need it?
 *   how           how does it work?        (the loop, moved up: story first)
 *   features      why trust it?            (intelligence you can check)
 *   for           is it for me?            (new: the four use cases)
 *   compare       why not a list?
 *   faq           fair questions
 *   closing       start
 *
 * It keeps the first version's rules: every company is invented and says so,
 * it shows what is built and says what is not switched on (`LIVE`), no
 * pricing, and autonomy is described as it behaves.
 *
 * Live at `/` since 5 Dec 2026 (owner approved). The first version is in git
 * history at commit c612183 if it is ever needed again.
 */
export function HomeV2({ next }: { next: ContinueTarget | null }) {
  return (
    <div className="hm v2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(homeStructuredData(siteUrl().toString(), helpItems(LIVE))) }} />
      <SiteHeader next={next} home sections={V2_SECTIONS} />
      <main id="main">
        <Hero next={next} />
        <Problem />
        <HowItWorks />
        <Why />
        <ForWhom />
        <Compare />
        <Faq />
        <Closing next={next} />
      </main>
      <SiteFooter home sections={V2_SECTIONS} />
    </div>
  );
}

function StartLink({ next, className = "btn" }: { next: ContinueTarget | null; className?: string }) {
  return (
    <Link href={next?.href ?? "/signup"} className={className}>
      {next?.label ?? CREATE}
    </Link>
  );
}

/** One section's heading: the title, the small label under it, the lead beside it. */
function Head({ title, label, lead }: { title: string; label: string; lead?: string }) {
  return (
    <div className="hd">
      <div>
        <h2 className="rise">{title}</h2>
        <p className="cap mt-3">{label}</p>
      </div>
      {lead && <p className="lead">{lead}</p>}
    </div>
  );
}

/* ── 1 · Hero ────────────────────────────────────────────────────────────── */

/** The three promises, as one quiet line under the buttons. */
const PROMISES = ["Every claim sourced", "Every score explained", "Nothing sent without you"] as const;

function Hero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="hz" id="top">
      <div className="hzt f">
        <h1>Know who needs you before you reach out.</h1>
        <p>
          Huntloop watches for the moment a company needs what you sell, shows you the evidence, drafts the first
          message for your approval, and gets better with every reply.
        </p>
        <div className="row justify-center">
          <StartLink next={next} />
          <a className="btn s" href="#how">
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
        <ul className="prm" aria-label="What Huntloop promises">
          {PROMISES.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <HeroParticles />
    </section>
  );
}

/* ── 2 · The problem ─────────────────────────────────────────────────────── */

function Problem() {
  return (
    <section id="problem">
      <div className="f w-full">
        <div className="hd">
          <div>
            <h2>A list has names. You need reasons.</h2>
            <p className="cap mt-3">The problem</p>
          </div>
          <p className="lead">
            Most companies that fit you have no reason to talk this month. Huntloop sets them aside and keeps the
            ones with a dated, sourced reason.
          </p>
        </div>
        <FindReasons />
      </div>
    </section>
  );
}

/* ── 3 · How it works ────────────────────────────────────────────────────── */

function HowItWorks() {
  return (
    <section className="sc alt" id="how">
      <div className="f">
        <Head
          title="One company, from first clue to first reply."
          label="How it works"
          lead="Seven stages, one loop. Follow Northwind from a job post to a reply, then watch the next round start smarter. The last stage waits for you."
        />
        <Bento />
      </div>
    </section>
  );
}

/* ── 4 · Why Huntloop ────────────────────────────────────────────────────── */

const WHY: readonly TileItem[] = [
  {
    title: "Scores you can question",
    line: "Every score shows the facts it stands on. Take one away and see what the score still claims.",
    Demo: Scores,
  },
  {
    title: "Nothing goes out without you",
    line: "Six levels, from draft only to autonomous. A person approves every message until an owner or admin says otherwise.",
    Demo: Limit,
  },
  {
    title: "It remembers your business",
    line: "Each note says whether you wrote it or Huntloop concluded it, and you decide how much each AI feature may use.",
    Demo: Memory,
  },
  {
    title: "Replies become direction",
    line: "Replies are grouped by what they ask for, so a pattern shows before you go looking for it.",
    Demo: Replies,
  },
  {
    title: "Learning it can prove",
    line: "Every change is tested against a held-back group and kept only if the data agrees. One that raises bounces or complaints is switched off by itself.",
    Demo: Proof,
  },
];

function Why() {
  return (
    <section className="sc" id="features">
      <div className="f">
        <Head
          title="Intelligence you can check."
          label="Why Huntloop"
          lead="Every number shows its working, every send waits for you, and every change it learns is tested before it is trusted."
        />
        <Tiles
          items={WHY}
          note={
            LIVE
              ? "Examples are illustrative."
              : "Examples are illustrative. Built and tested; live services are not on yet. Learning is validated in simulation."
          }
        />
      </div>
    </section>
  );
}

/* ── 5 · Who it's for ────────────────────────────────────────────────────── */

/* Only the words the section shows go to the browser, not every use case's page. */
const AUDIENCES: Audience[] = USE_CASES.map((u) => ({
  slug: u.slug,
  label: u.label,
  title: u.title,
  headline: u.headline,
  subhead: u.subhead,
  fit: u.fit.map((f) => f.heading),
  profile: u.profile,
}));

function ForWhom() {
  return (
    <section className="sc alt" id="for">
      <div className="f">
        <Head
          title="Built for how you sell."
          label="Who it's for"
          lead="The same loop, starting where you need it to: the screen you open on, the sources it watches, the voice it writes in."
        />
        <Audiences items={AUDIENCES} />
      </div>
    </section>
  );
}

/* ── 6 · Compare ─────────────────────────────────────────────────────────── */

const COLUMNS = ["Approach", "Who to contact", "Why now", "What you send", "Gets better"] as const;
const APPROACHES = [
  ["List tools", "Names that match a filter", "Varies", "Usually written elsewhere", "Up to you"],
  ["Conventional CRM", "Accounts you already have", "Varies", "Templates, in many", "Up to you"],
  [
    "Huntloop",
    "Companies that fit, with a reason",
    "Dated, with its source",
    "A draft that cites the evidence",
    "Tested against a held-back group",
  ],
] as const;

function Compare() {
  return (
    <section className="sc" id="compare">
      <div className="f">
        <Head
          title="Why not a list?"
          label="Compare"
          lead="The difference is the reason, and what happens after you send."
        />
        <div className="cmp c5" role="table" aria-label="Three approaches">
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
        <p className="sm mut mt-6">
          More detail:{" "}
          <Link href="/compare/list-tools" className="ulk">
            Huntloop or a list tool
          </Link>
          {" · "}
          <Link href="/compare/ai-sdr" className="ulk">
            Huntloop or an AI SDR
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ── 7 · Questions ───────────────────────────────────────────────────────── */

function Faq() {
  return (
    <section className="sc alt" id="faq">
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

/* ── 8 · Closing ─────────────────────────────────────────────────────────── */

function Closing({ next }: { next: ContinueTarget | null }) {
  return (
    <section>
      <div className="f end">
        <ClosingMark />
        <h2>Someone needs what you sell this week. Find them first.</h2>
        <p className="lead">
          {LIVE
            ? "Create a workspace, set up your profile and see who has a reason to hear from you."
            : "Create a workspace and set up your profile. Research begins when live services are switched on."}
        </p>
        <div className="row wrap justify-center">
          <StartLink next={next} />
          <a className="btn s" href="#how">
            Watch the loop again
          </a>
        </div>
      </div>
    </section>
  );
}
