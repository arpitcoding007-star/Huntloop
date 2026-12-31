import { Badge, ClaimBadge, Freshness } from "@huntloop/ui";
import { BriefcaseBusiness, ExternalLink, Mail } from "lucide-react";
import type { OpportunityDetail } from "../../../../../lib/data/opportunity-map";

/**
 * Who to write to: each buyer, why them, and the address outreach may use,
 * or the plain reason it may not. Never a guessed address (§78).
 */
export function Buyers({ o, now }: { o: Pick<OpportunityDetail, "buyers" | "personaCoverage">; now: Date }) {
  return (
    <section id="decision-makers" className="scroll-mt-20">
      <h3 className="c-gl">Who to write to</h3>
      <ul className="c-list">
        {o.buyers.length === 0 && (
          <li className="c-li c-sec">No decision maker has been found for this company yet.</li>
        )}
        {o.buyers.map((b) => (
          <li key={b.name} className="c-li !items-start">
            <span aria-hidden data-round className="c-mk mt-[5px]">
              {b.name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() ?? "")
                .join("")}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3">
                <span className="font-semibold">{b.name}</span>
                {/* The number the list is ordered by, so the order has a visible reason. */}
                {b.fitScore !== null && <span className="c-sm c-sec ml-auto">Fit {b.fitScore}</span>}
                {b.isDecisionMaker && <span className={b.fitScore === null ? "c-sm c-sec ml-auto" : "c-sm c-sec"}>Decision maker</span>}
              </div>
              <div className="c-sm c-sec truncate">{b.title}</div>
              {/* Why them, this time: the claim on file that names
                  them, with its kind and its source. Above the match,
                  which would read the same at any company. */}
              {b.namedIn && (
                <div className="mt-2 space-y-1" data-testid="named-in">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-fg-muted">
                    <ClaimBadge kind={b.namedIn.kind} />
                    <span>{b.namedIn.inSourceText ? "Named in the source of" : "Named in"}</span>
                    {b.namedIn.sourceUrl ? (
                      <a
                        href={b.namedIn.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-brand-text underline-offset-2 hover:underline"
                      >
                        {b.namedIn.source ?? "Source"}
                        <ExternalLink aria-hidden className="size-4" strokeWidth={1.75} />
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <a
                        href="#evidence"
                        className="hl-focusable hl-hit rounded-sm text-brand-text underline-offset-2 hover:underline"
                      >
                        the evidence on this page
                      </a>
                    )}
                    {b.namedIn.date && <Freshness date={b.namedIn.date} now={now} />}
                  </div>
                  <p className="c-sm">{b.namedIn.claim}</p>
                </div>
              )}
              {b.fitReason && (
                <p className="mt-1 c-sm c-sec">
                  {b.fitReason}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {b.email ? (
                  <a
                    href={`mailto:${b.email}`}
                    className="hl-focusable inline-flex min-h-8 max-w-full flex-wrap items-center gap-x-1.5 rounded-button bg-(--hl-btn-neutral) px-3.5 py-1.5 text-[0.9375rem] text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:border-brand-border hover:bg-hover hover:text-fg"
                  >
                    <Mail aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
                    {b.email}
                    {(b.emailStatus || b.emailConfidence) && (
                      <span className="text-fg-muted">
                        · {[b.emailStatus, b.emailConfidence].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </a>
                ) : b.unverifiedEmail ? (
                  /* TRUST-004: an address outreach would use, shown for
                     what it is — text, not a link, with its status. */
                  <span className="inline-flex min-h-9 items-center gap-1.5 rounded-button bg-(--hl-btn-neutral) px-3.5 text-[0.9375rem] text-fg-secondary">
                    <Mail className="size-4" strokeWidth={1.75} />
                    {b.unverifiedEmail}
                    <span className="text-warning-text">· {b.emailStatus ?? "unverified"}</span>
                  </span>
                ) : b.skippedEmail ? (
                  /* ML-15: an address outreach will not use, struck
                     through, with the reason beside it rather than a
                     bare "no address" that hides why. */
                  <span data-testid="skipped-email" className="flex w-full flex-col items-start gap-1">
                    <span className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-md border border-dashed border-line px-2 text-caption text-fg-muted">
                      <Mail className="size-3 shrink-0" strokeWidth={1.75} />
                      <span className="truncate line-through">{b.skippedEmail.value}</span>
                      <span className="shrink-0">· not sent to</span>
                    </span>
                    <span className="c-sm c-sec">{b.skippedEmail.reason}</span>
                  </span>
                ) : (
                  /* No address is a real answer. Rendering a guessed
                     one would be the §78 failure this avoids. */
                  <span className="inline-flex min-h-9 items-center gap-1.5 rounded-button bg-(--hl-btn-neutral) px-3.5 text-[0.9375rem] text-fg-muted">
                    <Mail className="size-4" strokeWidth={1.75} />
                    No verified address
                  </span>
                )}
                {b.linkedin && (
                  <a
                    href={b.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${b.name} on LinkedIn`}
                    className="hl-focusable inline-flex size-9 pointer-coarse:size-11 items-center justify-center rounded-full bg-(--hl-btn-neutral) text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:border-brand-border hover:bg-hover hover:text-fg"
                  >
                    <BriefcaseBusiness className="size-4" strokeWidth={1.75} />
                  </a>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {/* ML-36: the profile's buying group, and who in it can be written to. */}
      {o.personaCoverage.length > 0 && (
        <details className="group px-[18px] pt-2" data-testid="persona-coverage">
          <summary className="hl-focusable c-xs c-sec inline-block cursor-pointer rounded-sm">
            Buying group: {o.personaCoverage.filter((p) => p.state === "verified").length} of {o.personaCoverage.length} with a verified address
          </summary>
          <ul className="mt-1.5 space-y-1">
            {o.personaCoverage.map((p) => (
              <li key={p.persona} data-state={p.state} className="c-xs c-sec">
                <span className="text-fg">{p.persona}</span>:{" "}
                {p.state === "verified"
                  ? `verified address (${p.people.join(", ")})`
                  : p.state === "unverified"
                    ? `unverified address (${p.people.join(", ")})`
                    : p.state === "reached"
                      ? `found, no usable address (${p.people.join(", ")})`
                      : "nobody found yet"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
