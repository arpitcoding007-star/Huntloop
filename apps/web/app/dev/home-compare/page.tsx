import { CompareHomes } from "./CompareHomes";

/**
 * The two home pages side by side (design/homepage-v2/PROPOSAL.md §8): the
 * original that production serves, and the redesign waiting for approval.
 *
 * Preview and local deployments only (HIDDEN_IN_PRODUCTION). Never indexed.
 */
export default function HomeComparePage() {
  return <CompareHomes />;
}

export const metadata = { title: "Home page: original and redesign", robots: { index: false, follow: false } };
