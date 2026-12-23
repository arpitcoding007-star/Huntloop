import { publicResearchEnabled } from "@huntloop/jobs";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ScrollRegion } from "@huntloop/ui";
import { DomainInput } from "../../DomainInput";
import { APPROACHES, findApproach } from "../approaches";
import { USE_CASES } from "../../for/use-cases";
import { continueTarget, resolveVisitorDestination } from "../../../../lib/data/destination";
import { SitePage } from "../../_site/SiteChrome";
import { LIVE } from "../../_home/live";

/**
 * One page per alternative *approach*.
 *
 * See `approaches.ts` for why these compare categories rather than named
 * products, and why every page names the case where the other approach is the
 * right purchase.
 *
 * ── Why the other approach's strengths come first ────────────────────────
 *
 * Because a reader who has already chosen the other thing arrives defensive,
 * and a page that opens by listing its faults confirms they are being sold to.
 * Opening with what it is genuinely better at is both true and the only way
 * the rest of the page gets read — and it forces the comparison to be about a
 * real trade rather than a strawman.
 */
export default async function ComparePage({
  params,
}: {
  params: Promise<{ approach: string }>;
}) {
  const { approach: slug } = await params;
  const approach = findApproach(slug);
  if (!approach) notFound();

  /* Rendered for everyone. These used to redirect a signed-in visitor into
     the app, which left the site's own content unreadable once you had an
     account. The header adapts instead — see SiteHeader. */
  const destination = await resolveVisitorDestination();

  return (
    <SitePage next={continueTarget(destination)}>
        <h1 className="hl-display text-fg">
          {approach.headline}
        </h1>
        <p className="mt-4 max-w-xl text-subhead leading-prose text-fg-secondary">
          {approach.subhead}
        </p>
        {!LIVE && (
          <p className="mt-3 max-w-xl text-ui leading-prose text-fg-muted">
            Built and tested. Research and sending are not switched on yet, so this page describes how Huntloop works once
            they are.
          </p>
        )}

        {/* First, and not grudging. See the header. */}
        <section className="mt-10 rounded-lg border border-line-subtle bg-panel p-5">
          <h2 className="text-lead font-semibold text-fg">
            {approach.strengths.heading}
          </h2>
          <p className="mt-2 text-body leading-[1.7] text-fg-secondary">
            {approach.strengths.body}
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-title-sm leading-8 font-semibold text-fg">
            Where they differ
          </h2>

          {/* Wide content scrolls inside its own container rather than making
              the page scroll horizontally. */}
          <ScrollRegion label="Side-by-side comparison" className="mt-5">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  <th
                    scope="col"
                    className="w-1/3 py-2 pr-4 text-caption font-medium text-fg-muted"
                  >
                    The question
                  </th>
                  <th scope="col" className="px-3 py-2 text-caption font-medium text-fg-muted">
                    {approach.label}
                  </th>
                  <th scope="col" className="px-3 py-2 text-caption font-semibold text-brand-text">
                    Huntloop
                  </th>
                </tr>
              </thead>
              <tbody>
                {approach.rows.map((row) => (
                  <tr key={row.question} className="align-top">
                    <th
                      scope="row"
                      className="py-3 pr-4 text-ui font-medium text-fg"
                    >
                      {row.question}
                    </th>
                    <td className="px-3 py-3 text-ui leading-prose text-fg-muted">
                      {row.other}
                    </td>
                    <td className="px-3 py-3 text-ui leading-prose text-fg-secondary">
                      {row.huntloop}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </section>

        {/* The section that makes this a comparison rather than an advert. */}
        {/* Neutral: when the other approach is the better buy is a fact about
            fit, not a warning (the amber budget). */}
        <section className="mt-12 rounded-lg border border-line-subtle bg-surface p-card sm:p-5">
          <h2 className="text-body font-semibold text-fg">
            When to choose {approach.labelInSentence} instead
          </h2>
          <p className="mt-2 max-w-2xl text-body leading-[1.7] text-fg-secondary">
            {approach.chooseOther}
          </p>
        </section>

        <section className="mt-14 flex flex-col items-center text-center">
          <h2 className="text-title leading-9 font-semibold tracking-[-0.01em] text-fg">
            Judge it on your own market
          </h2>
          <p className="mt-2 max-w-lg text-body leading-prose text-fg-secondary">
            Put in your domain and read what it produces. That is worth more
            than any table.
          </p>
          <div className="mt-6 flex w-full justify-center">
            <DomainInput canResearch={publicResearchEnabled()} />
          </div>
          <p className="mt-5 text-ui text-fg-muted">
            <Link href="/pricing" className="hl-focusable rounded-sm underline decoration-dotted underline-offset-2 hover:text-fg">
              What it costs
            </Link>
          </p>
        </section>

        <nav aria-label="More" className="mt-14 border-t border-line-subtle pt-6">
          <p className="text-ui font-medium text-fg-secondary">
            Also compared to
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {APPROACHES.filter((other) => other.slug !== approach.slug).map((other) => (
              <li key={other.slug}>
                <Link
                  href={`/compare/${other.slug}`}
                  className="hl-focusable rounded-sm text-ui text-fg-secondary underline decoration-dotted underline-offset-2 hover:text-fg"
                >
                  {other.label}
                </Link>
              </li>
            ))}
          </ul>

          <p className="mt-5 text-ui font-medium text-fg-secondary">
            Or by what you do
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {USE_CASES.map((useCase) => (
              <li key={useCase.slug}>
                <Link
                  href={`/for/${useCase.slug}`}
                  className="hl-focusable rounded-sm text-ui text-fg-secondary underline decoration-dotted underline-offset-2 hover:text-fg"
                >
                  {useCase.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
    </SitePage>
  );
}

/** The four, and only the four. Same reasoning as `/for/[useCase]`. */
export function generateStaticParams() {
  return APPROACHES.map((approach) => ({ approach: approach.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ approach: string }>;
}): Promise<Metadata> {
  const { approach: slug } = await params;
  const approach = findApproach(slug);
  if (!approach) return { title: "Not found" };

  return {
    title: approach.title,
    description: approach.subhead,
    alternates: { canonical: `/compare/${approach.slug}` },
  };
}

/* `resolveDestination` reads cookies, so this cannot be prerendered — a cached
   page would show one visitor's header to another. */
export const dynamic = "force-dynamic";
