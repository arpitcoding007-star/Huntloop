import type { ContinueTarget } from "../../../lib/data/destination";
import { PROMISES, StartLink } from "../_home-v2/HomeV2";
import { PixelHunter } from "./PixelHunter";
import "./pixel.css";

/**
 * Hero design preview, third direction (not live): the live hero's words,
 * centred, above The Pixel Hunter, a full-width pixel-art pond whose sky sits
 * under the words. Shown at /dev/hero-engine.
 */
export function PixelHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="hzx" id="top">
      <div className="f hx">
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
        </div>
        <ul className="prm" aria-label="What Huntloop promises">
          {PROMISES.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <PixelHunter />
    </section>
  );
}
