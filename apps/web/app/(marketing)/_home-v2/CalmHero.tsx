import type { ContinueTarget } from "../../../lib/data/destination";
import { HeroStory } from "./HeroStory";
import { StartLink } from "./StartLink";
import "./hero-story.css";

/**
 * The first screen (design/calm/mock/4): what Huntloop is in one sentence,
 * then what it does, played through for one lead (HeroStory.tsx). The mock's
 * card is the finished picture. The companies are invented, and the line
 * under them says so.
 */
export function CalmHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section id="top" aria-label="What Huntloop is">
      <div className="s-in hs-top text-center">
        <h1 className="s-h1">Know who needs you before you reach out.</h1>
        <p className="s-lead mx-auto mt-[22px] mb-7 max-w-[34em]">Huntloop finds the companies with a dated, sourced reason to talk, drafts the first message for your approval, and learns from every reply.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <StartLink next={next} />
          <a className="btn s" href="#how">
            See it work
          </a>
        </div>
      </div>
      <div className="s-in hs-in">
        <HeroStory />
        <p className="c-xs c-sec mt-4 text-center">An example. The companies and people are invented, and most first messages get no reply.</p>
      </div>
    </section>
  );
}
