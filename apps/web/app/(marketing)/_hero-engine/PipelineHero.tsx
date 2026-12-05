import type { ContinueTarget } from "../../../lib/data/destination";
import { LIVE } from "../_home/live";
import { PROMISES, StartLink } from "../_home-v2/HomeV2";
import { HeroPipeline } from "./HeroPipeline";
import "./pipeline.css";

/**
 * Hero design preview, second direction (not live): the live hero's words,
 * centred, over a horizontal Intelligence Engine. Shown at /dev/hero-engine.
 */
export function PipelineHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="hzl" id="top">
      <div className="f">
        <div className="hx">
          <h1>
            Know who <em>needs you</em> before you reach out.
          </h1>
          <p>
            Huntloop watches for the moment a company needs what you sell, shows you the evidence, drafts the first
            message for your approval, and gets better with every reply.
          </p>
          <div className="row justify-center">
            <StartLink next={next} />
            <a className="btn s" href="#how">
              See it work
            </a>
          </div>
          <ul className="prm" aria-label="What Huntloop promises">
            {PROMISES.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
        <HeroPipeline learnNote={LIVE ? "Tested against a held-back group" : "Validated in simulation"} />
      </div>
    </section>
  );
}
