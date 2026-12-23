import Link from "next/link";
import { DECISIONS, IDENTITY, legalIsComplete } from "../../../lib/legal";
import { Fact, LegalPage, Section, legalLink } from "../legal/LegalPage";

/**
 * Terms of service.
 *
 * ── The one section that is not boilerplate ──────────────────────────────
 *
 * "Your obligations when sending" exists because of what this product is.
 * Huntloop drafts cold outbound email and sends it through the customer's own
 * mailbox, which makes the customer the sender in the eyes of CAN-SPAM, CASL
 * and PECR, and makes Huntloop the thing that facilitated it. Terms that did
 * not say so would leave both parties with a different idea of who is
 * responsible for a complaint — and the answer matters most at the moment
 * somebody is angry.
 *
 * The commercial sections are deliberately thin. There is no payment path in
 * the product, so terms describing billing, refunds and renewal would be
 * describing a thing that does not exist; that is the same failure the audit
 * found on the pricing page. They are marked as required-before-launch
 * instead.
 */
export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="6 December 2026">
      <Section title="Who you are agreeing with">
        <p>
          These terms are between you and{" "}
          <Fact
            value={IDENTITY.entityName}
            what="registered entity name"
            why="A contract needs a named counterparty."
          />
          {IDENTITY.registrationNumber ? ` (registered number ${IDENTITY.registrationNumber})` : ""}
          . They are governed by the law of{" "}
          <Fact
            value={IDENTITY.jurisdiction}
            what="governing law and venue"
            why="Which law applies and where disputes are heard cannot be inferred from the code."
          />
          .
        </p>
        <p>
          By creating an account you accept these terms and the{" "}
          <Link
            href="/privacy"
            className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </Section>

      <Section title="What the service does">
        <p>
          Huntloop identifies companies that may be worth contacting, explains
          why with cited evidence, and drafts outreach. It is a research,
          drafting and sending tool. New campaigns do not send on their own: a person
          approves each message unless an owner or administrator of the
          workspace turns on unattended sending for a campaign.
        </p>
        <p>
          Huntloop&rsquo;s output includes inferences made by an AI model. They
          are labelled as inferences throughout the product, and they can be
          wrong. You are responsible for deciding what to act on.
        </p>
      </Section>

      <Section title="Accounts">
        <p>
          You need a working email address. You are responsible for what
          happens under your account and for the people you invite into your
          workspace. You must be old enough to enter a contract where you live,
          and Huntloop is a business tool that is not offered to children.
        </p>
        <p>
          You can delete your account at any time from Settings → Data &amp;
          privacy. An owner can delete a whole workspace from the same screen.
        </p>
      </Section>

      <Section title="Your obligations when sending">
        <p>
          When you send through Huntloop you are the sender. That carries
          obligations that are yours and not ours, and the software will hold
          you to some of them rather than let you breach them quietly:
        </p>
        <ul className="ml-5 list-disc space-y-1.5">
          <li>
            You must supply a real postal address for your organisation. Every
            outbound message includes it, and Huntloop refuses to send until
            one is set.
          </li>
          <li>
            Every message carries an unsubscribe link and a one-click
            unsubscribe header. You may not remove, obscure or disable them.
            Huntloop refuses to send a message it cannot attach them to.
          </li>
          <li>
            An unsubscribe suppresses that address across your entire
            workspace, immediately and permanently. You may not re-add a
            suppressed address.
          </li>
          <li>
            You must not use misleading sender names or subject lines.
          </li>
          <li>
            You are responsible for having a lawful basis to contact the people
            you contact, and for complying with the marketing law of their
            jurisdiction as well as your own. Rules differ: consent is
            required in some places where legitimate interest suffices in
            others.
          </li>
        </ul>
        <p>
          These duties come from CAN-SPAM, CASL, PECR and the GDPR among
          others. The list above is not a summary of your obligations; it is
          the subset the product can help with.
        </p>
      </Section>

      <Section title="Acceptable use">
        <p>
          Separate and binding: see the{" "}
          <Link
            href="/acceptable-use"
            className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
          >
            Acceptable Use Policy
          </Link>
          .
        </p>
      </Section>

      <Section title="Your data and ours">
        <p>
          Your workspace data is yours. We do not sell it, and we do not use it
          to train models. We process it to provide the service, as described
          in the Privacy Policy.
        </p>
        <p>
          Where your workspace contains personal data about third parties
          (which it will), you are the controller and we are your processor,
          and the{" "}
          <Link
            href="/legal/dpa"
            className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
          >
            Data Processing Agreement
          </Link>{" "}
          forms part of these terms. As controller you are responsible for
          having a lawful basis for the data you bring in or find, for
          telling the people concerned where the law requires it, and for
          answering their requests; the product gives you export, erasure and
          suppression to do so.
        </p>
        <p>
          Huntloop&rsquo;s software, design and documentation remain ours.
        </p>
      </Section>

      <Section title="Paid plans">
        {/* Until December 2026 this condition was the wrong way round: the
            page showed this paragraph while it was a draft, and would have
            swapped it for a REQUIRES LEGAL REVIEW block the moment it went
            live. The paragraph is true for as long as there is no payment
            path, which docs/legal/compliance-register.md tracks. */}
        <p>
          Huntloop currently has no payment path and no paid plan on sale.
          Accounts are created on the free plan, and the{" "}
          <Link href="/pricing" className={legalLink}>pricing page</Link> shows
          what it includes. Billing, refund, cancellation and renewal
          terms will be published here before anything can be purchased, and
          nothing will be charged without a separate, explicit agreement.
        </p>
      </Section>

      <Section title="Availability, liability and changes">
        <p>
          The service is provided as-is. We do not guarantee that it will be
          uninterrupted, or that the AI&rsquo;s conclusions will be correct.
        </p>
        <p>
          <Fact
            value={DECISIONS.liabilityCap}
            what="limitation of liability, indemnities and warranty disclaimers"
            why="These have to be drafted against the governing law and the commercial model, and an incorrect limitation clause is often unenforceable in exactly the situation it was written for. Customers' indemnity for unlawful outreach they send belongs here too."
          />
        </p>
        <p>
          We may change these terms. Material changes will be notified before
          they take effect, and continuing to use Huntloop after that means you
          accept them.
        </p>
      </Section>

      <Section title="Ending the agreement">
        <p>
          You can stop at any time by deleting your account or workspace. We
          may suspend sending, or suspend or close an account, for a breach of
          these terms or the Acceptable Use Policy, as that policy describes,
          or where the law requires it. Where we can, we will tell you why and
          give you the chance to export your data first.
        </p>
        <p>
          What happens to the data afterwards is set out in the Data
          Processing Agreement. The parts of these terms that by their nature
          should survive the end of the agreement, such as liability and
          governing law, do.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          <Fact
            value={IDENTITY.contactEmail}
            what="contact address"
            why="Required for the footer, for these terms, and separately for sender identification in commercial email."
          />
        </p>
      </Section>
    </LegalPage>
  );
}

export const metadata = {
  title: "Terms of Service",
  alternates: { canonical: "/terms" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
