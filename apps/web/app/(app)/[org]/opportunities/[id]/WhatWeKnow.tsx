import type { EvidenceItem } from "@huntloop/ui";
import { Check, CircleHelp, ExternalLink, Sparkles } from "lucide-react";
import { sinceFor } from "../../../../../lib/needs-you/headline";

const KIND = {
  fact: { word: "Fact", icon: Check, fill: "var(--hl-tile-4)" },
  inference: { word: "Inference", icon: Sparkles, fill: "var(--hl-tile-5)" },
  unknown: { word: "Unknown", icon: CircleHelp, fill: "var(--hl-tile-7)" },
} as const;

/**
 * Every claim on file about this company, each with what kind of claim it is,
 * where it was seen and when. The word is always there: the tile's colour is
 * never the only sign.
 */
export function WhatWeKnow({ items: all, now }: { items: EvidenceItem[]; now: Date }) {
  /* The same claim from the same place is one thing known, however many times it was filed. */
  const seen = new Set<string>();
  const items = all.filter((e) => {
    const key = `${e.kind}|${e.claim.trim().toLowerCase()}|${e.sourceUrl ?? e.source ?? ""}`;
    return !seen.has(key) && seen.add(key);
  });
  return (
    <section id="evidence" className="scroll-mt-20">
      <h3 className="c-gl">What we know</h3>
      <ul className="c-list">
        {items.length === 0 && <li className="c-li c-sec">Nothing is on file yet, so nothing here is established.</li>}
        {items.map((e, i) => {
          const kind = KIND[e.kind];
          const at = e.eventDate ?? e.observedAt;
          const when = at ? sinceFor(at instanceof Date ? at.toISOString() : at, now) : null;
          const rest = [e.confidence && e.kind === "inference" ? `${e.confidence} confidence` : null, when?.toLowerCase(), (e.sightings ?? 0) > 1 ? `seen in ${e.sightings} sources` : null].filter(Boolean);
          return (
            <li key={`${e.claim}-${i}`} className="c-li !items-start">
              <span aria-hidden className="c-gi mt-[3px]" style={{ background: kind.fill }}>
                <kind.icon className="size-[18px]" strokeWidth={2.2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block">{e.claim}</span>
                <span className="c-sm c-sec block">
                  <span className="font-semibold">{kind.word}</span>
                  {e.source && (
                    <>
                      ,{" "}
                      {e.sourceUrl ? (
                        <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="hl-focusable inline-flex items-center gap-1 rounded-sm text-brand-text hover:underline">
                          {e.source}
                          <ExternalLink aria-hidden className="size-3.5" strokeWidth={2} />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        e.source
                      )}
                    </>
                  )}
                  {rest.length > 0 && `, ${rest.join(", ")}`}
                  {!e.source && e.kind === "unknown" && rest.length === 0 && ", nothing on file says"}
                  {/* TRUST: another source disagrees, said here and never hidden. */}
                  {e.contradicted && <span className="text-warning-text">, another source disagrees</span>}
                </span>
                {e.excerpt && <span className="c-sm c-sec mt-1 block">“{e.excerpt}”</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="c-gf">A fact was seen at a source. An inference is Huntloop’s reading. It never turns one into the other.</p>
    </section>
  );
}
