/**
 * The funnel (design/mockups/landing/PLAN.md §3.1): the whole market as
 * dots, the ones that fit, then the six with a reason. The dots are
 * decoration, drawn as one repeating background each rather than a thousand
 * elements; the numbers and their captions carry the meaning.
 */
import type { CSSProperties } from "react";
import { FunnelMotion } from "./FunnelMotion";

const TONES = ["hot", "hot", "warm", "warm", "watch", "warm"] as const;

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
                {TONES.map((t, i) => (
                  <i
                    key={i}
                    data-tone={t}
                    style={{ "--i": i } as CSSProperties}
                  />
                ))}
              </span>
              <span className="fn-n">6</span>
              <span className="fn-c">have a reason this week</span>
            </li>
          </ol>
        </FunnelMotion>
      </div>
    </section>
  );
}
