import { publicResearchEnabled } from "@huntloop/jobs";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Card, CardBody } from "@huntloop/ui";
import { Check } from "lucide-react";
import { DomainInput } from "../../DomainInput";
import { USE_CASES, findUseCase } from "../use-cases";
import { continueTarget, resolveVisitorDestination } from "../../../../lib/data/destination";
import { PickCard } from "../../_site/PickCard";
import { USE_CASE_PICKS } from "../../_site/picks";
import { SitePage } from "../../_site/SiteChrome";
import { LIVE } from "../../_home/live";

/**
 * One page per audience.
 *
 * ── Why these are static and enumerated ──────────────────────────────────
 *
 * `generateStaticParams` returns the four slugs and `dynamicParams` is off, so
 * `/for/anything-else` is a 404 rather than a rendered page about a use case
 * nobody wrote. That is the difference between four pages and an infinite
 * surface of near-duplicates — see the header of `use-cases.ts` for why the
 * generator version was rejected.
 *
 * ── Why every page carries a caveat ──────────────────────────────────────
 *
 * Because a page whose only job is to make an audience feel understood will
 * say yes to everything, and this product's position is that it does not. Each
 * one names the case where Huntloop is the wrong tool, in the customer's own
 * terms. It costs some conversions and buys the only thing worth more: the
 * reader believing the rest of the page.
 */
export default async function UseCasePage({
  params,
}: {
  params: Promise<{ useCase: string }>;
}) {
  const { useCase: slug } = await params;
  const useCase = findUseCase(slug);
  if (!useCase) notFound();

  /* Rendered for everyone. These used to redirect a signed-in visitor into
     the app, which left the site's own content unreadable once you had an
     account. The header adapts instead — see SiteHeader. */
  const destination = await resolveVisitorDestination();
  const example = USE_CASE_PICKS[useCase.slug];

  return (
    <SitePage next={continueTarget(destination)}>
        <h1 className="hl-display text-fg">
          {useCase.headline}
        </h1>
        <p className="mt-4 max-w-xl text-subhead leading-prose text-fg-secondary">
          {useCase.subhead}
        </p>
        {!LIVE && (
          <p className="mt-3 max-w-xl text-ui leading-prose text-fg-muted">
            Built and tested. Research and sending are not switched on yet, so this page describes how Huntloop works once
            they are.
          </p>
        )}

        <div className="mt-8">
          <DomainInput size="md" canResearch={publicResearchEnabled()} />
        </div>

        <section className="mt-14">
          <h2 className="text-title-sm leading-8 font-semibold text-fg">
            {useCase.problem.heading}
          </h2>
          <p className="mt-3 max-w-2xl text-lead leading-[1.7] text-fg-secondary">
            {useCase.problem.body}
          </p>
        </section>

        {/* One pick worked through for this reader's own kind of selling, with
            a kind of reason the other pages do not show (_site/picks.ts). */}
        {example && (
          <section className="mt-12" id="example">
            <h2 className="text-title-sm leading-8 font-semibold text-fg">
              What a reason looks like
            </h2>
            <p className="mt-2 max-w-2xl text-body leading-prose text-fg-muted">
              {example.seller} Here is one company Huntloop would put in front of
              you, and everything behind the choice.
            </p>
            <Card flush className="mt-5">
              <div className="p-4 sm:p-6">
                <PickCard pick={example.pick} />
              </div>
            </Card>
            <p className="mt-3 text-ui text-fg-muted">
              An example. The company, the person and the sources are invented.
            </p>
          </section>
        )}

        <section className="mt-12">
          <h2 className="text-title-sm leading-8 font-semibold text-fg">
            How Huntloop fits
          </h2>
          <div className="mt-5 space-y-3">
            {useCase.fit.map((item) => (
              <Card key={item.heading} flush>
                <CardBody>
                  <div className="flex items-start gap-2.5">
                    <Check
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-fg-secondary"
                      strokeWidth={2.5}
                    />
                    <div className="min-w-0">
                      <h3 className="text-body font-semibold text-fg">
                        {item.heading}
                      </h3>
                      <p className="mt-1 text-ui leading-prose text-fg-muted">
                        {item.body}
                      </p>
                    </div>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>

        {/* The thing that makes this a page rather than a landing variant: a
            profile shape somebody can act on before signing up. */}
        <section className="mt-12">
          <h2 className="text-title-sm leading-8 font-semibold text-fg">
            A profile that works for this
          </h2>
          <p className="mt-2 max-w-2xl text-body leading-prose text-fg-muted">
            Huntloop drafts yours from your website and shows which sentence
            each line came from. This is the shape it aims for.
          </p>
          <dl className="mt-5 rounded-lg border border-line-subtle bg-panel">
            {useCase.profile.map((row) => (
              <div key={row.label} className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3">
                <dt className="w-40 shrink-0 text-caption font-medium tracking-label text-fg-muted uppercase">
                  {row.label}
                </dt>
                <dd className="min-w-0 flex-1 text-ui leading-prose text-fg-secondary">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Neutral, not a warning: an honest limit is a fact about fit, and
            painting it orange both spent the warm hue the brand uses for
            "act on this" and made the page's most candid paragraph look like
            an error. The heading carries it. */}
        <section className="mt-12 rounded-lg border border-line-subtle bg-surface p-card sm:p-5">
          <h2 className="text-body font-semibold text-fg">
            Where Huntloop is the wrong tool
          </h2>
          <p className="mt-2 max-w-2xl text-body leading-[1.7] text-fg-secondary">
            {useCase.caveat}
          </p>
        </section>

        <section className="mt-14 flex flex-col items-center text-center">
          <h2 className="text-title leading-9 font-semibold tracking-[-0.01em] text-fg">
            See what it finds for you
          </h2>
          <p className="mt-2 max-w-lg text-body leading-prose text-fg-secondary">
            Put in your domain. Two minutes, no card.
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

        <nav aria-label="Other use cases" className="mt-14 border-t border-line-subtle pt-6">
          <p className="text-ui font-medium text-fg-secondary">
            Also for
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {USE_CASES.filter((other) => other.slug !== useCase.slug).map((other) => (
              <li key={other.slug}>
                <Link
                  href={`/for/${other.slug}`}
                  className="hl-focusable rounded-sm text-ui text-fg-secondary underline decoration-dotted underline-offset-2 hover:text-fg"
                >
                  {other.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
    </SitePage>
  );
}

/**
 * The four, and only the four.
 *
 * `dynamicParams = false` is what makes this an enumeration rather than a
 * template: `/for/dentists` 404s instead of rendering a page about a use case
 * nobody wrote. Without it the route is an infinite surface of near-duplicates,
 * which is the exact pattern `use-cases.ts` argues against.
 */
export function generateStaticParams() {
  return USE_CASES.map((useCase) => ({ useCase: useCase.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ useCase: string }>;
}): Promise<Metadata> {
  const { useCase: slug } = await params;
  const useCase = findUseCase(slug);
  if (!useCase) return { title: "Not found" };

  return {
    title: useCase.title,
    description: useCase.subhead,
    alternates: { canonical: `/for/${useCase.slug}` },
  };
}

/* `resolveDestination` reads cookies, so this cannot be prerendered — a cached
   page would show one visitor's header to another. */
export const dynamic = "force-dynamic";
