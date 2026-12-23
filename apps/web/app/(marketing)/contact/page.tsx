import Link from "next/link";
import { notFound } from "next/navigation";
import { contactFormOpen, contactOpen } from "../../../lib/contact";
import { continueTarget, resolveVisitorDestination } from "../../../lib/data/destination";
import { IDENTITY } from "../../../lib/legal";
import { SitePage } from "../_site/SiteChrome";
import { ContactForm } from "./ContactForm";

const link = "hl-focusable rounded-sm text-fg underline underline-offset-4 decoration-line-strong hover:decoration-current";

/**
 * Write to us, with or without an account.
 *
 * It exists only while a message can reach somebody (`lib/contact.ts`), and it
 * promises no reply time, because nobody has committed to one.
 */
export default async function ContactPage() {
  if (!contactOpen()) notFound();
  const destination = await resolveVisitorDestination();
  const form = contactFormOpen();
  const address = IDENTITY.contactEmail;
  return (
    <SitePage next={continueTarget(destination)}>
      <h1 className="hl-display text-fg">Talk to us</h1>
      <p className="mt-4 max-w-xl text-subhead leading-prose text-fg-secondary">
        Ask a question, report a problem or tell us what is missing. You don&rsquo;t need an account.
      </p>
      {address && (
        <p className="mt-4 text-body text-fg-secondary">
          {form ? "Prefer email? Write to " : "Write to "}
          <a href={`mailto:${address}`} className={link}>
            {address}
          </a>
        </p>
      )}
      <div className="mt-10 grid gap-12 md:grid-cols-[minmax(0,1fr)_260px] md:gap-14">
        {form && (
          <div className="relative min-w-0">
            <ContactForm />
          </div>
        )}
        <section aria-labelledby="contact-faster">
          <h2 id="contact-faster" className="text-title-sm leading-8 font-semibold text-fg">
            You may not need to write
          </h2>
          <dl className="mt-4 space-y-5 text-body leading-prose">
            <div>
              <dt className="font-medium text-fg">Stop emails from a Huntloop customer</dt>
              <dd className="mt-1 text-fg-secondary">Use the unsubscribe link in the email. It works at once.</dd>
            </div>
            <div>
              <dt className="font-medium text-fg">Take your company out of our shared record</dt>
              <dd className="mt-1 text-fg-secondary">
                <Link href="/remove" className={link}>
                  Remove it yourself
                </Link>{" "}
                by showing that you control its website.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-fg">Learn how Huntloop works</dt>
              <dd className="mt-1 text-fg-secondary">
                <Link href="/#faq" className={link}>
                  Read the common questions
                </Link>
                .
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </SitePage>
  );
}

/* Says nothing while the page is closed. */
export function generateMetadata() {
  if (!contactOpen()) return {};
  return {
    title: "Contact",
    description: "Ask Huntloop a question, report a problem or tell us what is missing. No account needed.",
    alternates: { canonical: "/contact" },
  };
}

/* Reads cookies, like the other marketing pages. */
export const dynamic = "force-dynamic";
