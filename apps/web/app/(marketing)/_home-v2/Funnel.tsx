/**
 * The funnel (design/mockups/landing/PLAN.md §3.1): the whole market as
 * dots, the ones that fit, then the six with a reason. The dots are
 * decoration, drawn as one repeating background each rather than a thousand
 * elements; the numbers and their captions carry the meaning. The six are
 * the picks the next section opens (Reasons.tsx), in the same order.
 */
import type { CSSProperties } from "react";
import { PICKS } from "../_site/picks";
import { FunnelMotion } from "./FunnelMotion";

export function Funnel() {
  return (
    <section className="v3" id="problem">
      <div className="f">
        <div className="hd v3h">
          <h2>
            From everyone
            <br /> to the few with a reason.
          </h2>
        </div>
        <FunnelMotion>
          <ol
            className="fn"
            aria-label="From a market to the few with a reason"
          >
            <li>
              <span aria-hidden className="fn-dots fn-all" />
              <span className="fn-n">1,000</span>
              <span className="fn-c">companies in your market</span>
            </li>
            <li>
              <span aria-hidden className="fn-dots fn-fit" />
              <span className="fn-n">80</span>
              <span className="fn-c">fit what you sell</span>
            </li>
            <li>
              <span aria-hidden className="fn-six">
                {PICKS.map((p, i) => (
                  <i
                    key={p.slug}
                    data-tone={p.tone}
                    style={{ "--i": i } as CSSProperties}
                  />
                ))}
              </span>
              <span className="fn-n">6</span>
              <span className="fn-c">have a dated reason right now</span>
            </li>
          </ol>
        </FunnelMotion>
        <p className="v3note">
          An example. How many have a reason depends on your market and your
          sources, and some weeks it is none.
        </p>
      </div>
    </section>
  );
}
