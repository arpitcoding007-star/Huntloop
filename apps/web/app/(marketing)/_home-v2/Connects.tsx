import { BUSINESS_TYPE_LABELS } from "../../../lib/onboarding/profile-taxonomy";

/**
 * Who it connects (owner, 9 Dec 2026), between what Huntloop does and the
 * questions. Said plainly, with what it does not do: it finds companies, so
 * every live connection is business to business; the Exchange is a preview
 * that is switched off (HUNTLOOP_EXCHANGE); consumers are out of scope
 * (docs/product/discovery-network-brief.md: "The plan excludes consumers").
 */
type State = "soon" | "no";
const CONNECTS: readonly { name: string; line: string; state?: State }[] = [
  { name: "B2B", line: "You and the companies that need what you sell, each with a sourced reason." },
  { name: "Teams", line: "Founders, outbound teams and account-based sellers, in one workspace." },
  { name: "Agencies", line: "An agency and each client’s market, one project apiece." },
  { name: "Exchange", line: "A buyer with a need and the suppliers who fit, introduced only when both agree.", state: "soon" },
  { name: "B2C", line: "Huntloop finds companies, not consumers.", state: "no" },
];
const STATE_WORD: Record<State, string> = { soon: "Soon", no: "Not covered" };

/** The kinds of business that sell with it: the onboarding list, word for word. */
const SELLERS = Object.entries(BUSINESS_TYPE_LABELS)
  .filter(([k]) => k !== "other")
  .map(([, label]) => label);

export function Connects() {
  return (
    <section className="v3" id="connects">
      <div className="f">
        <div className="hd v3h">
          <h2>
            Who it connects.
          </h2>
          <p className="lead">Anyone who sells to businesses, and the companies that need them.</p>
        </div>
        <ul className="cx">
          {CONNECTS.map((c) => (
            <li key={c.name} className="v3card" data-state={c.state}>
              <h3>{c.name}</h3>
              <p>{c.line}</p>
              {c.state && (
                <span className="v3tone cx-s">
                  <i aria-hidden className="v3dot" />
                  {STATE_WORD[c.state]}
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="v3card cx-sl">
          <h3>Who sells with it</h3>
          <ul>
            {SELLERS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
