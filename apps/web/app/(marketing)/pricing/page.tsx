import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@huntloop/ui";
import { contactOpen } from "../../../lib/contact";
import { continueTarget, resolveVisitorDestination } from "../../../lib/data/destination";
import { listPublicPlans } from "../../../lib/data/plans";
import { LIVE } from "../_home/live";
import { CREATE, SitePage } from "../_site/SiteChrome";
import { freePlan, included, sendsEmail } from "./included";

/**
 * What Huntloop costs: nothing, today, because nothing is on sale.
 *
 * No paid plan is shown. The `plans` table holds two, but there is no way to
 * buy either, and a price on a page is an offer. When there is something to
 * buy, its price and its terms belong here before the first checkout.
 *
 * It is linked from the use-case and comparison pages and not from the home
 * page, the menu or the footer: onboarding comes first (owner, 30 Nov 2026).
 */
export default async function PricingPage() {
  const [destination, plans] = await Promise.all([resolveVisitorDestination(), listPublicPlans()]);
  const next = continueTarget(destination);
  const free = freePlan(plans);
  return (
    <SitePage next={next}>
      <h1 className="hl-display text-fg">Huntloop is free today</h1>
      <p className="mt-4 max-w-xl text-subhead leading-prose text-fg-secondary">
        Nothing is on sale yet. There is no checkout, you don&rsquo;t need a card, and nothing can charge you.
      </p>
      {!LIVE && (
        <p className="mt-3 max-w-xl text-ui leading-prose text-fg-muted">
          Research, contact lookups and sending are built and tested, and not switched on yet. Until they are, you can set
          up a workspace, import your companies and work your pipeline.
        </p>
      )}
      <div className="mt-8">
        <Button look="site" variant="primary" size="lg" href={next?.href ?? "/signup"} linkComponent={Link}>
          {next?.label ?? CREATE}
        </Button>
      </div>

      {free && (
        <section className="mt-16" aria-labelledby="pricing-included">
          <h2 id="pricing-included" className="text-title-sm leading-8 font-semibold text-fg">
            What a free workspace includes
          </h2>
          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {included(free).map((item) => (
              <li key={item.key} data-testid={`included-${item.key}`} className="rounded-lg border border-line-subtle bg-surface p-6 shadow-card">
                <p className="flex items-baseline gap-2.5">
                  <span className="text-metric leading-10 font-semibold tracking-[-0.03em] text-fg">{item.amount}</span>
                  <span className="text-lead font-medium text-fg">{item.what}</span>
                </p>
                <p className="mt-1 max-w-sm text-body leading-prose text-fg-secondary">{item.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-xl text-body leading-prose text-fg-secondary">
            Your pipeline, your notes, and importing or exporting your lists are not counted.
          </p>
        </section>
      )}

      <section className="mt-16 max-w-xl" aria-labelledby="pricing-questions">
        <h2 id="pricing-questions" className="text-title-sm leading-8 font-semibold text-fg">
          Good to know
        </h2>
        <dl className="mt-5 space-y-6 text-body leading-prose [&_dt]:text-lead">
          {free && !sendsEmail(free) && (
            <div>
              <dt className="font-medium text-fg">Can Huntloop send my emails?</dt>
              <dd className="mt-1 text-fg-secondary">
                Not from a free workspace. Drafts count as AI tasks, and you can send them yourself from your own mail.
              </dd>
            </div>
          )}
          <div>
            <dt className="font-medium text-fg">What happens when I reach a limit?</dt>
            <dd className="mt-1 text-fg-secondary">
              That one action stops and Huntloop tells you why. Everything you already have stays, and the monthly amounts
              start again on the 1st. Heavy use can reach the month&rsquo;s AI ceiling before the last task.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-fg">Will there be paid plans?</dt>
            <dd className="mt-1 text-fg-secondary">
              There are none today, and the free amounts may change. Before anything goes on sale, its price and terms will
              be on this page. You are never charged unless you choose a plan and agree to it.
            </dd>
          </div>
          {contactOpen() && (
            <div>
              <dt className="font-medium text-fg">Need more than this?</dt>
              <dd className="mt-1 text-fg-secondary">
                <Link href="/contact" className="hl-focusable rounded-sm text-fg underline underline-offset-4 decoration-line-strong hover:decoration-current">
                  Tell us what you need
                </Link>
                .
              </dd>
            </div>
          )}
        </dl>
      </section>
    </SitePage>
  );
}

export const metadata: Metadata = {
  title: "Pricing",
  description: "Huntloop is free today: what a free workspace includes, what is counted, and what happens at a limit. No card needed.",
  alternates: { canonical: "/pricing" },
};

/* Reads cookies, like the other marketing pages. */
export const dynamic = "force-dynamic";
