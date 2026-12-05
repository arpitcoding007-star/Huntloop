import type { ContinueTarget } from "../../../lib/data/destination";
import { PROMISES, StartLink } from "../_home-v2/HomeV2";
import { HeroEngine } from "./HeroEngine";
import "./engine.css";

/**
 * A hero design preview (not live): the same words as the live hero, set to
 * the left of the Intelligence Engine instead of over a particle cloud. Shown
 * at /dev/hero-engine in development only.
 */
export function EngineHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="hze f" id="top">
      <div className="hx">
        <h1>Know who needs you before you reach out.</h1>
        <p>
          Huntloop watches for the moment a company needs what you sell, shows you the evidence, drafts the first
          message for your approval, and gets better with every reply.
        </p>
        <div className="row">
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
      <HeroEngine />
    </section>
  );
}
