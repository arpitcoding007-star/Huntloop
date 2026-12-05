import { continueTarget, resolveVisitorDestination } from "../../lib/data/destination";
import { HomeV2 } from "./_home-v2/HomeV2";

/**
 * The front door: the second version of the home page (design/homepage-v2/
 * PROPOSAL.md), promoted by the owner on 5 Dec 2026. The sections live in
 * `_home-v2/HomeV2.tsx`; the engines they share (particles, the list sort,
 * the carousel, the showcase, the questions) live in `_home/`.
 *
 * A signed-in visitor sees it too. Redirecting them made the domain itself
 * resolve to their dashboard, so a stale session turned "open huntloop.pro"
 * into an error screen. Their buttons read "Open workspace" instead.
 */
export default async function LandingPage() {
  const next = continueTarget(await resolveVisitorDestination());
  return <HomeV2 next={next} />;
}

export const metadata = {
  /* `absolute`: the root layout's template appends "· Huntloop", which on the
     one page whose title already opens with the name read "Huntloop — … ·
     Huntloop" in every tab and search result. */
  title: { absolute: "Huntloop: know who needs you before you reach out" },
  description:
    "Huntloop watches for the moment a company needs what you sell, shows you the evidence, drafts the first message for your approval, and gets better with every reply.",
  alternates: { canonical: "/" },
};

/* Dynamic because `resolveDestination` reads cookies: the nav and the hero
   CTA differ for a signed-in visitor, and a cached copy would show one
   visitor's "Continue" button to everybody. */
export const dynamic = "force-dynamic";
