import { ScoreSlab } from "@huntloop/ui";
import type { ContinueTarget } from "../../../lib/data/destination";
import { STORIES } from "../_site/picks";
import { StartLink } from "./StartLink";

/**
 * The first screen (design/calm/mock/4): what Huntloop is in one sentence,
 * and one lead with the message written from its reason. Drawn on the server
 * and still: it reads the same with no script. The company is invented and
 * the page says so.
 */
export function CalmHero({ next }: { next: ContinueTarget | null }) {
  const { pick } = STORIES[0]!;
  return (
    <section id="top" aria-label="What Huntloop is">
      <div className="s-in pt-[84px] text-center max-md:pt-14">
        <h1 className="s-h1">Know who needs you before you reach out.</h1>
        <p className="s-lead mx-auto mt-[22px] mb-7 max-w-[34em]">Huntloop finds the companies with a dated, sourced reason to talk, drafts the first message for your approval, and learns from every reply.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <StartLink next={next} />
          <a className="btn s" href="#how">
            See it work
          </a>
        </div>
      </div>
      <div className="s-in mt-16 max-md:mt-10">
        <figure aria-label="An example company, and the message written for it" className="s-tile !min-h-0 items-center !px-7 !pt-14 !pb-0 max-md:!px-4 max-md:!pt-8" style={{ backgroundImage: "radial-gradient(60% 70% at 50% 100%, var(--hl-brand-surface), transparent)" }}>
          <div className="flex w-[min(560px,100%)] flex-col gap-4 rounded-t-xl bg-surface p-[30px] pb-10 text-left shadow-float max-md:p-5 max-md:pb-8 [[data-theme=dark]_&]:bg-(--hl-well)">
            <div className="flex items-center gap-[18px]">
              <div className="min-w-0 flex-1">
                <p className="c-t2">{pick.name}</p>
                <p className="c-body c-sec">{pick.headline}, 3 days ago</p>
              </div>
              <ScoreSlab score={pick.score} size="lg" decorative />
            </div>
            <p className="rounded-callout bg-canvas p-5 [[data-theme=dark]_&]:bg-(--hl-btn-neutral) text-[1.125rem] leading-[1.5]">
              Hi Maya, I read that the three clinics join next month. Each files its own accounts today, so the first combined month-end could be a long one. Worth a short call?
            </p>
            <div className="flex items-center gap-3">
              <span className="c-sm c-sec">You approve every message.</span>
              {/* A picture of the product's button, not one. */}
              <span aria-hidden className="ml-auto inline-flex h-11 items-center rounded-button bg-(--hl-btn-primary) px-5 text-body font-semibold text-(--hl-btn-primary-ink)">
                Approve
              </span>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
