import { BrandMark } from "@huntloop/ui";
import { Check, CircleHelp, Sparkles } from "lucide-react";

const KNOWN = [
  { icon: Check, tile: "var(--hl-tile-4)", what: "Opened an office in a second country", kind: "Fact, company blog" },
  { icon: Sparkles, tile: "var(--hl-tile-5)", what: "Close still depends on one person", kind: "Inference" },
  { icon: CircleHelp, tile: "var(--hl-tile-7)", what: "What they use today", kind: "Unknown" },
] as const;

/** Why a reason can be believed: what was seen, what was worked out and what nobody knows are never mixed. */
export function NotLists() {
  return (
    <section id="proof" className="pt-20 pb-6 max-md:pt-14 max-md:pb-2">
      <div className="s-in">
        <h2 className="s-h2">Reasons, not lists.</h2>
        <p className="s-lead mt-3.5 mb-8 max-w-[32em] max-md:mb-6">Every company arrives with what changed, when it changed, and where that was seen.</p>
        <div className="c-g2">
          <div className="s-tile">
            <h3 className="c-t2">A fact is a fact.</h3>
            <p className="c-body c-sec">What was seen and what was worked out are never mixed.</p>
            <ul className="mt-auto flex flex-col gap-2.5">
              {KNOWN.map(({ icon: Icon, tile, what, kind }) => (
                <li key={what} className="s-well">
                  <span aria-hidden className="c-gi" style={{ background: tile }}>
                    <Icon className="size-[18px]" strokeWidth={2} />
                  </span>
                  <span>
                    <span className="c-body block font-semibold">{what}</span>
                    <span className="c-sm c-sec">{kind}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="s-tile">
            <h3 className="c-t2">It learns from every answer.</h3>
            <p className="c-body c-sec">Replies, meetings and wins sharpen the next search.</p>
            <div aria-hidden className="-mb-[70px] grid flex-1 place-items-center">
              <BrandMark className="size-[300px] text-fg" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
