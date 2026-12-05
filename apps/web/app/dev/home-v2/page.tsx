import { HomeV2 } from "../../(marketing)/_home-v2/HomeV2";
import { continueTarget, resolveVisitorDestination } from "../../../lib/data/destination";

/**
 * The redesigned home page (design/homepage-v2/PROPOSAL.md), for review
 * before it replaces `/`. Framed by /dev/home-compare; also opens on its own.
 *
 * Preview and local deployments only: the proxy answers 404 on production
 * (HIDDEN_IN_PRODUCTION). Never indexed. To promote it, render `<HomeV2 />`
 * from `(marketing)/page.tsx` and delete the three dev/home-* routes.
 */
export default async function HomeV2Page() {
  const next = continueTarget(await resolveVisitorDestination());
  return <HomeV2 next={next} />;
}

export const metadata = { title: "Home v2 (preview)", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";
