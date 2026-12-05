import Link from "next/link";
import type { ReactNode } from "react";
import { Bento } from "../_home/Bento";
import { ClosingMark } from "../_home/ClosingMark";
import { Sieve } from "./Sieve";
import { SnapStage } from "./SnapStage";
import { Help } from "../_home/Help";
import { helpItems } from "../_home/help-items";
import { LIVE } from "../_home/live";
import { Limit, Replies, Scores, Tiles, type TileItem } from "../_home/Tiles";
import { USE_CASES } from "../for/use-cases";
import { SiteFooter, SiteHeader } from "../_site/SiteChrome";
import { homeStructuredData, jsonLdText } from "../../../lib/machine-readable";
import { siteUrl } from "../../../lib/site-url";
import type { ContinueTarget } from "../../../lib/data/destination";
import { Audiences, type Audience } from "./Audiences";
import { Memory } from "./Memory";
import { Proof } from "./Proof";
import { StartLink } from "./StartLink";
import { TourHero } from "./TourHero";
import "../_home/home.css";
import "../_home/bento.css";
import "../_home/features.css";
import "./v2.css";
import "./snap.css";

export { StartLink };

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
 *
 * Since 6 Dec 2026 (owner approved): the hero is a self-playing tour of the
 * workspace (TourHero.tsx, after dub.co), in place of the particle cloud,
 * and every section is one screen that the scroll snaps to (`snap`,
 * snap.css). The particle hero is in git history before that change; its
 * engine still runs on its own at /dev/particles.
 */
export function HomeV2({ next, hero, snap = true }: { next: ContinueTarget | null; hero?: ReactNode; snap?: boolean }) {
  return (
    <div className={snap ? "hm v2 snap" : "hm v2"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(homeStructuredData(siteUrl().toString(), helpItems(LIVE))) }} />
      <SiteHeader next={next} home />
      <main id="main">
        {/* `hero`: a design preview swaps its own hero in (app/dev/hero-engine). */}
        {hero ?? <TourHero next={next} />}
        <Problem />
        <HowItWorks />
        <Why turns={snap} />
        <ForWhom />
        <Compare />
        <Faq />
        <Closing next={next} />
      </main>
      <SiteFooter home />
      {snap && <SnapStage />}
    </div>
  );
}

/** One section's heading: the title, and the lead beside it, the two
    sharing a top edge. No small label (owner, 6 Dec 2026: no eyebrows). */
function Head({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="hd">
      <h2 className="rise">{title}</h2>
      {lead && <p className="lead">{lead}</p>}
    </div>
  );
}

/* ── 1 · Hero ────────────────────────────────────────────────────────────── */

/* The hero is TourHero.tsx. */

/** The three promises, for a hero that shows them as one quiet line under
    its buttons (the alternatives at /dev/hero-engine). */
export const PROMISES = ["Every claim sourced", "Every score explained", "Nothing sent without you"] as const;

/* ── 2 · The problem ─────────────────────────────────────────────────────── */

function Problem() {
  return (
    <section id="problem">
      <div className="f w-full">
        <Head
          title="A list has names. You need reasons."
          lead="Most companies that fit you have no reason to talk this month. Huntloop sets them aside and keeps the ones with a dated, sourced reason."
        />
        <Sieve />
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

/** `turns`: the benefits take turns by themselves instead of pinning to the
    scroll, so the section fits one screen (snap.css). */
function Why({ turns = false }: { turns?: boolean }) {
  return (
    <section className="sc" id="features">
      <div className="f">
        <Head
          title="Intelligence you can check."
          lead="Every number shows its working, every send waits for you, and every change it learns is tested before it is trusted."
        />
        <Tiles
          turns={turns}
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
